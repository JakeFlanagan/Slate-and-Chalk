import type { ReactNode } from "react";

export function AuthFrame({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <main data-theme="chalkboard" className="min-h-screen bg-board-frame p-3 sm:p-5">
      <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] max-w-5xl flex-col gap-8 rounded-xl bg-board px-5 py-8 text-board-ink sm:min-h-[calc(100vh-2.5rem)] sm:px-10 lg:flex-row lg:items-center">
        <div className="flex flex-col gap-3 lg:w-5/12">
          <p className="font-display text-5xl leading-none sm:text-6xl">Slate &amp; Chalk</p>
          <h1 className="text-2xl font-bold">{title}</h1>
          {intro && <div className="leading-relaxed text-board-ink/85">{intro}</div>}
        </div>
        <div className="card w-full p-6 text-ink sm:p-8 lg:w-7/12" data-mode="light">
          {children}
        </div>
      </div>
    </main>
  );
}
