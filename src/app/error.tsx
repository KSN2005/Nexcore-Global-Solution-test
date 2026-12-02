"use client";
import { Button } from "@/components/ui/button";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="container-x max-w-xl py-24">
      <h1 className="text-4xl font-extrabold">Something went wrong</h1>
      <p className="mt-4 text-lg text-muted">This page couldn&apos;t load. Try again, or call +91 93183 87366.</p>
      <Button onClick={reset} className="mt-8">Try again</Button>
    </main>
  );
}
