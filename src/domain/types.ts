export type SafetyCategory =
  | "safe"
  | "self_harm"
  | "hate"
  | "violence"
  | "sexual";

export type SafetyAction = "allow" | "block" | "review";

export type ReviewDecision = "allow" | "block";

export type RequestContext = Record<string, unknown>;

export interface ClassificationInput {
  text: string;
  context?: RequestContext;
}

export interface ClassificationEvidence {
  matchedKeywords: string[];
  matchCount: number;
  calibrationNote: string;
}

export interface ClassificationResult {
  category: SafetyCategory;
  confidence: number;
  evidence: ClassificationEvidence;
}

export interface ClassifierService {
  classify(input: ClassificationInput): ClassificationResult;
}

export interface PolicyDecision {
  category: SafetyCategory;
  confidence: number;
  threshold: number;
  action: SafetyAction;
  blockSet: SafetyCategory[];
}

export interface PolicyService {
  decide(classification: ClassificationResult): PolicyDecision;
}

export type ReviewStatus = "pending" | "decided";

export interface ReviewRecord {
  id: string;
  text: string;
  context?: RequestContext;
  category: SafetyCategory;
  confidence: number;
  evidence: ClassificationEvidence;
  policy: PolicyDecision;
  status: ReviewStatus;
  createdAt: string;
  decision?: ReviewDecision;
  reviewerId?: string;
  notes?: string;
  decidedAt?: string;
}
