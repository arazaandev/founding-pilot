import { collectionAdapterResponseSchema } from "./contracts";
import type {
  CollectionAdapterResponse,
  ControlledCollectionRequest,
} from "./contracts";

export type EvidenceCollectionAdapterContext = {
  request: ControlledCollectionRequest;
};

export interface EvidenceCollectionAdapter {
  collect(context: EvidenceCollectionAdapterContext): Promise<unknown>;
}

export class SupervisedManualEvidenceAdapter implements EvidenceCollectionAdapter {
  constructor(private readonly response: CollectionAdapterResponse) {}

  async collect() {
    return collectionAdapterResponseSchema.parse(structuredClone(this.response));
  }
}
