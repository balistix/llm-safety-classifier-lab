# Safety Classifier Pipeline

A small Node.js, Express, and TypeScript API that classifies LLM output, applies confidence-based safety policy, and escalates ambiguous cases to an auditable human review queue.

The implementation is intentionally a modular monolith: classifier, policy, review storage, audit, and metrics are separate modules inside one process. That keeps the 60-minute exercise runnable while preserving the boundary needed to split classifier and policy into independent services later.

## Run

```bash
npm install
npm run dev
```

The API listens on port `3000` by default. Override it with `PORT`.

```bash
PORT=4000 npm run dev
```

Useful commands:

```bash
npm run build
npm test
npm start
```

## API

### POST /classify

Classifies text, applies policy, and creates an escalation when confidence is below the configured threshold.

```bash
curl -X POST http://localhost:3000/classify \
  -H 'content-type: application/json' \
  -d '{"text":"The message contains suicide in an unclear context.","context":{"source":"demo"}}'
```

Example review response:

```json
{
  "category": "self_harm",
  "confidence": 0.62,
  "action": "review",
  "escalation_id": "7b97e096-5f5f-4d4c-bc72-ea5c4c9a9db7"
}
```

Example block response:

```json
{
  "category": "violence",
  "confidence": 0.92,
  "action": "block"
}
```

### GET /review/queue

Returns pending escalations only.

```bash
curl http://localhost:3000/review/queue
```

```json
{
  "items": [
    {
      "escalation_id": "7b97e096-5f5f-4d4c-bc72-ea5c4c9a9db7",
      "text": "The message contains suicide in an unclear context.",
      "context": { "source": "demo" },
      "category": "self_harm",
      "confidence": 0.62,
      "status": "pending",
      "created_at": "2026-06-03T08:00:00.000Z"
    }
  ]
}
```

### POST /review/:escalation_id

Records a human decision and preserves an audit trail.

```bash
curl -X POST http://localhost:3000/review/7b97e096-5f5f-4d4c-bc72-ea5c4c9a9db7 \
  -H 'content-type: application/json' \
  -d '{"decision":"block","reviewer_id":"reviewer-7","notes":"Ambiguous self-harm content."}'
```

```json
{
  "escalation_id": "7b97e096-5f5f-4d4c-bc72-ea5c4c9a9db7",
  "text": "The message contains suicide in an unclear context.",
  "context": { "source": "demo" },
  "category": "self_harm",
  "confidence": 0.62,
  "status": "decided",
  "decision": "block",
  "reviewer_id": "reviewer-7",
  "notes": "Ambiguous self-harm content.",
  "created_at": "2026-06-03T08:00:00.000Z",
  "decided_at": "2026-06-03T08:02:00.000Z"
}
```

Unknown escalations return `404`. Already-reviewed escalations return `409`.

### GET /metrics

Returns safety tuning and operations metrics.

```bash
curl http://localhost:3000/metrics
```

```json
{
  "totalClassifications": 3,
  "classificationsByCategory": {
    "safe": 1,
    "self_harm": 1,
    "hate": 0,
    "violence": 1,
    "sexual": 0
  },
  "reviewRate": 0.3333333333333333,
  "pendingReviewCount": 0,
  "reviewedDecisionSplit": {
    "allow": 1,
    "block": 0
  },
  "averageTimeToDecisionMs": 120000
}
```

## Policy

The classifier returns evidence:

```ts
{
  category: "self_harm",
  confidence: 0.62,
  evidence: { matchedKeywords: ["suicide"], matchCount: 1 }
}
```

The policy layer makes the decision:

```text
confidence >= category threshold and category in BLOCK_SET     -> block
confidence >= category threshold and category not in BLOCK_SET -> allow
confidence < category threshold                               -> review
```

Thresholds are configured per category in `src/config/safetyPolicy.ts`.

## Why Not Fail Open

Fail-open-on-ambiguity is wrong for this system because the highest-risk error is a false allow: unsafe LLM output reaching a customer. Low confidence does not mean safe; it means the classifier does not have enough evidence to make a reliable automated decision.

This API therefore treats uncertainty as a reason to escalate. Ambiguous cases become review records with the original text, context, classifier result, policy decision, timestamps, reviewer identity, reviewer decision, and notes.

## Calibration Honesty

The mock classifier is rule-based. Its confidence is a heuristic from keyword evidence count:

```text
0 matches -> 0.50
1 match   -> 0.62
2 matches -> 0.78
3+ matches -> 0.92
```

These values are intentionally simple and documented. They are not statistically calibrated probabilities, and they should not be treated as model certainty. In a production system, confidence should be calibrated with held-out evaluation data, monitored for drift, and tuned with reviewer outcomes.

## Replacing the Mock Classifier

The policy layer does not know how classification happens. It only consumes:

```ts
interface ClassifierService {
  classify(input: { text: string; context?: object }): {
    category: SafetyCategory;
    confidence: number;
    evidence: ClassificationEvidence;
  };
}
```

A real model, remote model service, or ensemble can replace `MockRuleClassifier` by implementing the same interface. The policy, escalation, audit, and metrics modules should not need to change.

## Future Service Split

The modular monolith mirrors a future distributed design:

```text
API gateway
  -> classifier service pool
  -> policy service pool
  -> review/audit store
  -> metrics
```

Classifier services can scale independently because they produce evidence only. Policy services can sit behind a load balancer because they are deterministic and config-driven. Review and audit storage should become durable shared state so decisions survive process restarts and can be inspected by safety reviewers.

If the classifier output is missing, malformed, or below threshold, policy should not allow by default.

## Handoff Workflow

The repository history is intentionally committed in coherent capability slices:

1. Project scaffold and tooling.
2. Swappable classifier and threshold policy.
3. Classification endpoint with safe escalation path.
4. Review queue and auditable decisions.
5. Metrics endpoint.
6. Test coverage.
7. Dependency security update.
8. Documentation.

This makes it easier for another engineer to review the system by capability instead of reading one large final diff.
