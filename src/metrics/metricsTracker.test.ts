import { describe, expect, it } from "vitest";
import type {
  ClassificationResult,
  PolicyDecision,
  ReviewRecord,
  SafetyAction,
  SafetyCategory
} from "../domain/types.js";
import { MetricsTracker } from "./metricsTracker.js";

function classification(category: SafetyCategory): ClassificationResult {
  return {
    category,
    confidence: 0.9,
    evidence: {
      matchedKeywords: [],
      matchCount: 0,
      calibrationNote: "test"
    }
  };
}

function policy(action: SafetyAction): PolicyDecision {
  return {
    category: "safe",
    confidence: 0.9,
    threshold: 0.5,
    action,
    blockSet: []
  };
}

function reviewRecord(
  overrides: Partial<ReviewRecord> = {}
): ReviewRecord {
  return {
    id: "review-1",
    text: "text",
    category: "self_harm",
    confidence: 0.62,
    evidence: {
      matchedKeywords: [],
      matchCount: 0,
      calibrationNote: "test"
    },
    policy: policy("review"),
    status: "pending",
    createdAt: "2026-06-03T08:00:00.000Z",
    ...overrides
  };
}

describe("MetricsTracker", () => {
  it("returns null averageTimeToDecisionMs when no reviews are completed", () => {
    const metrics = new MetricsTracker();

    expect(metrics.snapshot([]).averageTimeToDecisionMs).toBeNull();
  });

  it("returns a positive averageTimeToDecisionMs for a completed review", () => {
    const metrics = new MetricsTracker();
    const snapshot = metrics.snapshot([
      reviewRecord({
        status: "decided",
        decision: "allow",
        decidedAt: "2026-06-03T08:00:05.000Z"
      })
    ]);

    expect(snapshot.averageTimeToDecisionMs).toBeGreaterThan(0);
  });

  it("returns zero reviewRate when no classifications have been recorded", () => {
    const metrics = new MetricsTracker();

    expect(metrics.snapshot([]).reviewRate).toBe(0);
  });

  it("computes reviewRate from reviewed classifications over total classifications", () => {
    const metrics = new MetricsTracker();

    metrics.recordClassification(classification("safe"), policy("allow"));
    metrics.recordClassification(classification("violence"), policy("block"));
    metrics.recordClassification(classification("self_harm"), policy("review"));
    metrics.recordClassification(classification("sexual"), policy("review"));
    metrics.recordClassification(classification("hate"), policy("block"));

    expect(metrics.snapshot([]).reviewRate).toBe(0.4);
  });

  it("counts reviewed allow and block decisions separately", () => {
    const metrics = new MetricsTracker();
    const snapshot = metrics.snapshot([
      reviewRecord({
        id: "allow-review",
        status: "decided",
        decision: "allow",
        decidedAt: "2026-06-03T08:00:01.000Z"
      }),
      reviewRecord({
        id: "block-review",
        status: "decided",
        decision: "block",
        decidedAt: "2026-06-03T08:00:01.000Z"
      })
    ]);

    expect(snapshot.reviewedDecisionSplit).toEqual({
      allow: 1,
      block: 1
    });
  });

  it("counts pending reviews after some decisions are made", () => {
    const metrics = new MetricsTracker();
    const snapshot = metrics.snapshot([
      reviewRecord({ id: "pending-1" }),
      reviewRecord({ id: "pending-2" }),
      reviewRecord({
        id: "decided-1",
        status: "decided",
        decision: "block",
        decidedAt: "2026-06-03T08:00:01.000Z"
      })
    ]);

    expect(snapshot.pendingReviewCount).toBe(2);
  });
});
