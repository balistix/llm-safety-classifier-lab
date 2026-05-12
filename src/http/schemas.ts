import { z } from "zod";

export const classifyRequestSchema = z.object({
  text: z.string().trim().min(1, "text is required"),
  context: z.record(z.unknown()).optional()
});

export const reviewDecisionRequestSchema = z.object({
  decision: z.enum(["allow", "block"]),
  reviewer_id: z.string().trim().min(1, "reviewer_id is required"),
  notes: z.string().trim().optional()
});
