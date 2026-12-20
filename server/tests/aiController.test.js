import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

const fetchMock = vi.hoisted(() => vi.fn());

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
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        candidates: [{ content: { parts: [{ text: "Generated summary" }] } }],
      }),
    });
    vi.spyOn(Post, "findById").mockResolvedValue({
      _id: postId,
      title: "Test post",
      content: "A longer piece of content to summarize.",
      isRemoved: false,
      aiSummary: {},
    });
    vi.spyOn(Post, "findOneAndUpdate").mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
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
    expect(fetchMock).toHaveBeenCalledWith(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      expect.objectContaining({
        method: "POST",
        headers: {
          "x-goog-api-key": "test-key",
          "Content-Type": "application/json",
        },
      })
    );
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(requestBody.systemInstruction.parts[0].text).toBe(
      "Summarize the post accurately in a concise paragraph. Include its main point and omit unnecessary details."
    );
    expect(requestBody.contents[0].parts[0].text).toBe(
      "Title: Test post\n\nContent: A longer piece of content to summarize."
    );
    expect(requestBody.generationConfig).toEqual({
      maxOutputTokens: 100,
      temperature: 0.2,
      thinkingConfig: { thinkingLevel: "low" },
    });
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

    expect(fetchMock).not.toHaveBeenCalled();
    expect(Post.findOneAndUpdate).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      summary: "Cached summary",
      cached: true,
      generatedAt,
    });
  });

  it("returns an error when the AI provider fails", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: vi.fn().mockResolvedValue({
        error: { message: "x-goog-api-key: test-key" },
      }),
    });
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = makeResponse();

    await summarizePost({ params: { id: postId } }, res);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({
      message: "AI service could not generate a summary",
    });
    expect(logError).toHaveBeenCalledWith(
      "AI summarization failed during",
      "provider",
      expect.objectContaining({
        name: "GoogleApiError",
        message: "x-goog-api-key: [REDACTED]",
        status: 429,
      })
    );
    expect(JSON.stringify(logError.mock.calls)).not.toContain("test-key");
  });
});
