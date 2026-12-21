import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import commentController from "../controllers/commentController.js";

// The controller imports both models; reuse the registered mongoose models.
const Comment = mongoose.model("Comment");
const Post = mongoose.model("Post");
const { addComment, editComment } = commentController;

const MAX_COMMENT_LENGTH = 10000;

function makeRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

describe("comment content limit", () => {
  const postId = new mongoose.Types.ObjectId().toString();
  const userId = new mongoose.Types.ObjectId();

  let findPostSpy;

  beforeEach(() => {
    findPostSpy = vi.spyOn(Post, "findById").mockReturnValue({
      select: vi.fn().mockResolvedValue({ _id: postId, isRemoved: false }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects a new comment longer than 10000 characters", async () => {
    const createSpy = vi.spyOn(Comment, "create").mockResolvedValue(null);
    const res = makeRes();

    await addComment(
      {
        params: { postId },
        body: { content: "a".repeat(MAX_COMMENT_LENGTH + 1) },
        user: { _id: userId },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Comment cannot exceed 10000 characters",
    });
    expect(findPostSpy).not.toHaveBeenCalled();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("accepts a comment of exactly 10000 trimmed characters", async () => {
    const content = "a".repeat(MAX_COMMENT_LENGTH);
    const created = {
      _id: new mongoose.Types.ObjectId(),
      postId,
      authorId: userId,
      parentCommentId: null,
      content,
      isRemoved: false,
      populate: vi.fn().mockResolvedValue(undefined),
    };
    const createSpy = vi.spyOn(Comment, "create").mockResolvedValue(created);
    const res = makeRes();

    await addComment(
      {
        params: { postId },
        body: { content: `  ${content}  ` },
        user: { _id: userId },
      },
      res
    );

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ postId, authorId: userId, content })
    );
    expect(created.populate).toHaveBeenCalledWith("authorId", "username avatarUrl");
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(created);
  });

  it("rejects non-string and empty comment content with 400", async () => {
    const res = makeRes();

    await addComment(
      { params: { postId }, body: { content: 42 }, user: { _id: userId } },
      res
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: "Comment cannot be empty" });

    const res2 = makeRes();
    await addComment(
      { params: { postId }, body: { content: "   " }, user: { _id: userId } },
      res2
    );
    expect(res2.status).toHaveBeenCalledWith(400);
    expect(res2.json).toHaveBeenCalledWith({ message: "Comment cannot be empty" });
    expect(findPostSpy).not.toHaveBeenCalled();
  });

  it("rejects editing a comment longer than 10000 characters", async () => {
    const findByIdSpy = vi.spyOn(Comment, "findById");
    const res = makeRes();

    await editComment(
      {
        params: { id: new mongoose.Types.ObjectId().toString() },
        body: { content: "b".repeat(MAX_COMMENT_LENGTH + 1) },
        user: { _id: userId },
      },
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Comment cannot exceed 10000 characters",
    });
    expect(findByIdSpy).not.toHaveBeenCalled();
  });

  it("allows editing a comment to exactly 10000 characters", async () => {
    const content = "b".repeat(MAX_COMMENT_LENGTH);
    const doc = {
      _id: new mongoose.Types.ObjectId(),
      authorId: userId,
      content: "old",
      isRemoved: false,
      save: vi.fn().mockResolvedValue(undefined),
      populate: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(Comment, "findById").mockResolvedValue(doc);
    const res = makeRes();

    await editComment(
      {
        params: { id: String(doc._id) },
        body: { content: ` ${content} ` },
        user: { _id: userId },
      },
      res
    );

    expect(doc.content).toBe(content);
    expect(doc.save).toHaveBeenCalledTimes(1);
    expect(doc.populate).toHaveBeenCalledWith("authorId", "username avatarUrl");
    expect(res.json).toHaveBeenCalledWith(doc);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("enforces the 10000 character limit in the Comment schema", () => {
    const tooLong = new Comment({
      postId,
      authorId: userId,
      content: "a".repeat(MAX_COMMENT_LENGTH + 1),
    });
    const error = tooLong.validateSync();
    expect(error.errors.content.message).toBe(
      "Comment cannot exceed 10000 characters"
    );

    const atLimit = new Comment({
      postId,
      authorId: userId,
      content: "a".repeat(MAX_COMMENT_LENGTH),
    });
    expect(atLimit.validateSync()).toBeUndefined();
  });
});
