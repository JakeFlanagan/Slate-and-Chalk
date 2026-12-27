import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

const handler = toNextJsHandler(auth);

export async function GET(req: Request) {
  const path = new URL(req.url).pathname.replace(/^\/api\/auth/, "");
  if (path === "/verify-email" || /^\/reset-password\/[\w-]+$/.test(path)) return handler.GET(req);
  return new Response("Not found", { status: 404 });
}
