import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return (
    <main id="main" className="container-x max-w-xl py-24">
      <h1 className="text-4xl font-extrabold">Page not found</h1>
      <p className="mt-4 text-lg text-muted">This page doesn&apos;t exist or has moved.</p>
      <div className="mt-8 flex gap-3"><Button asChild><Link href="/services">Browse services</Link></Button><Button asChild variant="secondary"><Link href="/">Home</Link></Button></div>
    </main>
  );
}
