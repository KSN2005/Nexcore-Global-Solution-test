/** Preview bundle: the site's calculator hub components, mounted into the static pages. */
import { createRoot, type Root } from "react-dom/client";
import CalculatorRunner from "../../src/features/calc/components/CalculatorRunner";
import Directory from "../../src/features/calc/components/Directory";
import { CALCULATORS, toMeta } from "../../src/features/calc/lib/calculators";
export function mount(root: ParentNode): () => void {
  const roots: Root[] = [];
  root.querySelectorAll<HTMLElement>("[data-calc-runner]").forEach((el) => { el.innerHTML = ""; const r = createRoot(el); r.render(<CalculatorRunner slug={el.dataset.calcRunner!} />); roots.push(r); });
  root.querySelectorAll<HTMLElement>("[data-calc-directory]").forEach((el) => { el.innerHTML = ""; const r = createRoot(el); r.render(<Directory items={CALCULATORS.map(toMeta)} />); roots.push(r); });
  return () => roots.forEach((r) => r.unmount());
}
