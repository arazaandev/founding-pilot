export default function OpportunityRecordLoading() {
  return (
    <main>
      <section
        className="section opportunity-workspace"
        aria-busy="true"
        aria-label="Loading opportunity record"
      >
        <div className="container">
          <p className="eyebrow">
            <span /> Internal opportunity review
          </p>
          <h1>Loading opportunity record…</h1>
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
