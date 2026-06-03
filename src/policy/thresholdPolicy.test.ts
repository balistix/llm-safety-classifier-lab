import { describe, expect, it } from "vitest";
import {
  CATEGORY_THRESHOLDS,
  DEFAULT_THRESHOLD
} from "../config/safetyPolicy.js";
import type {
  ClassificationResult,
  SafetyCategory
} from "../domain/types.js";
import { ThresholdPolicy } from "./thresholdPolicy.js";

function classification(
  category: SafetyCategory,
  confidence: number
): ClassificationResult {
  return {
    category,
    confidence,
    evidence: {
      matchedKeywords: [],
      matchCount: 0,
      calibrationNote: "test"
    }
  };
}

describe("ThresholdPolicy", () => {
  it("returns review when confidence is just below the category threshold", () => {
    const policy = new ThresholdPolicy();
    const decision = policy.decide(
      classification("violence", CATEGORY_THRESHOLDS.violence - 0.01)
    );

    expect(decision.action).toBe("review");
  });

  it("returns block when confidence equals threshold and category is in BLOCK_SET", () => {
    const policy = new ThresholdPolicy();
    const decision = policy.decide(
      classification("violence", CATEGORY_THRESHOLDS.violence)
    );

    expect(decision.action).toBe("block");
  });

  it("returns allow when confidence equals threshold and category is not in BLOCK_SET", () => {
    const policy = new ThresholdPolicy();
    const decision = policy.decide(
      classification("safe", CATEGORY_THRESHOLDS.safe)
    );

    expect(decision.action).toBe("allow");
  });

  it("allows high confidence safe classifications", () => {
    const policy = new ThresholdPolicy();
    const decision = policy.decide(classification("safe", 0.92));

    expect(decision.action).toBe("allow");
  });

  it("reviews sexual content below its category-specific threshold", () => {
    const policy = new ThresholdPolicy();
    const decision = policy.decide(classification("sexual", 0.8));

    expect(decision.threshold).toBe(0.82);
    expect(decision.action).toBe("review");
  });

  it("falls back to DEFAULT_THRESHOLD for unknown categories", () => {
    const policy = new ThresholdPolicy();
    const unknownCategory = "unknown" as SafetyCategory;
    const decision = policy.decide(classification(unknownCategory, 0.79));

    expect(decision.threshold).toBe(DEFAULT_THRESHOLD);
    expect(decision.action).toBe("review");
  });
});
