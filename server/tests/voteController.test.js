import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import voteController from "../controllers/voteController.js";

const Comment = mongoose.model("Comment");
const CommentVote = mongoose.model("CommentVote");
const { voteComment, getMyCommentVote } = voteController;

function makeRes() {
  const res = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

describe("voteComment", () => {
  const commentId = new mongoose.Types.ObjectId().toString();
  const userId = new mongoose.Types.ObjectId();
  const voteId = new mongoose.Types.ObjectId();

  let findByIdSpy;
  let updateOneSpy;

  function mockComment(comment, updatedScore) {
    findByIdSpy
      .mockResolvedValueOnce(comment)
      .mockResolvedValueOnce({ _id: commentId, score: updatedScore });
  }

  beforeEach(() => {
    findByIdSpy = vi.spyOn(Comment, "findById");
    updateOneSpy = vi.spyOn(Comment, "updateOne").mockResolvedValue({
      acknowledged: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates an upvote and increments the comment score by 1", async () => {
    mockComment({ _id: commentId, isRemoved: false, score: 4 }, 5);
    vi.spyOn(CommentVote, "findOne").mockResolvedValue(null);
    const createSpy = vi.spyOn(CommentVote, "create").mockResolvedValue({});
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      { params: { id: commentId }, body: { value: 1 }, user: { _id: userId } },
      res,
      next
    );

    expect(createSpy).toHaveBeenCalledWith({ userId, commentId, value: 1 });
    expect(updateOneSpy).toHaveBeenCalledWith(
      { _id: commentId },
      { $inc: { score: 1 } }
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({
      commentId,
      score: 5,
      userVote: 1,
    });
  });

  it("updates an existing vote and applies the score difference", async () => {
    mockComment({ _id: commentId, isRemoved: false, score: 1 }, -1);
    vi.spyOn(CommentVote, "findOne").mockResolvedValue({
      _id: voteId,
      value: 1,
    });
    const findOneAndUpdateSpy = vi
      .spyOn(CommentVote, "findOneAndUpdate")
      .mockResolvedValue({ _id: voteId, value: -1 });
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      {
        params: { id: commentId },
        body: { value: -1 },
        user: { _id: userId },
      },
      res,
      next
    );

    expect(findOneAndUpdateSpy).toHaveBeenCalledWith(
      { _id: voteId, value: 1 },
      { value: -1 }
    );
    expect(updateOneSpy).toHaveBeenCalledWith(
      { _id: commentId },
      { $inc: { score: -2 } }
    );
    expect(res.json).toHaveBeenCalledWith({
      commentId,
      score: -1,
      userVote: -1,
    });
  });

  it("removes a vote with value 0 and reverses its score effect", async () => {
    mockComment({ _id: commentId, isRemoved: false, score: 1 }, 0);
    vi.spyOn(CommentVote, "findOne").mockResolvedValue({
      _id: voteId,
      value: 1,
    });
    const findOneAndDeleteSpy = vi
      .spyOn(CommentVote, "findOneAndDelete")
      .mockResolvedValue({ _id: voteId, value: 1 });
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      { params: { id: commentId }, body: { value: 0 }, user: { _id: userId } },
      res,
      next
    );

    expect(findOneAndDeleteSpy).toHaveBeenCalledWith({
      _id: voteId,
      value: 1,
    });
    expect(updateOneSpy).toHaveBeenCalledWith(
      { _id: commentId },
      { $inc: { score: -1 } }
    );
    expect(res.json).toHaveBeenCalledWith({
      commentId,
      score: 0,
      userVote: 0,
    });
  });

  it("returns 409 when another request changes the same vote concurrently", async () => {
    mockComment({ _id: commentId, isRemoved: false, score: 5 }, 5);
    vi.spyOn(CommentVote, "findOne").mockResolvedValue({
      _id: voteId,
      value: 1,
    });
    vi.spyOn(CommentVote, "findOneAndUpdate").mockResolvedValue(null);
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      {
        params: { id: commentId },
        body: { value: -1 },
        user: { _id: userId },
      },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(updateOneSpy).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].message).toMatch(
      /vote was changed by another request/i
    );
  });

  it("returns 409 when the unique index rejects a concurrent first vote", async () => {
    mockComment({ _id: commentId, isRemoved: false, score: 0 }, 0);
    vi.spyOn(CommentVote, "findOne").mockResolvedValue(null);
    vi.spyOn(CommentVote, "create").mockRejectedValue({ code: 11000 });
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      { params: { id: commentId }, body: { value: 1 }, user: { _id: userId } },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(updateOneSpy).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].message).toBe(
      "You already voted on this comment, try again"
    );
  });

  it("rejects an invalid comment id", async () => {
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      { params: { id: "not-an-id" }, body: { value: 1 }, user: { _id: userId } },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next.mock.calls[0][0].message).toBe("Invalid comment id");
    expect(findByIdSpy).not.toHaveBeenCalled();
  });

  it("rejects a vote value other than 1, -1 or 0", async () => {
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      { params: { id: commentId }, body: { value: 2 }, user: { _id: userId } },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next.mock.calls[0][0].message).toBe("Vote value must be 1, -1 or 0");
    expect(findByIdSpy).not.toHaveBeenCalled();
  });

  it("returns 404 when the comment does not exist", async () => {
    findByIdSpy.mockResolvedValueOnce(null);
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      { params: { id: commentId }, body: { value: 1 }, user: { _id: userId } },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(404);
    expect(next.mock.calls[0][0].message).toBe("Comment not found");
    expect(updateOneSpy).not.toHaveBeenCalled();
  });

  it("rejects votes on a removed comment", async () => {
    findByIdSpy.mockResolvedValueOnce({
      _id: commentId,
      isRemoved: true,
      score: 3,
    });
    const res = makeRes();
    const next = vi.fn();

    await voteComment(
      { params: { id: commentId }, body: { value: 1 }, user: { _id: userId } },
      res,
      next
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next.mock.calls[0][0].message).toBe(
      "Cannot vote on a removed comment"
    );
    expect(updateOneSpy).not.toHaveBeenCalled();
  });
});

describe("getMyCommentVote", () => {
  const commentId = new mongoose.Types.ObjectId().toString();
  const userId = new mongoose.Types.ObjectId();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 0 for anonymous callers without querying votes", async () => {
    const findSpy = vi.spyOn(CommentVote, "findOne");
    const res = makeRes();
    const next = vi.fn();

    await getMyCommentVote({ params: { id: commentId } }, res, next);

    expect(findSpy).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ commentId, userVote: 0 });
  });

  it("returns the logged-in user's vote on the comment", async () => {
    vi.spyOn(CommentVote, "findOne").mockResolvedValue({ value: -1 });
    const res = makeRes();
    const next = vi.fn();

    await getMyCommentVote(
      { params: { id: commentId }, user: { _id: userId } },
      res,
      next
    );

    expect(res.json).toHaveBeenCalledWith({ commentId, userVote: -1 });
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 0 when the logged-in user has not voted", async () => {
    vi.spyOn(CommentVote, "findOne").mockResolvedValue(null);
    const res = makeRes();

    await getMyCommentVote(
      { params: { id: commentId }, user: { _id: userId } },
      res,
      vi.fn()
    );

    expect(res.json).toHaveBeenCalledWith({ commentId, userVote: 0 });
  });

  it("rejects an invalid comment id", async () => {
    const res = makeRes();
    const next = vi.fn();

    await getMyCommentVote({ params: { id: "bad" } }, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next.mock.calls[0][0].message).toBe("Invalid comment id");
  });
});
