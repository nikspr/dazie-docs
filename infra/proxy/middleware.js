// Peec Agent Surface for docs.dazie.io: known AI agents get the version of a page published in Peec,
// and Peec decides who gets it. Everyone else gets the Mintlify page through the rewrites in vercel.json.
// Ported from the www.dazie.io middleware (nikspr/dazie-app, apps/web/middleware.js); change both together.
// Needs PEEC_SITE_ID and PEEC_SITE_KEY from the docs.dazie.io site in Peec; without them every request passes through.

export const config = { matcher: ["/((?!_mintlify/|_next/|\\.well-known/|api/|mcp).*)"] };

// Pages only: Mintlify's assets, Markdown exports (.md), llms.txt and other files never go to Peec.
const SURFACE_PATHS = /^\/(?!.*\.[a-z0-9]+$)/i;

// A request for Markdown (Accept: text/markdown) gets Markdown: Agent Surface's version when Peec answers
// in Markdown, otherwise Mintlify's own Markdown, which it already serves for that header.
export default async function middleware(request) {
  if (!SURFACE_PATHS.test(new URL(request.url).pathname)) return undefined;
  const agentVersion = await agentSurface(request);
  const wantsMarkdown = (request.headers.get("accept") ?? "").includes("text/markdown");
  if (agentVersion && wantsMarkdown && !/markdown/i.test(agentVersion.headers.get("content-type") ?? "")) return undefined;
  return agentVersion;
}

// Below: Peec Agent Surface, ported from the middleware Peec runs on its Vercel test site.

const PEEC_SURFACE_URL = process.env.PEEC_SURFACE_URL || "https://surface.peec.ai";
const PEEC_SURFACE_TIMEOUT_MS = Number(process.env.PEEC_SURFACE_TIMEOUT_MS) || 500;
const FAILURES_BEFORE_PAUSE = 5;
const PAUSE_MS = 30_000;
const USER_AGENT = "peec-agent-surface/1";

let failures = 0;
const clientIp = (request) => request.headers.get("x-real-ip") || (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
let pausedUntil = 0;

function recordFailure() {
  failures += 1;
  if (failures < FAILURES_BEFORE_PAUSE) return;
  failures = 0;
  pausedUntil = Date.now() + PAUSE_MS;
}

/** Asks Peec for the page's agent version and returns it, or undefined to serve the page as usual. Peec decides who gets it. Never throws. */
async function agentSurface(request) {
  const { PEEC_SITE_ID, PEEC_SITE_KEY } = process.env;
  if (!PEEC_SITE_ID || !PEEC_SITE_KEY || request.method !== "GET") return;
  if (Date.now() < pausedUntil) return;

  const header = (name) => request.headers.get(name) ?? "";
  const { pathname, search } = new URL(request.url);
  // Markdown exports are already agent-readable; they never go to Peec.
  if (pathname.endsWith(".md")) return;
  try {
    const response = await fetch(`${PEEC_SURFACE_URL}/v1/${PEEC_SITE_ID}${pathname}${search}`, {
      headers: {
        "user-agent": USER_AGENT,
        "x-peec-site-key": PEEC_SITE_KEY,
        "x-peec-user-agent": header("user-agent"),
        "x-peec-accept": header("accept"),
        "x-peec-bot-ip": clientIp(request),
        "x-peec-country": header("x-vercel-ip-country"),
        "x-peec-referer": header("referer"),
        "x-peec-sent-at": String(Date.now()),
      },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(PEEC_SURFACE_TIMEOUT_MS),
    });
    if (response.status >= 500) {
      recordFailure();
      return;
    }
    failures = 0;
    if (response.status !== 200) return;
    return new Response(await response.text(), {
      headers: {
        "content-type": response.headers.get("content-type") || "text/markdown; charset=utf-8",
        vary: response.headers.get("vary") || "Accept, User-Agent",
        "cache-control": "private, no-store",
      },
    });
  } catch {
    recordFailure();
    return;
  }
}
