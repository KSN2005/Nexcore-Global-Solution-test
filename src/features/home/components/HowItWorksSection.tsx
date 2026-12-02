import { Section, SectionHeading } from "./Section";

/* 3. How It Works — Full-width Dark Deep Moss (#22301F) */
const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "AI drafts",
    desc: "CORE and structured intake organise your invoices, dates and checklists into clean working drafts.",
    tag: "Structured intake",
  },
  {
    num: "02",
    title: "CA reviews",
    desc: "Qualified Chartered Accountants and domain specialists verify every figure, rule and statutory citation.",
    tag: "CA Reviewed",
    brass: true,
  },
  {
    num: "03",
    title: "You approve",
    desc: "You sign off on an itemised summary showing fees, government charges and tax before anything is filed.",
    tag: "Client sign-off",
  },
] as const;

export function HowItWorksSection() {
  return (
    <Section tone="moss" labelledBy="how-h">
      <SectionHeading
        id="how-h"
        dark
        eyebrow="Operating Discipline"
        title="How it works in three steps"
        intro="Structured intake paired with accountable CA review before anything is submitted."
      />
      <ol className="mt-10 grid divide-y divide-sage/35 border-y border-sage/35 md:grid-cols-3 md:divide-x md:divide-y-0">
        {WORKFLOW_STEPS.map((step) => (
          <li key={step.num} className="py-7 md:px-8 md:py-6 md:first:pl-0 md:last:pr-0">
            <div className="flex items-center justify-between gap-3">
              <span className="num font-display text-3xl font-bold text-brass">{step.num}</span>
              <span
                className={
                  "brass" in step && step.brass
                    ? "rounded-[4px] border border-brass px-2.5 py-0.5 text-xs font-semibold tracking-wide text-brass"
                    : "rounded-[4px] border border-sage/50 px-2.5 py-0.5 text-xs font-medium text-sage-pale"
                }
              >
                {step.tag}
              </span>
            </div>
            <h3 className="mt-5 text-2xl font-semibold text-bone">{step.title}</h3>
            <p className="mt-2.5 text-base leading-[1.6] text-sage-pale">{step.desc}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
