import type { CatalogueSource } from "@/server/repositories/service-repository";
/** Development-only notice when the catalogue is read from the seed file because no database is configured. */
export function DevSourceNote({ source }: { source: CatalogueSource }) {
  if (source !== "seed-file") return null;
  return (
    <div role="status" className="border-b border-sage bg-sage-pale text-center text-xs text-ink">
      <p className="container-x py-1.5">Development preview: no database connected. Services are shown from the seed file; enquiries can&apos;t be saved.</p>
    </div>
  );
}
