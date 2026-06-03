import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import {
  ReviewAlreadyDecidedError,
  ReviewNotFoundError
} from "../review/inMemoryReviewStore.js";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.too.large"
  ) {
    res.status(413).json({ error: "Request body too large." });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: "Invalid request body.",
      details: error.flatten()
    });
    return;
  }

  if (error instanceof ReviewNotFoundError) {
    res.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof ReviewAlreadyDecidedError) {
    res.status(409).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: "Internal server error." });
};
