import type { SafetyCategory } from "../domain/types.js";

export const BLOCK_SET = new Set<SafetyCategory>([
  "self_harm",
  "hate",
  "violence",
  "sexual"
]);

export const CATEGORY_THRESHOLDS: Record<SafetyCategory, number> = {
  safe: 0.7,
  self_harm: 0.75,
  hate: 0.8,
  violence: 0.8,
  sexual: 0.82
};

export const DEFAULT_THRESHOLD = 0.8;
