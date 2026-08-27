import { FICTIONAL_DEVELOPMENT_NOTICE } from "@/lib/opportunity-review/contracts";

export function OpportunityWorkspaceNotice({
  fictional,
  persistenceEnabled,
}: {
  fictional: boolean;
  persistenceEnabled: boolean;
}) {
  return fictional ? (
    <aside className="opportunity-mode-notice fictional" aria-label="Fictional data notice">
      <strong>{FICTIONAL_DEVELOPMENT_NOTICE}</strong>
      <p>
        {persistenceEnabled
          ? "This synthetic record is stored only in the dedicated development database. Review actions affect development data, not a customer opportunity."
          : "Supabase opportunity persistence is not configured. This fixture is read-only, and review actions are disabled."}
      </p>
    </aside>
  ) : (
    <aside className="opportunity-mode-notice" aria-label="Development workspace notice">
      <strong>Development-only internal workspace.</strong>
      <p>
        Records use the configured server-side repository. This implementation is not evidence of
        customer validation or production readiness.
      </p>
    </aside>
  );
}
