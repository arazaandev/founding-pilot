import { describe, expect, it, vi } from "vitest";

import { getFictionalOpportunityDetail } from "./fixture";
import { InMemoryOpportunityRepository } from "./in-memory-repository";
import { createOpportunityReviewHandler } from "./review-handler";
import { validReview } from "./test-fixtures";

const opportunity = getFictionalOpportunityDetail();

function request(body: unknown) {
  return new Request("http://localhost/api/admin/opportunities/id/reviews", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function context(id = opportunity.summary.id) {
  return { params: Promise.resolve({ id }) };
}

describe("opportunity review route handler", () => {
  it("rejects unauthenticated access before resolving persistence", async () => {
    const getRepository = vi.fn();
    const handler = createOpportunityReviewHandler({
      isAuthorized: async () => false,
      getRepository,
    });
    const response = await handler(request(validReview), context());
    expect(response.status).toBe(401);
    expect(getRepository).not.toHaveBeenCalled();
  });

  it("rejects invalid UUIDs and malformed payloads", async () => {
    const repository = new InMemoryOpportunityRepository({ opportunities: [opportunity] });
    const handler = createOpportunityReviewHandler({
      isAuthorized: async () => true,
      getRepository: () => repository,
    });
    expect((await handler(request(validReview), context("not-a-uuid"))).status).toBe(400);
    expect((await handler(request({ decision: "approve" }), context())).status).toBe(400);

    const malformed = new Request("http://localhost", { method: "PATCH", body: "{" });
    expect((await handler(malformed, context())).status).toBe(400);
  });

  it("reports fictional or unconfigured persistence as unavailable", async () => {
    const handler = createOpportunityReviewHandler({
      isAuthorized: async () => true,
      getRepository: () => null,
    });
    const response = await handler(request(validReview), context());
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("read-only") });
  });

  it("persists a valid authorized review through the repository boundary", async () => {
    const repository = new InMemoryOpportunityRepository({ opportunities: [opportunity] });
    const handler = createOpportunityReviewHandler({
      isAuthorized: async () => true,
      getRepository: () => repository,
    });
    const response = await handler(request(validReview), context());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.opportunity.recordVersion).toBe(2);
    expect(body.auditEvent.previousValue).toMatchObject({ reviewStatus: "unreviewed" });
    expect(body.auditEvent.newValue).toMatchObject({ reviewStatus: "approved" });
  });
});
