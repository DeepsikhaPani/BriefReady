import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { AnalyzeRequestSchema } from "@/lib/schemas/analysis";
import { analyzeProjectRequest } from "@/lib/analysis/analyzer";
import { getSecOpsConfig } from "@/lib/security/config";
import {
  getClientIpHash,
  getRateLimiterStore,
} from "@/lib/security/rate-limiter";
import { logSecOpsEvent } from "@/lib/security/logger";

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();
  const secOps = getSecOpsConfig();
  const store = getRateLimiterStore();

  // 1. Validate Content-Type
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    await store.recordMetric("rejected");
    logSecOpsEvent({
      requestId,
      endpoint: "/api/analyze",
      status: 415,
      durationMs: Date.now() - startedAt,
      mode: "rejected",
      errorCategory: "unsupported_media_type",
    });
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }

  // 2. Enforce MAX_REQUEST_BYTES before parsing JSON
  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawBodyText, "utf8") > secOps.maxRequestBytes) {
    await store.recordMetric("rejected");
    logSecOpsEvent({
      requestId,
      endpoint: "/api/analyze",
      status: 413,
      durationMs: Date.now() - startedAt,
      mode: "rejected",
      errorCategory: "payload_too_large",
    });
    return NextResponse.json(
      {
        error: `Request body exceeds maximum allowed size (${secOps.maxRequestBytes} bytes).`,
      },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBodyText);
  } catch {
    await store.recordMetric("rejected");
    return NextResponse.json(
      { error: "Invalid JSON payload. Please send a valid request body." },
      { status: 400 }
    );
  }

  // 3. Validate schema with Zod before touching rate-limit/AI budget
  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    await store.recordMetric("rejected");
    const firstIssue =
      parsed.error.issues[0]?.message ?? "Invalid project request input.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  // 4. Enforce server-side rate limit & concurrency lock
  const ipHash = getClientIpHash(request);
  const rl = await store.checkAndAcquire(ipHash);
  if (!rl.allowed) {
    await store.recordMetric("rejected");
    const status = rl.reason === "store_error" ? 503 : 429;
    logSecOpsEvent({
      requestId,
      endpoint: "/api/analyze",
      status,
      durationMs: Date.now() - startedAt,
      mode: "rejected",
      rateLimitResult: rl.reason,
    });
    return NextResponse.json(
      {
        error: {
          code:
            rl.reason === "store_error"
              ? "RATE_LIMIT_UNAVAILABLE"
              : "RATE_LIMIT_EXCEEDED",
          message:
            rl.message ?? "Too many analysis requests. Please try again shortly.",
          retryAfter: rl.retryAfterSeconds,
        },
      },
      {
        status,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
        },
      }
    );
  }

  // 5. Execute analysis & release concurrency lock
  try {
    const result = await analyzeProjectRequest(parsed.data.requestText);
    logSecOpsEvent({
      requestId,
      endpoint: "/api/analyze",
      status: 200,
      durationMs: Date.now() - startedAt,
      mode: result.analysisMode,
      rateLimitResult: "allowed",
    });
    return NextResponse.json(result, { status: 200 });
  } catch {
    logSecOpsEvent({
      requestId,
      endpoint: "/api/analyze",
      status: 500,
      durationMs: Date.now() - startedAt,
      errorCategory: "internal_analysis_error",
    });
    return NextResponse.json(
      {
        error:
          "An unexpected error occurred while analysing your request. Please try again.",
      },
      { status: 500 }
    );
  } finally {
    await store.releaseConcurrency(ipHash);
  }
}
