"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { HIDE_SETUP } from "@/plan/first-run";

export async function hideSetup(hidden: boolean) {
  const jar = await cookies();
  if (hidden) jar.set(HIDE_SETUP, "1", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  else jar.delete(HIDE_SETUP);
  revalidatePath("/app", "layout");
}
