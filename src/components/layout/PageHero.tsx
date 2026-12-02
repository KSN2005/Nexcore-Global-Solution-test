/** Dark grid band at the top of inner pages: same surface as the homepage hero. */
export function PageHero({ title, intro, breadcrumb, children }: {
  title: React.ReactNode; intro?: React.ReactNode; breadcrumb?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <div className="page-hero surface-grid surface-grid-fade border-b border-dline">
      <div className="container-x section-hero-y">
        {breadcrumb && <nav aria-label="Breadcrumb" className="mb-3 text-sm text-ivory/80">{breadcrumb}</nav>}
        <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.12] sm:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-sage-pale">{intro}</p>}
        {children}
      </div>
    </div>
  );
}
