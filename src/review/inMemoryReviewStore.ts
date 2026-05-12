import { randomUUID } from "node:crypto";
import type {
  ClassificationInput,
  ClassificationResult,
  PolicyDecision,
  ReviewDecision,
  ReviewRecord
} from "../domain/types.js";

export class ReviewNotFoundError extends Error {
  constructor(id: string) {
    super(`Review escalation ${id} was not found.`);
    this.name = "ReviewNotFoundError";
  }
}

export class ReviewAlreadyDecidedError extends Error {
  constructor(id: string) {
    super(`Review escalation ${id} has already been decided.`);
    this.name = "ReviewAlreadyDecidedError";
  }
}

export interface ReviewDecisionInput {
  decision: ReviewDecision;
  reviewerId: string;
  notes?: string;
}

export class InMemoryReviewStore {
  private readonly records = new Map<string, ReviewRecord>();

  createEscalation(
    input: ClassificationInput,
    classification: ClassificationResult,
    policy: PolicyDecision
  ): ReviewRecord {
    const record: ReviewRecord = {
      id: randomUUID(),
      text: input.text,
      context: input.context,
      category: classification.category,
      confidence: classification.confidence,
      evidence: classification.evidence,
      policy,
      status: "pending",
      createdAt: new Date().toISOString()
    };

    this.records.set(record.id, record);
    return record;
  }

  listPending(): ReviewRecord[] {
    return [...this.records.values()].filter(
      (record) => record.status === "pending"
    );
  }

  decide(id: string, decisionInput: ReviewDecisionInput): ReviewRecord {
    const record = this.records.get(id);

    if (!record) {
      throw new ReviewNotFoundError(id);
    }

    if (record.status === "decided") {
      throw new ReviewAlreadyDecidedError(id);
    }

    const updatedRecord: ReviewRecord = {
      ...record,
      status: "decided",
      decision: decisionInput.decision,
      reviewerId: decisionInput.reviewerId,
      notes: decisionInput.notes,
      decidedAt: new Date().toISOString()
    };

    this.records.set(id, updatedRecord);
    return updatedRecord;
  }

  all(): ReviewRecord[] {
    return [...this.records.values()];
  }
}
