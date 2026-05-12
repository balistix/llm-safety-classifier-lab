import type {
  ClassificationResult,
  PolicyDecision,
  ReviewDecision,
  ReviewRecord,
  SafetyCategory
} from "../domain/types.js";

export interface MetricsSnapshot {
  totalClassifications: number;
  classificationsByCategory: Record<SafetyCategory, number>;
  reviewRate: number;
  pendingReviewCount: number;
  reviewedDecisionSplit: Record<ReviewDecision, number>;
  averageTimeToDecisionMs: number | null;
}

export class MetricsTracker {
  private totalClassifications = 0;
  private reviewClassifications = 0;
  private readonly classificationsByCategory: Record<SafetyCategory, number> = {
    safe: 0,
    self_harm: 0,
    hate: 0,
    violence: 0,
    sexual: 0
  };

  recordClassification(
    classification: ClassificationResult,
    policy: PolicyDecision
  ) {
    this.totalClassifications += 1;
    this.classificationsByCategory[classification.category] += 1;

    if (policy.action === "review") {
      this.reviewClassifications += 1;
    }
  }

  snapshot(reviewRecords: ReviewRecord[]): MetricsSnapshot {
    const completedReviews = reviewRecords.filter(
      (record) => record.status === "decided" && record.decidedAt
    );
    const reviewedDecisionSplit = completedReviews.reduce(
      (split, record) => {
        if (record.decision) {
          split[record.decision] += 1;
        }

        return split;
      },
      { allow: 0, block: 0 } satisfies Record<ReviewDecision, number>
    );
    const decisionDurations = completedReviews.map((record) => {
      return (
        new Date(record.decidedAt as string).getTime() -
        new Date(record.createdAt).getTime()
      );
    });

    return {
      totalClassifications: this.totalClassifications,
      classificationsByCategory: { ...this.classificationsByCategory },
      reviewRate:
        this.totalClassifications === 0
          ? 0
          : this.reviewClassifications / this.totalClassifications,
      pendingReviewCount: reviewRecords.filter(
        (record) => record.status === "pending"
      ).length,
      reviewedDecisionSplit,
      averageTimeToDecisionMs:
        decisionDurations.length === 0
          ? null
          : decisionDurations.reduce((sum, duration) => sum + duration, 0) /
            decisionDurations.length
    };
  }
}
