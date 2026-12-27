import { itemsOf } from "./items";
import type { Activity } from "./schema";

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

export function judge(a: Activity, item: string, value: unknown): boolean | null {
  switch (a.type) {
    case "spell": {
      const parts = a.items.find((p) => p.join("") === item);
      if (!parts || !Array.isArray(value)) return false;
      return parts.length === value.length && parts.every((p, i) => norm(value[i]) === p.toLowerCase());
    }
    case "sort": {
      const it = a.items.find((x) => x.text === item);
      return it ? norm(value) === it.bin : false;
    }
    case "challenge":
      return true;
    default: {
      const target = itemsOf(a).find((i) => i.key === item)?.answer;
      return target == null ? null : norm(value) === norm(target);
    }
  }
}
