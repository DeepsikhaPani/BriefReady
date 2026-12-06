import "server-only";
import Redis from "ioredis";
import { ensureIndexes, getDb, isDatabaseEnabled } from "@/lib/db/client";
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
  /** What the client wants changed, keyed by requirement id. */
  clientRequirementNotes?: Record<string, string>;
  comments: ClientReviewComment[];
  /** Name the client gave on their last submission. */
  reviewerName?: string;
  /** When the client last submitted anything. Lets the workspace skip unchanged reviews. */
  clientUpdatedAt?: string;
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

interface ShareReviewDoc {
  _id: string;
  ownerId?: string;
  payload: SharedReviewPayload;
  expiresAt: Date;
}

async function shareCollection() {
  await ensureIndexes();
  return getDb().collection<ShareReviewDoc>("shareReviews");
}

/**
 * Stores a review link. With a database configured the link survives restarts and
 * belongs to the signed-in sharer (`ownerId`); otherwise Redis or server memory hold it.
 * Every save restarts the 14-day expiry.
 */
export async function saveSharedReview(
  payload: SharedReviewPayload,
  { ownerId }: { ownerId?: string } = {}
): Promise<void> {
  if (isDatabaseEnabled()) {
    const col = await shareCollection();
    const expiresAt = new Date(Date.now() + SHARE_TTL_SECONDS * 1000);
    await col.updateOne(
      { _id: payload.token },
      { $set: { payload, expiresAt, ...(ownerId ? { ownerId } : {}) } },
      { upsert: true }
    );
    return;
  }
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
  if (isDatabaseEnabled()) {
    const col = await shareCollection();
    // The TTL monitor runs about once a minute, so check the expiry here too.
    const doc = await col.findOne({ _id: token, expiresAt: { $gt: new Date() } });
    return doc?.payload ?? null;
  }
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
