export default function OpportunityQueueLoading() {
  return (
    <main>
      <section className="section opportunity-workspace" aria-busy="true" aria-label="Loading opportunities">
        <div className="container">
          <p className="eyebrow">
            <span /> Internal opportunity review
          </p>
          <h1>Loading opportunity queue…</h1>
          <div className="opportunity-loading-grid" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      </section>
    </main>
  );
}
