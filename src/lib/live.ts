import { EventEmitter } from "node:events";
import { sql } from "drizzle-orm";
import { Client } from "pg";
import type { Tx } from "@/db/tenant";

export type LiveMessage =
  | { d: string; t: "event"; id: number }
  | { d: string; t: "state"; k: string }
  | { d: string; t: "evidence"; id: string }
  | { d: string; t: "day" }
  | { d: string; t: "switch" };

const CHANNEL = "slate_live";

export async function notify(tx: Tx, msg: LiveMessage) {
  await tx.execute(sql`select pg_notify(${CHANNEL}, ${JSON.stringify(msg)})`);
}

declare global {
  var __slateLive: { emitter: EventEmitter; started: boolean } | undefined;
}

function hub() {
  if (!globalThis.__slateLive) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(0);
    globalThis.__slateLive = { emitter, started: false };
  }
  return globalThis.__slateLive;
}

async function connect() {
  const h = hub();
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  client.on("notification", (n) => {
    if (n.channel !== CHANNEL || !n.payload) return;
    try {
      const msg = JSON.parse(n.payload) as LiveMessage;
      h.emitter.emit(msg.d, msg);
    } catch {
    }
  });
  let gone = false;
  const retry = () => {
    if (gone) return;
    gone = true;
    client.removeAllListeners();
    client.on("error", () => {});
    client.end().catch(() => {});
    setTimeout(() => void connect(), 2000);
  };
  client.on("error", retry);
  client.on("end", retry);
  try {
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
  } catch (e) {
    console.error("[live] can't listen for updates, trying again:", (e as Error).message);
    retry();
  }
}

export function subscribe(dayId: string, fn: (msg: LiveMessage) => void): () => void {
  const h = hub();
  if (!h.started) {
    h.started = true;
    void connect();
  }
  h.emitter.on(dayId, fn);
  return () => h.emitter.off(dayId, fn);
}
