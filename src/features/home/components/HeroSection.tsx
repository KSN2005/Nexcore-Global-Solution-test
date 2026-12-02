import Link from "next/link";
import Image from "next/image";
import { Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import { allServices } from "@/config/catalogue";
import { LOGO } from "@/config/site";

/* 1. Hero — Parchment (#EFE9DA) */
export function HeroSection({
  title = "Financial precision and brand craft, delivered globally from India.",
  body = "NexCore handles bookkeeping, GST, tax compliance, web engineering, and brand identity through one accountable team. Registered in Faridabad with corporate offices in New Delhi, we serve India, US, and cross-border clients.",
}: {
  title?: string;
  body?: string;
}) {
  return (
    <section className="relative overflow-hidden border-b border-sage bg-parchment text-ink">
      <div className="container-x section-hero-y relative">
        <Image
          src={LOGO.symbolOnIvory}
          alt=""
          width={520}
          height={302}
          aria-hidden
          className="pointer-events-none absolute right-6 top-1/2 hidden w-[400px] -translate-y-1/2 select-none opacity-[0.07] lg:block xl:w-[460px]"
        />
        <div className="fade-up relative max-w-4xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            NexCore Global Solution Private Limited · India &amp; Global
          </p>
          <h1 className="mt-4 text-[36px] font-bold leading-[1.1] tracking-[-0.02em] text-olive sm:text-5xl lg:text-[54px]">
            {title}
          </h1>
          <span aria-hidden className="mt-5 block h-[2px] w-16 bg-brass" />
          <p className="mt-5 max-w-[42rem] text-base leading-[1.65] text-ink sm:text-[18px]">{body}</p>
          <div className="mt-8 flex flex-wrap gap-3.5">
            <Button asChild size="lg">
              <Link href="/contact">Get Started</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#consultation">Book a Consultation</Link>
            </Button>
          </div>
          <dl className="mt-10 grid max-w-xl grid-cols-3 gap-6 border-t border-sage/70 pt-6">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">Catalogue</dt>
              <dd className="num mt-1 font-display text-2xl font-bold text-olive sm:text-3xl">{allServices().length}</dd>
              <dd className="text-xs text-muted">Scoped services</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">Delivery</dt>
              <dd className="mt-1 font-display text-2xl font-bold text-olive sm:text-3xl">Global</dd>
              <dd className="text-xs text-muted">India, US &amp; cross-border</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">Assurance</dt>
              <dd className="mt-1 inline-flex items-center gap-1.5 font-display text-2xl font-bold text-olive sm:text-3xl">
                <Award className="size-5 shrink-0 text-brass" aria-hidden /> CA
              </dd>
              <dd className="text-xs text-muted">Reviewed work</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
