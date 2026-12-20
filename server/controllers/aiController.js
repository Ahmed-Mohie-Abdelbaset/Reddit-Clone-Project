const mongoose = require("mongoose");
const Post = require("../models/Post");

// Fares has modified this code
const MODEL = "facebook/bart-large-cnn";
const INFERENCE_TIMEOUT_MS = 30000;

const hasValidCachedSummary = (aiSummary) =>
  typeof aiSummary?.text === "string" &&
  aiSummary.text.trim().length > 0 &&
  aiSummary.generatedAt instanceof Date &&
  !Number.isNaN(aiSummary.generatedAt.getTime());

const summarizePost = async (req, res) => {
  let stage = "database";

  try {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    const post = await Post.findById(id);

    if (!post || post.isRemoved) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (hasValidCachedSummary(post.aiSummary)) {
      return res.status(200).json({
        summary: post.aiSummary.text.trim(),
        cached: true,
        generatedAt: post.aiSummary.generatedAt,
      });
    }

    if (!post.content || !post.content.trim()) {
      return res.status(400).json({
        message: "This post has no content to summarize",
      });
    }

    const apiKey = process.env.AI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        message: "AI service is not configured yet",
      });
    }

    const textToSummarize = `Title: ${post.title}\n\nContent: ${post.content}`;
    const abortController = new AbortController();
    let timeout;
    let result;

    stage = "provider";
    try {
      const { InferenceClient } = await import("@huggingface/inference");
      const hf = new InferenceClient(apiKey);
      const timeoutPromise = new Promise((resolve, reject) => {
        timeout = setTimeout(() => {
          abortController.abort();
          const error = new Error("AI summarization timed out");
          error.name = "TimeoutError";
          reject(error);
        }, INFERENCE_TIMEOUT_MS);
      });

      result = await Promise.race([
        hf.summarization(
          {
            model: MODEL,
            inputs: textToSummarize,
            parameters: {
              truncation: "only_first",
              generate_parameters: {
                max_length: 100,
              },
            },
          },
          {
            signal: abortController.signal,
            retry_on_error: false,
          }
        ),
        timeoutPromise,
      ]);
    } finally {
      clearTimeout(timeout);
    }

    const summary =
      typeof result?.summary_text === "string" ? result.summary_text.trim() : "";

    if (!summary) {
      return res.status(502).json({
        message: "AI could not generate a summary",
      });
    }

    const generatedAt = new Date();
    stage = "database";
    const savedPost = await Post.findOneAndUpdate(
      {
        _id: post._id,
        title: post.title,
        content: post.content,
        isRemoved: { $ne: true },
      },
      {
        $set: {
          "aiSummary.text": summary,
          "aiSummary.generatedAt": generatedAt,
        },
      },
      { new: true, runValidators: true }
    );

    if (!savedPost) {
      const currentPost = await Post.findById(post._id);
      if (!currentPost || currentPost.isRemoved) {
        return res.status(404).json({ message: "Post not found" });
      }

      return res.status(409).json({
        message: "Post changed while the summary was being generated. Please retry.",
      });
    }

    return res.status(200).json({
      summary,
      cached: false,
      generatedAt,
    });
  } catch (error) {
    if (stage === "provider") {
      const redactSensitiveValues = (value) => {
        let detail = String(value);
        const apiKey = process.env.AI_API_KEY?.trim();
        if (apiKey) detail = detail.split(apiKey).join("[REDACTED]");
        return detail
          .replace(/\bBearer\s+[^\s"'`,;}\]]+/gi, "Bearer [REDACTED]")
          .replace(/\bhf_[A-Za-z0-9]{20,}\b/g, "[REDACTED]")
          .replace(
            /\b(authorization|proxy-authorization)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;}\]]+)/gi,
            "$1: [REDACTED]"
          )
          .replace(
            /\b((?:api[_-]?key|token|secret|password)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;}\]]+)/gi,
            "$1[REDACTED]"
          );
      };
      const cause = error?.cause;

      console.error("AI summarization failed during", stage, {
        name:
          error?.name == null
            ? undefined
            : redactSensitiveValues(error.name),
        message:
          error?.message == null && typeof error !== "string"
            ? undefined
            : redactSensitiveValues(error?.message ?? error),
        status: error?.status ?? error?.statusCode ?? error?.response?.status,
        cause:
          cause == null
            ? undefined
            : redactSensitiveValues(cause?.message ?? cause),
      });
    } else {
      console.error("AI summarization failed during", stage);
    }

    if (stage === "provider") {
      if (error?.name === "AbortError" || error?.name === "TimeoutError") {
        return res.status(504).json({
          message: "AI summarization timed out",
        });
      }

      return res.status(502).json({
        message: "AI service could not generate a summary",
      });
    }

    return res.status(500).json({
      message: "Unable to process the summary request",
    });
  }
};

module.exports = { summarizePost };
