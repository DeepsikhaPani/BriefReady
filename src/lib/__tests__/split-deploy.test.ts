import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { forwardedClientIp, hasValidProxySecret } from "@/lib/security/split-deploy";
import { missingProductionSecrets } from "@/lib/security/secrets";
import { getClientIp } from "@/lib/security/rate-limiter";

const SECRET = "s".repeat(40);

afterEach(() => {
  vi.unstubAllEnvs();
});

function req(url: string, headers: Record<string, string> = {}) {
  return new NextRequest(url, { headers: { host: new URL(url).host, ...headers } });
}

describe("frontend (BACKEND_URL set)", () => {
  it("forwards /api to the backend with the secret and the client IP, dropping spoofed values", () => {
    vi.stubEnv("BACKEND_URL", "https://api.example.com");
    vi.stubEnv("PROXY_SHARED_SECRET", SECRET);
    const res = proxy(
      req("https://app.example.com/api/projects?x=1", {
        "x-real-ip": "203.0.113.7",
        "x-briefready-proxy-secret": "visitor-guess",
        "x-briefready-client-ip": "1.2.3.4",
      })
    );
    expect(res.headers.get("x-middleware-rewrite")).toBe("https://api.example.com/api/projects?x=1");
    expect(res.headers.get("x-middleware-request-x-briefready-proxy-secret")).toBe(SECRET);
    expect(res.headers.get("x-middleware-request-x-briefready-client-ip")).toBe("203.0.113.7");
  });

  it("serves pages itself", () => {
    vi.stubEnv("BACKEND_URL", "https://api.example.com");
    const res = proxy(req("https://app.example.com/workspace"));
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("backend (FRONTEND_URL set)", () => {
  it("rejects API calls without the secret, but keeps the health check open", () => {
    vi.stubEnv("FRONTEND_URL", "https://app.example.com");
    vi.stubEnv("PROXY_SHARED_SECRET", SECRET);
    expect(proxy(req("https://api.example.com/api/projects")).status).toBe(404);
    expect(proxy(req("https://api.example.com/api/health")).headers.get("x-middleware-next")).toBe("1");
    const ok = proxy(req("https://api.example.com/api/projects", { "x-briefready-proxy-secret": SECRET }));
    expect(ok.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends page requests to the frontend", () => {
    vi.stubEnv("FRONTEND_URL", "https://app.example.com");
    vi.stubEnv("PROXY_SHARED_SECRET", SECRET);
    const res = proxy(req("https://api.example.com/workspace?project=1"));
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://app.example.com/workspace?project=1");
  });

  it("trusts the forwarded client IP only with the secret", () => {
    vi.stubEnv("FRONTEND_URL", "https://app.example.com");
    vi.stubEnv("PROXY_SHARED_SECRET", SECRET);
    const good = new Headers({ "x-briefready-proxy-secret": SECRET, "x-briefready-client-ip": "198.51.100.4" });
    const bad = new Headers({ "x-briefready-proxy-secret": "nope", "x-briefready-client-ip": "198.51.100.4" });
    expect(hasValidProxySecret(good)).toBe(true);
    expect(forwardedClientIp(good)).toBe("198.51.100.4");
    expect(forwardedClientIp(bad)).toBeNull();
    expect(getClientIp({ headers: good } as never)).toBe("198.51.100.4");
  });
});

describe("single server (neither set)", () => {
  it("passes every request through", () => {
    expect(proxy(req("http://localhost:3000/api/projects")).headers.get("x-middleware-next")).toBe("1");
    expect(forwardedClientIp(new Headers({ "x-briefready-proxy-secret": "x", "x-briefready-client-ip": "1.1.1.1" }))).toBeNull();
  });
});

describe("production secrets in a split deployment", () => {
  it("needs only the shared secret on the frontend", () => {
    expect(missingProductionSecrets({ BACKEND_URL: "https://api.example.com" } as unknown as NodeJS.ProcessEnv)).toEqual([
      "PROXY_SHARED_SECRET",
    ]);
    expect(
      missingProductionSecrets({ BACKEND_URL: "https://api.example.com", PROXY_SHARED_SECRET: SECRET } as unknown as NodeJS.ProcessEnv)
    ).toEqual([]);
  });

  it("adds the shared secret to the backend's list", () => {
    expect(
      missingProductionSecrets({ FRONTEND_URL: "https://app.example.com", RATE_LIMIT_HMAC_SECRET: SECRET } as unknown as NodeJS.ProcessEnv)
    ).toEqual(["PROXY_SHARED_SECRET"]);
  });
});
