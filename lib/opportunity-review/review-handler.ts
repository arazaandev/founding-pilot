import { z } from "zod";

import { opportunityIdSchema, opportunityReviewInputSchema } from "./contracts";
import {
  OpportunityNotFoundError,
  OpportunityPersistenceError,
  OpportunityVersionConflictError,
} from "./repository";
import type { OpportunityRepository } from "./repository";

type ReviewRouteContext = { params: Promise<{ id: string }> };

type ReviewHandlerDependencies = {
  isAuthorized: () => Promise<boolean>;
  getRepository: () => OpportunityRepository | null;
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}
export function createOpportunityReviewHandler(dependencies: ReviewHandlerDependencies) {
  return async function PATCH(request: Request, context: ReviewRouteContext) {
    if (!(await dependencies.isAuthorized())) {
      return json({ error: "Unauthorized" }, 401);
    }

    const rawId = (await context.params).id;
    const idResult = opportunityIdSchema.safeParse(rawId);
    if (!idResult.success) {
      return json({ error: "Invalid opportunity identifier." }, 400);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Malformed JSON payload." }, 400);
    }

    const reviewResult = opportunityReviewInputSchema.safeParse(body);
    if (!reviewResult.success) {
      return json(
        {
          error: "Review validation failed.",
          details: reviewResult.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        400,
      );
    }

    const repository = dependencies.getRepository();
    if (!repository) {
      return json(
        {
          error:
            "Opportunity persistence is not configured. Fictional development mode is read-only.",
        },
        503,
      );
    }

    try {
      const saved = await repository.saveReview(idResult.data, reviewResult.data);
      return json(saved);
    } catch (error) {
      if (error instanceof OpportunityNotFoundError) {
        return json({ error: "Opportunity not found." }, 404);
      }
      if (error instanceof OpportunityVersionConflictError) {
        return json(
          { error: "This opportunity changed after you opened it. Refresh before reviewing." },
          409,
        );
      }
      if (error instanceof z.ZodError) {
        return json({ error: "Stored opportunity data failed validation." }, 500);
      }
      if (error instanceof OpportunityPersistenceError) {
        return json({ error: "The review could not be persisted." }, 500);
      }
      return json({ error: "The review could not be saved." }, 500);
    }
  };
}
