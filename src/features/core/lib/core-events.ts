export const CORE_OPEN = "nexcore:core-open";
export function openCore(question?: string) {
  window.dispatchEvent(new CustomEvent(CORE_OPEN, { detail: question }));
}
