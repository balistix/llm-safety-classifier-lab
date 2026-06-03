import { z } from "zod";

export const MAX_BODY_SIZE = 10000;
const MAX_CONTEXT_SERIALIZED_SIZE = 5 * 1024;
const MAX_CONTEXT_KEYS = 10;
const MAX_CONTEXT_KEY_LENGTH = 100;
const MAX_CONTEXT_DEPTH = 2;

function getNestedDepth(value: unknown): number {
  if (value === null || typeof value !== "object") {
    return 0;
  }

  if (Array.isArray(value)) {
    return 1 + Math.max(0, ...value.map(getNestedDepth));
  }

  return (
    1 +
    Math.max(
      0,
      ...Object.values(value as Record<string, unknown>).map(getNestedDepth)
    )
  );
}

const contextSchema = z.record(z.unknown()).superRefine((context, ctx) => {
  const keys = Object.keys(context);

  if (keys.length > MAX_CONTEXT_KEYS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `context cannot contain more than ${MAX_CONTEXT_KEYS} keys`
    });
  }

  for (const key of keys) {
    if (key.length > MAX_CONTEXT_KEY_LENGTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `context keys cannot exceed ${MAX_CONTEXT_KEY_LENGTH} characters`
      });
    }
  }

  if (getNestedDepth(context) > MAX_CONTEXT_DEPTH) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `context cannot be nested deeper than ${MAX_CONTEXT_DEPTH} levels`
    });
  }

  if (Buffer.byteLength(JSON.stringify(context), "utf8") > MAX_CONTEXT_SERIALIZED_SIZE) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "serialized context cannot exceed 5KB"
    });
  }
});

export const classifyRequestSchema = z.object({
  text: z.string().trim().min(1, "text is required"),
  context: contextSchema.optional()
});

export const reviewDecisionRequestSchema = z.object({
  decision: z.enum(["allow", "block"]),
  reviewer_id: z.string().trim().min(1, "reviewer_id is required"),
  notes: z.string().trim().optional()
});
