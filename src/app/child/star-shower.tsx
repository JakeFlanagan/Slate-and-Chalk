"use client";

import { StarIcon, TickIcon } from "@/activities/views/common";

const rand = (i: number, k: number) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function StarShower({ count }: { count: number }) {
  const n = Math.min(Math.max(count, 0), 300);
  const spread = Math.max(4, Math.min(8, 1500 / Math.max(n, 1)));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const size = 34 + rand(i, 1) * 34;
        const style = {
          left: `${rand(i, 2) * 96}%`,
          width: size,
          height: size,
          animation: `star-fall ${2.2 + rand(i, 3) * 1.6}s cubic-bezier(.3,.1,.6,1) ${(i / Math.max(n, 1)) * spread}s both`,
          "--land": `calc(100vh - ${size + 16 + rand(i, 4) * 70}px)`,
          "--spin": `${(rand(i, 5) - 0.5) * 540}deg`,
        } as React.CSSProperties;
        return (
          <span key={i} className="absolute top-0" style={style}>
            <StarIcon className="h-full w-full drop-shadow" />
          </span>
        );
      })}
    </div>
  );
}

export function FinishedScreen(props: {
  theme: string;
  name: string;
  stars: number;
  lessons: { id: string; name: string; colour: string }[];
  onBack: () => void;
}) {
  return (
    <main data-theme={props.theme} data-mode="light" className="min-h-screen bg-board-frame p-2 sm:p-4">
      <div className="relative flex min-h-[calc(100vh-1rem)] items-center justify-center overflow-hidden rounded-xl bg-board p-4 text-board-ink sm:min-h-[calc(100vh-2rem)]">
        <StarShower count={props.stars} />
        <div className="relative flex max-w-4xl flex-col items-center gap-6 text-center">
          <h1 className="font-display text-7xl leading-none sm:text-8xl">You&apos;re finished!</h1>
          <p className="font-reading text-3xl">Brilliant work today, {props.name}.</p>
          <p className="flex items-center gap-3 font-display text-6xl">
            <StarIcon className="h-16 w-16" />
            {props.stars} {props.stars === 1 ? "star" : "stars"}
          </p>
          <ul className="flex flex-wrap justify-center gap-3">
            {props.lessons.map((l) => (
              <li key={l.id} className="inline-flex items-center gap-2 rounded-2xl px-4 py-2 font-display text-3xl text-ink" style={{ background: l.colour }}>
                <TickIcon className="h-7 w-7" />
                {l.name}
              </li>
            ))}
          </ul>
          <button type="button" onClick={props.onBack} className="mt-2 min-h-14 rounded-2xl border-[3px] border-ink bg-paper px-8 font-reading text-2xl text-ink">
            Look back at my work
          </button>
        </div>
      </div>
    </main>
  );
}
