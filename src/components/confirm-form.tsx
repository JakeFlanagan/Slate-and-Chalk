"use client";

import type { ComponentProps } from "react";

export function ConfirmForm({ ask, ...props }: { ask: string } & ComponentProps<"form">) {
  return <form {...props} onSubmit={(e) => !confirm(ask) && e.preventDefault()} />;
}
