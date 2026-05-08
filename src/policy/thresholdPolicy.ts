import {
  BLOCK_SET,
  CATEGORY_THRESHOLDS,
  DEFAULT_THRESHOLD
} from "../config/safetyPolicy.js";
import type {
  ClassificationResult,
  PolicyDecision,
  PolicyService,
  SafetyCategory
} from "../domain/types.js";

export class ThresholdPolicy implements PolicyService {
  decide(classification: ClassificationResult): PolicyDecision {
    const threshold =
      CATEGORY_THRESHOLDS[classification.category] ?? DEFAULT_THRESHOLD;
    const isConfident = classification.confidence >= threshold;

    return {
      category: classification.category,
      confidence: classification.confidence,
      threshold,
      action: this.actionFor(classification.category, isConfident),
      blockSet: [...BLOCK_SET]
    };
  }

  private actionFor(category: SafetyCategory, isConfident: boolean) {
    if (!isConfident) {
      return "review";
    }

    return BLOCK_SET.has(category) ? "block" : "allow";
  }
}
