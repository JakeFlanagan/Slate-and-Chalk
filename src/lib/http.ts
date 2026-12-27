import { NextResponse, type NextRequest } from "next/server";

// Cookie-authenticated writes must come from this site's own pages.
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const deny = (status: number, error: string) => NextResponse.json({ error }, { status });

// Counts what arrives, because a request doesn't have to say how long it is.
function capped(req: Request, max: number): Response {
  let seen = 0;
  const limit = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      seen += chunk.byteLength;
      if (seen > max) controller.error(new Error("too big"));
      else controller.enqueue(chunk);
    },
  });
  return new Response(req.body?.pipeThrough(limit), { headers: { "Content-Type": req.headers.get("content-type") ?? "" } });
}

export async function readJson(req: Request, max = 100_000): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new Error("expected JSON");
  return capped(req, max).json();
}

export async function readForm(req: Request, max: number): Promise<FormData | null> {
  return capped(req, max).formData().catch(() => null);
}
