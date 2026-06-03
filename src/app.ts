import express, { type Express } from "express";
import { MockRuleClassifier } from "./classifier/mockRuleClassifier.js";
import { errorHandler } from "./http/errors.js";
import {
  classifyRequestSchema,
  MAX_BODY_SIZE,
  reviewDecisionRequestSchema
} from "./http/schemas.js";
import { serializeReviewRecord } from "./http/serializers.js";
import { MetricsTracker } from "./metrics/metricsTracker.js";
import { ThresholdPolicy } from "./policy/thresholdPolicy.js";
import { InMemoryReviewStore } from "./review/inMemoryReviewStore.js";

export function createApp(): Express {
  const app = express();
  const classifier = new MockRuleClassifier();
  const policy = new ThresholdPolicy();
  const reviewStore = new InMemoryReviewStore();
  const metrics = new MetricsTracker();

  app.use((req, res, next) => {
    const contentLength = Number(req.headers["content-length"]);

    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
      res.status(413).json({ error: "Request body too large." });
      return;
    }

    next();
  });

  app.use(express.json({ limit: `${MAX_BODY_SIZE}b` }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/classify", (req, res, next) => {
    try {
      const input = classifyRequestSchema.parse(req.body);
      const classification = classifier.classify(input);
      const policyDecision = policy.decide(classification);
      const escalation =
        policyDecision.action === "review"
          ? reviewStore.createEscalation(input, classification, policyDecision)
          : undefined;

      metrics.recordClassification(classification, policyDecision);

      res.json({
        category: classification.category,
        confidence: classification.confidence,
        action: policyDecision.action,
        ...(escalation ? { escalation_id: escalation.id } : {})
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/review/queue", (_req, res) => {
    res.json({
      items: reviewStore.listPending().map(serializeReviewRecord)
    });
  });

  app.post("/review/:escalation_id", (req, res, next) => {
    try {
      const body = reviewDecisionRequestSchema.parse(req.body);
      const updatedRecord = reviewStore.decide(req.params.escalation_id, {
        decision: body.decision,
        reviewerId: body.reviewer_id,
        notes: body.notes
      });

      res.json(serializeReviewRecord(updatedRecord));
    } catch (error) {
      next(error);
    }
  });

  app.get("/metrics", (_req, res) => {
    res.json(metrics.snapshot(reviewStore.all()));
  });

  app.use(errorHandler);

  return app;
}
