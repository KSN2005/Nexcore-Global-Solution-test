import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { LOGO } from "@/config/site";
import { Button } from "@/components/ui/button";
export const metadata: Metadata = { title: "Client login", robots: { index: false } };
export default function LoginPage() {
  return (
    <main id="main" className="flex min-h-screen items-center justify-center bg-parchment p-6">
      <div className="w-full max-w-md rounded-[6px] border border-sage bg-bone p-8">
        <Link href="/"><Image src={LOGO.onIvory} alt="NexCore Global Solution" width={180} height={48} className="h-10 w-auto" /></Link>
        <h1 className="mt-8 text-3xl font-extrabold">Client login</h1>
        <p className="mt-3 text-muted">The client portal isn&apos;t open yet, so there&apos;s nothing to sign in to. It arrives in Phase 3 with secure accounts, document upload, invoices and order tracking.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Button asChild><Link href="/contact">Contact us</Link></Button><Button asChild variant="secondary"><Link href="/">Back to home</Link></Button></div>
      </div>
    </main>
  );
}
