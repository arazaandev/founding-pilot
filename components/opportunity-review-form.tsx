"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import {
  FICTIONAL_DEVELOPMENT_NOTICE,
  opportunityReviewInputSchema,
} from "@/lib/opportunity-review/contracts";

type ReviewFormProps = {
  opportunityId: string;
  recordVersion: number;
  initialVerifyNext: string[];
  persistenceEnabled: boolean;
  fictional: boolean;
};

type ApiResponse = {
  error?: string;
  details?: Array<{ message: string }>;
  opportunity?: { recordVersion: number };
};

export function OpportunityReviewForm({
  opportunityId,
  recordVersion,
  initialVerifyNext,
  persistenceEnabled,
  fictional,
}: ReviewFormProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [currentVersion, setCurrentVersion] = useState(recordVersion);
  const [decision, setDecision] = useState("");
  const [evidenceConfidence, setEvidenceConfidence] = useState("");
  const [recommendedAction, setRecommendedAction] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!persistenceEnabled) return;

    const form = new FormData(event.currentTarget);
    const raw = {
      reviewer: String(form.get("reviewer") ?? ""),
      decision,
      decisionRationale: String(form.get("decisionRationale") ?? ""),
      commercialPotential: String(form.get("commercialPotential") ?? ""),
      evidenceConfidence,
      recommendedAction,
      verifyNext: String(form.get("verifyNext") ?? "")
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),
      resolutionReason: String(form.get("resolutionReason") ?? "").trim() || null,
      nextReviewAt: String(form.get("nextReviewAt") ?? "").trim() || null,
      expectedVersion: currentVersion,
    };
    const validation = opportunityReviewInputSchema.safeParse(raw);
    if (!validation.success) {
      setMessage(validation.error.issues.map((issue) => issue.message).join(" "));
      return;
    }

    setSaving(true);
    setMessage("Saving human review…");
    try {
      const response = await fetch(`/api/admin/opportunities/${opportunityId}/reviews`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const body = (await response.json()) as ApiResponse;
      if (!response.ok) {
        setMessage(
          body.details?.map((detail) => detail.message).join(" ") ||
            body.error ||
            "The review could not be saved.",
        );
        return;
      }

      if (body.opportunity?.recordVersion) {
        setCurrentVersion(body.opportunity.recordVersion);
      }
      setMessage("Review saved with a new audit event.");
      router.refresh();
    } catch {
      setMessage("The review could not be saved. Check the connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="opportunity-review-form" onSubmit={submit} noValidate>
      <div className="record-heading">
        <div>
          <p className="record-kicker">Human qualification</p>
          <h2>Record a review decision</h2>
        </div>
        <span className="record-version">Record v{currentVersion}</span>
      </div>
      {!persistenceEnabled && (
        <div className="warning" role="status">
          <strong>Review actions are disabled.</strong>{" "}
          {fictional ? FICTIONAL_DEVELOPMENT_NOTICE : "Persistent storage is unavailable."}
        </div>
      )}
      <fieldset disabled={!persistenceEnabled || saving}>
        <legend className="sr-only">Human review fields</legend>
        <div className="grid2">
          <div className="field">
            <label htmlFor="reviewer">Reviewer</label>
            <input id="reviewer" name="reviewer" autoComplete="off" required />
          </div>
          <div className="field">
            <label htmlFor="decision">Decision</label>
            <select
              id="decision"
              name="decision"
              value={decision}
              onChange={(event) => setDecision(event.target.value)}
              required
            >
              <option value="">Select a decision</option>
              <option value="approve">Approve</option>
              <option value="edit">Edit</option>
              <option value="reject">Reject</option>
              <option value="postpone">Postpone</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="decisionRationale">Decision rationale</label>
          <textarea id="decisionRationale" name="decisionRationale" rows={4} required />
        </div>
        <div className="grid3">
          <div className="field">
            <label htmlFor="commercialPotential">Commercial potential</label>
            <select id="commercialPotential" name="commercialPotential" defaultValue="" required>
              <option value="">Select</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="evidenceConfidence">Evidence confidence</label>
            <select
              id="evidenceConfidence"
              name="evidenceConfidence"
              value={evidenceConfidence}
              onChange={(event) => setEvidenceConfidence(event.target.value)}
              required
            >
              <option value="">Select</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="recommendedAction">Recommended action</label>
            <select
              id="recommendedAction"
              name="recommendedAction"
              value={recommendedAction}
              onChange={(event) => setRecommendedAction(event.target.value)}
              required
            >
              <option value="">Select</option>
              <option value="contact_now">Contact now</option>
              <option value="verify_first">Verify first</option>
              <option value="monitor">Monitor</option>
              <option value="postpone">Postpone</option>
              <option value="do_not_pursue">Do not pursue</option>
            </select>
          </div>
        </div>
        {evidenceConfidence === "low" && recommendedAction === "contact_now" && (
          <p className="field-error" role="alert">
            Low evidence confidence cannot support contact now.
          </p>
        )}
        <div className="field">
          <label htmlFor="verifyNext">What must be verified next</label>
          <textarea
            id="verifyNext"
            name="verifyNext"
            rows={4}
            defaultValue={initialVerifyNext.join("\n")}
            aria-describedby="verify-next-help"
            required
          />
          <small id="verify-next-help">Enter one verification step per line.</small>
        </div>
        {(decision === "reject" || decision === "postpone") && (
          <div className="grid2">
            <div className="field">
              <label htmlFor="resolutionReason">
                {decision === "reject" ? "Rejection reason" : "Postponement reason"}
              </label>
              <textarea id="resolutionReason" name="resolutionReason" rows={3} />
            </div>
            {decision === "postpone" && (
              <div className="field">
                <label htmlFor="nextReviewAt">Next-review date</label>
                <input id="nextReviewAt" name="nextReviewAt" type="date" />
              </div>
            )}
          </div>
        )}
        <p className="review-timestamp-note">
          The review timestamp is assigned by the server when the decision is saved.
        </p>
        <div className="actions">
          <button className="button" type="submit" disabled={!persistenceEnabled || saving}>
            {saving ? "Saving…" : "Save human review"}
          </button>
          <span aria-live="polite" className="review-message">
            {message}
          </span>
        </div>
      </fieldset>
    </form>
  );
}
