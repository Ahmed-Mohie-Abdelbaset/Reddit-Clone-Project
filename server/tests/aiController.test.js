import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

const inferenceMock = vi.hoisted(() => ({ summarization: vi.fn() }));

vi.mock("@huggingface/inference", () => ({
  InferenceClient: class {
    summarization(...args) {
      return inferenceMock.summarization(...args);
    }
  },
}));

import aiController from "../controllers/aiController.js";

const { summarizePost } = aiController;
const Post = mongoose.model("Post");
const postId = "507f1f77bcf86cd799439011";

function makeResponse() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

describe("summarizePost", () => {
  beforeEach(() => {
    vi.stubEnv("AI_API_KEY", "test-key");
    inferenceMock.summarization.mockReset();
    vi.spyOn(Post, "findById").mockResolvedValue({
      _id: postId,
      title: "Test post",
      content: "A longer piece of content to summarize.",
      isRemoved: false,
      aiSummary: {},
    });
    vi.spyOn(Post, "findOneAndUpdate").mockResolvedValue({});
    inferenceMock.summarization.mockResolvedValue({
      summary_text: "Generated summary",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("generates and stores a summary", async () => {
    const res = makeResponse();

    await summarizePost({ params: { id: postId } }, res);

    expect(Post.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ _id: postId, title: "Test post" }),
      expect.objectContaining({
        $set: expect.objectContaining({
          "aiSummary.text": "Generated summary",
        }),
      }),
      { new: true, runValidators: true }
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ summary: "Generated summary", cached: false })
    );
  });

  it("returns a valid cached summary without calling the provider", async () => {
    const generatedAt = new Date("2026-12-20T12:00:00.000Z");
    Post.findById.mockResolvedValueOnce({
      _id: postId,
      isRemoved: false,
      aiSummary: { text: "Cached summary", generatedAt },
    });
    const res = makeResponse();

    await summarizePost({ params: { id: postId } }, res);

    expect(inferenceMock.summarization).not.toHaveBeenCalled();
    expect(Post.findOneAndUpdate).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      summary: "Cached summary",
      cached: true,
      generatedAt,
    });
  });

  it("returns an error when the AI provider fails", async () => {
    inferenceMock.summarization.mockRejectedValueOnce(new Error("provider failed"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = makeResponse();

    await summarizePost({ params: { id: postId } }, res);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({
      message: "AI service could not generate a summary",
    });
  });
});
