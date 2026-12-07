import { NextResponse, type NextRequest } from "next/server";
import {
  CLIENT_IP_HEADER,
  PROXY_SECRET_HEADER,
  PUBLIC_BACKEND_PATHS,
  backendOrigin,
  frontendOrigin,
  hasValidProxySecret,
  proxySecret,
} from "@/lib/security/split-deploy";

/**
 * Routes requests in a split deployment (see src/lib/security/split-deploy.ts).
 * With neither BACKEND_URL nor FRONTEND_URL set, every request passes straight through.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname === "/api" || pathname.startsWith("/api/");

  // Frontend: forward the API to the backend.
  const backend = backendOrigin();
  if (backend) {
    if (!isApi) return NextResponse.next();
    const headers = new Headers(request.headers);
    // Never pass on values a visitor supplied for these.
    headers.delete(PROXY_SECRET_HEADER);
    headers.delete(CLIENT_IP_HEADER);
    const secret = proxySecret();
    if (secret) headers.set(PROXY_SECRET_HEADER, secret);
    // The frontend host (Vercel) overwrites x-forwarded-for / x-real-ip with the real client IP.
    const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0];
    if (ip?.trim()) headers.set(CLIENT_IP_HEADER, ip.trim());
    return NextResponse.rewrite(new URL(`${pathname}${search}`, backend), { request: { headers } });
  }

  // Backend: only the frontend may call the API, and pages live on the frontend.
  const frontend = frontendOrigin();
  if (frontend) {
    if (isApi) {
      if (PUBLIC_BACKEND_PATHS.has(pathname) || hasValidProxySecret(request.headers)) return NextResponse.next();
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    if (new URL(frontend).host !== request.headers.get("host")) {
      return NextResponse.redirect(new URL(`${pathname}${search}`, frontend), 308);
    }
  }

  return NextResponse.next();
}

export const config = {
  // Everything except build assets and files (public/, robots.txt, sitemap.xml, icons).
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};
