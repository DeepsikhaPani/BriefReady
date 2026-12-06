import Redis from "ioredis";
import { getSecOpsConfig } from "@/lib/security/config";
import {
  ClientReviewComment,
  ProjectStatus,
} from "@/types/project";
import {
  ClarificationQuestion,
  EditableProjectBrief,
  RequirementItem,
} from "@/types/analysis";

export interface SharedReviewPayload {
  token: string;
  projectId: string;
  projectName: string;
  projectDescription: string;
  status: ProjectStatus;
  sharedAt: string;
  requirements: RequirementItem[];
  clarificationQuestions: ClarificationQuestion[];
  brief: EditableProjectBrief | null;
  clientAnswers: Record<string, string>;
  clientApprovals: Record<string, "approved" | "changes_requested">;
  comments: ClientReviewComment[];
}

const memoryShareStore = new Map<string, SharedReviewPayload>();
let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  const { redisUrl } = getSecOpsConfig();
  if (!redisUrl) return null;
  if (!redisClient) {
    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
    });
  }
  return redisClient;
}

const SHARE_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

export async function saveSharedReview(
  payload: SharedReviewPayload
): Promise<void> {
  const redis = getRedis();
  if (redis) {
    await redis.set(
      `briefready:share:${payload.token}`,
      JSON.stringify(payload),
      "EX",
      SHARE_TTL_SECONDS
    );
    return;
  }
  memoryShareStore.set(payload.token, payload);
}

export async function getSharedReview(
  token: string
): Promise<SharedReviewPayload | null> {
  const redis = getRedis();
  if (redis) {
    const raw = await redis.get(`briefready:share:${token}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as SharedReviewPayload;
    } catch {
      return null;
    }
  }
  return memoryShareStore.get(token) ?? null;
}
