import { cn } from "@/lib/utils/cn";

export type SectionTone = "parchment" | "bone" | "sage-pale" | "moss" | "olive" | "cream" | "ivory" | "charcoal" | "white";
/** Shared section shell. Every homepage block accepts its copy as props so it can be fed from the CMS later. */
export function Section({ id, tone = "parchment", tight = false, className, children, labelledBy }: {
  id?: string; tone?: SectionTone; tight?: boolean; className?: string; children: React.ReactNode; labelledBy?: string;
}) {
  const tones: Record<SectionTone, string> = {
    parchment: "border-b border-sage/60 bg-parchment text-ink",
    bone: "border-b border-sage/60 bg-bone text-ink",
    "sage-pale": "border-b border-sage/70 bg-sage-pale text-ink",
    moss: "bg-moss text-bone",
    olive: "bg-olive text-bone",
    cream: "border-b border-sage/60 bg-parchment text-ink",
    ivory: "border-b border-sage/60 bg-bone text-ink",
    white: "border-b border-sage/60 bg-bone text-ink",
    charcoal: "bg-moss text-bone",
  };
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn(tones[tone], "scroll-mt-28")}>
      <div className={cn("container-x", tight ? "section-y-tight" : "section-y", className)}>{children}</div>
    </section>
  );
}

export function SectionHeading({ id, title, intro, dark, eyebrow, className, children }: {
  id: string; title: string; intro?: string; dark?: boolean; eyebrow?: string; className?: string; children?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-6", className)}>
      <div className="max-w-2xl">
        {eyebrow && (
          <p className={cn("mb-2.5 text-xs font-semibold uppercase tracking-[0.14em]", dark ? "text-sage" : "text-muted")}>
            {eyebrow}
          </p>
        )}
        <h2 id={id} className={cn("text-3xl font-semibold leading-[1.15] sm:text-[40px]", dark ? "text-bone" : "text-olive")}>
          {title}
        </h2>
        <span aria-hidden className="mt-3 block h-[2px] w-12 bg-brass" />
        {intro && <p className={cn("mt-4 text-base leading-[1.6] sm:text-[17px]", dark ? "text-sage-pale" : "text-muted")}>{intro}</p>}
      </div>
      {children}
    </div>
  );
}
