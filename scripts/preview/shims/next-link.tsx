import type { AnchorHTMLAttributes } from "react";
/** Preview shim: site paths become the preview's hash routes ("/a/b" → "#a--b"). */
export default function Link({ href, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const h = href.startsWith("/") ? "#" + (href === "/" ? "home" : href.slice(1).split("#")[0].split("?")[0].replace(/\//g, "--")) : href;
  return <a href={h} {...p} />;
}
