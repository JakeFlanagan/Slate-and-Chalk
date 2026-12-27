"use client";

import { Button, Card, PageTitle } from "@/components/ui";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <PageTitle title="Something went wrong" />
      <Card>
        <p className="mb-5">Your records are safe. Try again, and if it keeps happening, check the server&apos;s log.</p>
        <Button onClick={reset}>Try again</Button>
      </Card>
    </>
  );
}
