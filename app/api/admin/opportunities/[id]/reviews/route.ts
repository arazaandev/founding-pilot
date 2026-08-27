import { isAdmin } from "@/lib/admin-auth";
import { createOpportunityReviewHandler } from "@/lib/opportunity-review/review-handler";
import { getPersistentOpportunityRepository } from "@/lib/opportunity-review/server";

export const PATCH = createOpportunityReviewHandler({
  isAuthorized: isAdmin,
  getRepository: getPersistentOpportunityRepository,
});
