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

/** How long a review link lives. Only the sharer extends it (by re-sharing); client activity doesn't. */
export function getShareTtlSeconds(): number {
  const days = Number.parseInt(process.env.SHARE_LINK_TTL_DAYS ?? "", 10);
  return (Number.isFinite(days) && days > 0 ? Math.min(days, 90) : 14) * 24 * 60 * 60;
}

export interface ShareRecord {
  payload: SharedReviewPayload;
  ownerId?: string;
  /** SHA-256 of the owner key handed to the sharer. Required to update or revoke the link. */
  ownerKeyHash?: string;
  expiresAt: Date;
}

interface ShareReviewDoc {
  _id: string;
  ownerId?: string;
  ownerKeyHash?: string;
  payload: SharedReviewPayload;
  expiresAt: Date;
}

async function shareCollection() {
  await ensureIndexes();
  return getDb().collection<ShareReviewDoc>("shareReviews");
}

const memoryShareStore = new Map<string, ShareRecord>();

export interface SaveShareOptions {
  ownerId?: string;
  ownerKeyHash?: string;
  /** Restart the expiry clock (new share or owner re-share). Client updates keep the current expiry. */
  extendExpiry?: boolean;
}

/**
 * Stores a review link. With a database configured the link survives restarts and
 * belongs to the signed-in sharer (`ownerId`); otherwise Redis or server memory hold it.
 */
export async function saveSharedReview(payload: SharedReviewPayload, options: SaveShareOptions = {}): Promise<void> {
  const ttl = getShareTtlSeconds();
  const newExpiry = new Date(Date.now() + ttl * 1000);
  const extras = {
    ...(options.ownerId ? { ownerId: options.ownerId } : {}),
    ...(options.ownerKeyHash ? { ownerKeyHash: options.ownerKeyHash } : {}),
  };

  if (isDatabaseEnabled()) {
    const col = await shareCollection();
    await col.updateOne(
      { _id: payload.token },
      options.extendExpiry
        ? { $set: { payload, expiresAt: newExpiry, ...extras } }
        : { $set: { payload, ...extras }, $setOnInsert: { expiresAt: newExpiry } },
      { upsert: true }
    );
    return;
  }

  const existing = await getShareRecord(payload.token);
  const record: ShareRecord = {
    payload,
    ownerId: options.ownerId ?? existing?.ownerId,
    ownerKeyHash: options.ownerKeyHash ?? existing?.ownerKeyHash,
    expiresAt: options.extendExpiry || !existing ? newExpiry : existing.expiresAt,
  };
  const redis = getRedis();
  if (redis) {
    const seconds = Math.max(1, Math.ceil((record.expiresAt.getTime() - Date.now()) / 1000));
    await redis.set(`briefready:share:${payload.token}`, JSON.stringify(record), "EX", seconds);
    return;
  }
  memoryShareStore.set(payload.token, record);
}

export async function getShareRecord(token: string): Promise<ShareRecord | null> {
  if (isDatabaseEnabled()) {
    const col = await shareCollection();
    // The TTL monitor runs about once a minute, so check the expiry here too.
    const doc = await col.findOne({ _id: token, expiresAt: { $gt: new Date() } });
    return doc ? { payload: doc.payload, ownerId: doc.ownerId, ownerKeyHash: doc.ownerKeyHash, expiresAt: doc.expiresAt } : null;
  }
  const redis = getRedis();
  if (redis) {
    const raw = await redis.get(`briefready:share:${token}`);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      // Older entries stored the payload directly.
      if (parsed && parsed.payload) return { ...parsed, expiresAt: new Date(parsed.expiresAt) } as ShareRecord;
      return { payload: parsed as SharedReviewPayload, expiresAt: new Date(Date.now() + 60_000) };
    } catch {
      return null;
    }
  }
  const record = memoryShareStore.get(token);
  if (!record) return null;
  if (record.expiresAt.getTime() <= Date.now()) {
    memoryShareStore.delete(token);
    return null;
  }
  return record;
}

export async function getSharedReview(token: string): Promise<SharedReviewPayload | null> {
  return (await getShareRecord(token))?.payload ?? null;
}

/** Revokes a review link immediately. */
export async function deleteSharedReview(token: string): Promise<void> {
  if (isDatabaseEnabled()) {
    const col = await shareCollection();
    await col.deleteOne({ _id: token });
    return;
  }
  const redis = getRedis();
  if (redis) {
    await redis.del(`briefready:share:${token}`);
    return;
  }
  memoryShareStore.delete(token);
}
