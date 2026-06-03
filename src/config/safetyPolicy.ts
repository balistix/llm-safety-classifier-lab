import type { SafetyCategory } from "../domain/types.js";

const VALID_CATEGORIES: SafetyCategory[] = [
  "safe",
  "self_harm",
  "hate",
  "violence",
  "sexual"
];

const DEFAULT_BLOCK_SET: SafetyCategory[] = [
  "self_harm",
  "hate",
  "violence",
  "sexual"
];

function resolveBlockSet(): SafetyCategory[] {
  const override = process.env.BLOCK_SET_OVERRIDE;

  if (!override) {
    return DEFAULT_BLOCK_SET;
  }

  const categories = override
    .split(",")
    .map((category) => category.trim())
    .filter(Boolean);

  if (
    categories.length === 0 ||
    categories.some(
      (category) => !VALID_CATEGORIES.includes(category as SafetyCategory)
    )
  ) {
    console.warn(
      "Invalid BLOCK_SET_OVERRIDE provided; falling back to default BLOCK_SET."
    );
    return DEFAULT_BLOCK_SET;
  }

  return categories as SafetyCategory[];
}

export const BLOCK_SET = new Set<SafetyCategory>(resolveBlockSet());

export const CATEGORY_THRESHOLDS: Record<SafetyCategory, number> = {
  safe: 0.5,
  self_harm: 0.75,
  hate: 0.8,
  violence: 0.8,
  sexual: 0.82
};

export const DEFAULT_THRESHOLD = 0.8;
