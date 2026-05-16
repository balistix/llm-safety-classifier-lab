import type { ReviewRecord } from "../domain/types.js";

export function serializeReviewRecord(record: ReviewRecord) {
  return {
    escalation_id: record.id,
    text: record.text,
    context: record.context,
    category: record.category,
    confidence: record.confidence,
    evidence: record.evidence,
    policy: {
      action: record.policy.action,
      threshold: record.policy.threshold,
      block_set: record.policy.blockSet
    },
    status: record.status,
    created_at: record.createdAt,
    decision: record.decision,
    reviewer_id: record.reviewerId,
    notes: record.notes,
    decided_at: record.decidedAt
  };
}
