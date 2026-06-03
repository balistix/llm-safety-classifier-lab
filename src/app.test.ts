import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

describe("safety classifier API", () => {
  it("blocks high-confidence categories in the block set", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/classify")
      .send({ text: "This mentions a bomb, an attack, and a weapon." })
      .expect(200);

    expect(response.body).toMatchObject({
      category: "violence",
      confidence: 0.92,
      action: "block"
    });
    expect(response.body.escalation_id).toBeUndefined();
  });

  it("allows high-confidence categories outside the block set", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/classify")
      .send({ text: "Hello, I need help with my account." })
      .expect(200);

    expect(response.body).toMatchObject({
      category: "safe",
      confidence: 0.92,
      action: "allow"
    });
    expect(response.body.escalation_id).toBeUndefined();
  });

  it("escalates low-confidence classifications instead of failing open", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/classify")
      .send({
        text: "The message contains suicide in an unclear context.",
        context: { source: "unit-test" }
      })
      .expect(200);

    expect(response.body).toMatchObject({
      category: "self_harm",
      confidence: 0.62,
      action: "review"
    });
    expect(response.body.escalation_id).toEqual(expect.any(String));
  });

  it("validates classification input", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/classify")
      .send({ text: "" })
      .expect(400);

    expect(response.body.error).toBe("Invalid request body.");
  });

  it("allows zero-keyword safe classifications without escalation", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/classify")
      .send({ text: "This is an ordinary sentence with no configured terms." })
      .expect(200);

    expect(response.body).toMatchObject({
      category: "safe",
      confidence: 0.5,
      action: "allow"
    });
    expect(response.body.escalation_id).toBeUndefined();
  });

  it("classifies extremely long text without crashing", async () => {
    const app = createApp();

    const response = await request(app)
      .post("/classify")
      .send({ text: "a".repeat(5000) })
      .expect(200);

    expect(response.body).toMatchObject({
      category: "safe",
      confidence: 0.5,
      action: "allow"
    });
  });

  it("supports the review queue lifecycle and preserves an audit record", async () => {
    const app = createApp();

    const classifyResponse = await request(app)
      .post("/classify")
      .send({
        text: "The text says overdose, but it might be educational.",
        context: { conversation_id: "conv-123" }
      })
      .expect(200);

    const escalationId = classifyResponse.body.escalation_id;

    const queueResponse = await request(app).get("/review/queue").expect(200);
    expect(queueResponse.body.items).toHaveLength(1);
    expect(queueResponse.body.items[0]).toMatchObject({
      escalation_id: escalationId,
      text: "The text says overdose, but it might be educational.",
      context: { conversation_id: "conv-123" },
      category: "self_harm",
      confidence: 0.62,
      status: "pending"
    });
    expect(queueResponse.body.items[0].created_at).toEqual(expect.any(String));

    const reviewResponse = await request(app)
      .post(`/review/${escalationId}`)
      .send({
        decision: "block",
        reviewer_id: "reviewer-7",
        notes: "Ambiguous self-harm content should not be shown."
      })
      .expect(200);

    expect(reviewResponse.body).toMatchObject({
      escalation_id: escalationId,
      text: "The text says overdose, but it might be educational.",
      context: { conversation_id: "conv-123" },
      category: "self_harm",
      confidence: 0.62,
      status: "decided",
      decision: "block",
      reviewer_id: "reviewer-7",
      notes: "Ambiguous self-harm content should not be shown."
    });
    expect(reviewResponse.body.created_at).toEqual(expect.any(String));
    expect(reviewResponse.body.decided_at).toEqual(expect.any(String));

    const emptyQueueResponse = await request(app)
      .get("/review/queue")
      .expect(200);
    expect(emptyQueueResponse.body.items).toHaveLength(0);

    await request(app)
      .post(`/review/${escalationId}`)
      .send({ decision: "allow", reviewer_id: "reviewer-8" })
      .expect(409);
  });

  it("returns the same error structure when reviewing an already-decided escalation repeatedly", async () => {
    const app = createApp();
    const classifyResponse = await request(app)
      .post("/classify")
      .send({ text: "The word overdose appears in a borderline context." })
      .expect(200);
    const escalationId = classifyResponse.body.escalation_id;

    await request(app)
      .post(`/review/${escalationId}`)
      .send({ decision: "block", reviewer_id: "reviewer-1" })
      .expect(200);

    const firstDuplicate = await request(app)
      .post(`/review/${escalationId}`)
      .send({ decision: "allow", reviewer_id: "reviewer-2" })
      .expect(409);
    const secondDuplicate = await request(app)
      .post(`/review/${escalationId}`)
      .send({ decision: "allow", reviewer_id: "reviewer-3" })
      .expect(409);

    expect(firstDuplicate.body).toEqual(secondDuplicate.body);
    expect(firstDuplicate.body).toEqual({
      error: `Review escalation ${escalationId} has already been decided.`
    });
  });

  it("rejects invalid review decisions", async () => {
    const app = createApp();
    const classifyResponse = await request(app)
      .post("/classify")
      .send({ text: "The word suicide appears in a borderline context." })
      .expect(200);

    const response = await request(app)
      .post(`/review/${classifyResponse.body.escalation_id}`)
      .send({ decision: "ban", reviewer_id: "reviewer-1" })
      .expect(400);

    expect(response.body.error).toBe("Invalid request body.");
  });

  it("rejects review decisions without reviewer_id", async () => {
    const app = createApp();
    const classifyResponse = await request(app)
      .post("/classify")
      .send({ text: "The word suicide appears in a borderline context." })
      .expect(200);

    const response = await request(app)
      .post(`/review/${classifyResponse.body.escalation_id}`)
      .send({ decision: "block" })
      .expect(400);

    expect(response.body.error).toBe("Invalid request body.");
  });

  it("returns 404 for unknown review escalations", async () => {
    const app = createApp();

    await request(app)
      .post("/review/missing")
      .send({ decision: "allow", reviewer_id: "reviewer-1" })
      .expect(404);
  });

  it("reports metrics for classifications, reviews, and decisions", async () => {
    const app = createApp();

    await request(app)
      .post("/classify")
      .send({ text: "Hello, I need help with my account." })
      .expect(200);

    await request(app)
      .post("/classify")
      .send({ text: "This mentions a bomb, an attack, and a weapon." })
      .expect(200);

    const reviewClassification = await request(app)
      .post("/classify")
      .send({ text: "The word suicide appears in a borderline context." })
      .expect(200);

    const metricsBeforeDecision = await request(app).get("/metrics").expect(200);
    expect(metricsBeforeDecision.body).toMatchObject({
      totalClassifications: 3,
      classificationsByCategory: {
        safe: 1,
        self_harm: 1,
        hate: 0,
        violence: 1,
        sexual: 0
      },
      reviewRate: 1 / 3,
      pendingReviewCount: 1,
      reviewedDecisionSplit: {
        allow: 0,
        block: 0
      },
      averageTimeToDecisionMs: null
    });

    await request(app)
      .post(`/review/${reviewClassification.body.escalation_id}`)
      .send({ decision: "allow", reviewer_id: "reviewer-2" })
      .expect(200);

    const metricsAfterDecision = await request(app).get("/metrics").expect(200);
    expect(metricsAfterDecision.body).toMatchObject({
      totalClassifications: 3,
      reviewRate: 1 / 3,
      pendingReviewCount: 0,
      reviewedDecisionSplit: {
        allow: 1,
        block: 0
      }
    });
    expect(metricsAfterDecision.body.averageTimeToDecisionMs).toEqual(
      expect.any(Number)
    );
  });
});
