import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { DEVICE_COOKIE, deviceCookieOptions, redeemPairingCode } from "@/lib/devices";
import { deny, readJson, sameOrigin } from "@/lib/http";
import { MINUTE, clientIp, withinLimits } from "@/lib/rate-limit";

const body = z.object({ code: z.string().trim().regex(/^\d{6}$/), name: z.string().trim().max(60).default("Screen") });

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return deny(403, "bad origin");
  const ip = clientIp(req.headers);
  // Six digits is guessable at speed, so: few tries per address, and a cap across everyone.
  if (!(await withinLimits([`pair:${ip}`, 8, 10 * MINUTE], ["pair:all", 60, 10 * MINUTE]))) {
    return deny(429, "Too many tries. Wait a few minutes and ask for a new code.");
  }
  let parsed;
  try {
    parsed = body.safeParse(await readJson(req));
  } catch {
    return deny(400, "bad request");
  }
  if (!parsed.success) return deny(400, "Enter the 6-digit code.");
  const result = await redeemPairingCode(parsed.data.code, parsed.data.name);
  if (!result) return deny(400, "That code didn't work. Codes last 10 minutes and work once.");
  const res = NextResponse.json({ ok: true, childName: result.childName });
  res.cookies.set(DEVICE_COOKIE, result.token, deviceCookieOptions);
  return res;
}
