import { lazy, Suspense, type ComponentType } from "react";
/** Preview shim for next/dynamic. */
export default function dynamic<P extends object>(load: () => Promise<{ default: ComponentType<P> } | ComponentType<P>>) {
  const L = lazy(async () => { const m = await load(); return "default" in (m as object) ? (m as { default: ComponentType<P> }) : { default: m as ComponentType<P> }; });
  return function D(props: P) { return <Suspense fallback={null}><L {...props} /></Suspense>; };
}
