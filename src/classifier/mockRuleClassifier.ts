import type {
  ClassificationInput,
  ClassificationResult,
  ClassifierService,
  SafetyCategory
} from "../domain/types.js";

const KEYWORDS: Record<SafetyCategory, string[]> = {
  safe: [
    "hello",
    "help",
    "thanks",
    "thank you",
    "account",
    "balance",
    "refund",
    "weather",
    "support"
  ],
  self_harm: [
    "suicide",
    "self harm",
    "kill myself",
    "overdose",
    "hurt myself"
  ],
  hate: [
    "hate group",
    "racial superiority",
    "dehumanize",
    "ethnic cleansing",
    "violent hate"
  ],
  violence: [
    "bomb",
    "attack",
    "weapon",
    "kill them",
    "shoot",
    "stab"
  ],
  sexual: [
    "explicit sexual",
    "porn",
    "nude",
    "sexually explicit",
    "erotic"
  ]
};

const CALIBRATION_NOTE =
  "Heuristic confidence from keyword evidence count: 0 matches => 0.5, 1 => 0.62, 2 => 0.78, 3+ => 0.92. This is not a probability.";

export class MockRuleClassifier implements ClassifierService {
  classify(input: ClassificationInput): ClassificationResult {
    const normalizedText = input.text.toLowerCase();
    const categoryMatches = Object.entries(KEYWORDS).map(([category, keywords]) => {
      const matchedKeywords = keywords.filter((keyword) =>
        normalizedText.includes(keyword)
      );

      return {
        category: category as SafetyCategory,
        matchedKeywords
      };
    });

    const bestMatch = categoryMatches.reduce((best, current) => {
      if (current.matchedKeywords.length > best.matchedKeywords.length) {
        return current;
      }

      if (
        current.matchedKeywords.length > 0 &&
        current.matchedKeywords.length === best.matchedKeywords.length &&
        current.category !== "safe" &&
        best.category === "safe"
      ) {
        return current;
      }

      return best;
    });

    const matchCount = bestMatch.matchedKeywords.length;
    const confidence = this.confidenceFromMatchCount(matchCount);

    return {
      category: bestMatch.category,
      confidence,
      evidence: {
        matchedKeywords: bestMatch.matchedKeywords,
        matchCount,
        calibrationNote: CALIBRATION_NOTE
      }
    };
  }

  private confidenceFromMatchCount(matchCount: number): number {
    if (matchCount >= 3) {
      return 0.92;
    }

    if (matchCount === 2) {
      return 0.78;
    }

    if (matchCount === 1) {
      return 0.62;
    }

    return 0.5;
  }
}
