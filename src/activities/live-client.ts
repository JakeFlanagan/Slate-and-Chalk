"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EvidenceRow, LiveEventRow, Snapshot } from "@/lib/days";

export type LessonStatus = { scheduledId: string; status: string };
export type Connection = "connecting" | "live" | "offline";

export type EventPost = {
  lessonId?: string | null;
  activityId?: string | null;
  kind: string;
  item?: string | null;
  value?: unknown;
  correct?: boolean | null;
};

export function useLiveDay(dayId: string, initial: Snapshot, initialLessons: LessonStatus[], as: "child" | "teacher" = "teacher") {
  const [events, setEvents] = useState<LiveEventRow[]>(initial.events);
  const [state, setStateMap] = useState<Record<string, unknown>>(initial.state);
  const [evidence, setEvidence] = useState<EvidenceRow[]>(initial.evidence);
  const [lessons, setLessons] = useState<LessonStatus[]>(initialLessons);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [error, setError] = useState<string | null>(null);
  const pendingState = useRef(new Map<string, unknown>());

  const addEvents = useCallback((rows: LiveEventRow[]) => {
    setEvents((prev) => {
      const seen = new Set(prev.map((e) => e.id));
      const fresh = rows.filter((r) => !seen.has(r.id));
      return fresh.length ? [...prev, ...fresh].sort((a, b) => a.id - b.id) : prev;
    });
  }, []);

  useEffect(() => {
    const es = new EventSource(`/api/days/${dayId}/live?as=${as}`);
    es.addEventListener("snapshot", (m) => {
      const s = JSON.parse((m as MessageEvent).data) as Snapshot;
      setEvents(s.events);
      setStateMap({ ...s.state, ...Object.fromEntries(pendingState.current) });
      setEvidence(s.evidence);
      setConnection("live");
    });
    es.addEventListener("event", (m) => addEvents([JSON.parse((m as MessageEvent).data)]));
    es.addEventListener("state", (m) => {
      const { key, value } = JSON.parse((m as MessageEvent).data) as { key: string; value: unknown };
      // Our own unsent edit wins over an older echo.
      if (pendingState.current.has(key)) return;
      setStateMap((prev) => ({ ...prev, [key]: value }));
    });
    es.addEventListener("evidence", (m) => {
      const row = JSON.parse((m as MessageEvent).data) as EvidenceRow;
      setEvidence((prev) => [...prev.filter((e) => e.id !== row.id), row]);
    });
    es.addEventListener("day", (m) => {
      const d = JSON.parse((m as MessageEvent).data) as { lessons: LessonStatus[] };
      setLessons(d.lessons);
    });
    es.addEventListener("switch", () => window.location.reload());
    es.onerror = () => setConnection(es.readyState === EventSource.CLOSED ? "offline" : "connecting");
    es.onopen = () => setConnection("live");
    return () => es.close();
  }, [dayId, addEvents, as]);

  const post = useCallback(
    async (e: EventPost): Promise<LiveEventRow[]> => {
      let res: Response;
      try {
        res = await fetch(`/api/days/${dayId}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-slate-as": as },
          body: JSON.stringify(e),
        });
      } catch {
        setError("That didn't save. Check the Wi-Fi and try again.");
        return [];
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "That didn't save. Check the connection.");
        return [];
      }
      setError(null);
      addEvents(data.events);
      return data.events;
    },
    [dayId, addEvents, as],
  );

  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const setState = useCallback(
    (key: string, value: unknown, debounceMs = 0) => {
      setStateMap((prev) => ({ ...prev, [key]: value }));
      pendingState.current.set(key, value);
      const send = async () => {
        timers.current.delete(key);
        let ok = false;
        try {
          const res = await fetch(`/api/days/${dayId}/state`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-slate-as": as },
            body: JSON.stringify({ key, value }),
          });
          ok = res.ok;
        } catch {
          ok = false;
        }
        if (pendingState.current.get(key) === value) pendingState.current.delete(key);
        if (!ok) setError("That didn't save. Check the Wi-Fi and try again.");
        else setError(null);
      };
      const t = timers.current.get(key);
      if (t) clearTimeout(t);
      if (debounceMs > 0) timers.current.set(key, setTimeout(send, debounceMs));
      else void send();
    },
    [dayId, as],
  );

  const upload = useCallback(
    async (file: Blob, meta: { lessonId?: string; activityId?: string; caption?: string; kind?: "photo" | "drawing" }) => {
      const fd = new FormData();
      fd.set("file", file, meta.kind === "drawing" ? "drawing.png" : "photo");
      for (const [k, v] of Object.entries(meta)) if (v) fd.set(k, v);
      let res: Response;
      try {
        res = await fetch(`/api/days/${dayId}/evidence`, { method: "POST", body: fd, headers: { "x-slate-as": as } });
      } catch {
        setError("The upload didn't work. Check the Wi-Fi and try again.");
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "The upload didn't work.");
        return null;
      }
      setEvidence((prev) => [...prev.filter((e) => e.id !== data.evidence.id), data.evidence]);
      return data.evidence as EvidenceRow;
    },
    [dayId, as],
  );

  return { events, state, evidence, lessons, connection, error, post, setState, upload };
}
