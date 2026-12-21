/**
 * Vote controller.
 *
 * Prior subteam work (post voting, already in the codebase):
 *   - POST /api/posts/:id/vote  — upvote (1), downvote (-1), remove (0).
 *   - Concurrency-safe: 409 on duplicate key or concurrent mismatch.
 *   - GET /api/posts/:id/my-vote  — returns userVote (1/-1/0) or 0 for anonymous.
 *
 * New in this session (comment voting):
 *   - POST /api/comments/:id/vote  — upvote/downvote/remove on comments.
 *   - GET /api/comments/:id/my-vote  — returns userVote or 0 if anonymous.
 *   - CommentVote model with unique { userId, commentId } index.
 *   - Comment score (not post score) is incremented/decremented by diff.
 *
 * Both post and comment votes share the same concurrency pattern
 * (conditional findOneAndUpdate/delete filtered by previous value).
 */
const mongoose = require("mongoose");
const Vote = require("../models/Vote");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const CommentVote = require("../models/CommentVote");

// @desc    Upvote (1), downvote (-1) or remove vote (0) on a post
// @route   POST /api/posts/:id/vote
// @access  Private
const votePost = async (req, res, next) => {
  try {
    const postId = req.params.id;
    const { value } = req.body;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      res.status(400);
      throw new Error("Invalid post id");
    }

    if (value !== 1 && value !== -1 && value !== 0) {
      res.status(400);
      throw new Error("Vote value must be 1, -1 or 0");
    }

    const post = await Post.findById(postId);

    if (!post) {
      res.status(404);
      throw new Error("Post not found");
    }

    const oldVote = await Vote.findOne({ userId, postId });
    const oldValue = oldVote ? oldVote.value : 0;
    const diff = value - oldValue;

    if (diff !== 0) {
      if (!oldVote) {
        // the unique index stops a second vote from the same user
        await Vote.create({ userId, postId, value });
      } else {
        // only change the vote if nobody changed it after we read it
        let changed;

        if (value === 0) {
          changed = await Vote.findOneAndDelete({ _id: oldVote._id, value: oldValue });
        } else {
          changed = await Vote.findOneAndUpdate(
            { _id: oldVote._id, value: oldValue },
            { value }
          );
        }

        if (!changed) {
          res.status(409);
          throw new Error("Your vote was changed by another request, try again");
        }
      }

      await Post.updateOne({ _id: postId }, { $inc: { score: diff } });
    }

    const updatedPost = await Post.findById(postId);

    res.json({ postId, score: updatedPost.score, userVote: value });
  } catch (error) {
    // 11000 = duplicate key, the user already has a vote on this post
    if (error.code === 11000) {
      res.status(409);
      error.message = "You already voted on this post, try again";
    }
    next(error);
  }
};

// @desc    Get the logged-in user's vote on a post (1, -1 or 0)
// @route   GET /api/posts/:id/my-vote
// @access  Public (returns 0 if not logged in)
const getMyVote = async (req, res, next) => {
  try {
    const postId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      res.status(400);
      throw new Error("Invalid post id");
    }

    if (!req.user) {
      return res.json({ postId, userVote: 0 });
    }

    const vote = await Vote.findOne({ userId: req.user._id, postId });

    res.json({ postId, userVote: vote ? vote.value : 0 });
  } catch (error) {
    next(error);
  }
};

// @desc    Upvote (1), downvote (-1) or remove vote (0) on a comment
// @route   POST /api/comments/:id/vote
// @access  Private
const voteComment = async (req, res, next) => {
  try {
    const commentId = req.params.id;
    const { value } = req.body || {};
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      res.status(400);
      throw new Error("Invalid comment id");
    }

    if (value !== 1 && value !== -1 && value !== 0) {
      res.status(400);
      throw new Error("Vote value must be 1, -1 or 0");
    }

    const comment = await Comment.findById(commentId);

    if (!comment) {
      res.status(404);
      throw new Error("Comment not found");
    }

    if (comment.isRemoved) {
      res.status(400);
      throw new Error("Cannot vote on a removed comment");
    }

    const oldVote = await CommentVote.findOne({ userId, commentId });
    const oldValue = oldVote ? oldVote.value : 0;
    const diff = value - oldValue;

    if (diff !== 0) {
      if (!oldVote) {
        // the unique index stops a second vote from the same user
        await CommentVote.create({ userId, commentId, value });
      } else {
        // only change the vote if nobody changed it after we read it
        let changed;

        if (value === 0) {
          changed = await CommentVote.findOneAndDelete({
            _id: oldVote._id,
            value: oldValue,
          });
        } else {
          changed = await CommentVote.findOneAndUpdate(
            { _id: oldVote._id, value: oldValue },
            { value }
          );
        }

        if (!changed) {
          res.status(409);
          throw new Error("Your vote was changed by another request, try again");
        }
      }

      await Comment.updateOne({ _id: commentId }, { $inc: { score: diff } });
    }

    const updatedComment = await Comment.findById(commentId);

    res.json({
      commentId,
      score: updatedComment?.score ?? 0,
      userVote: value,
    });
  } catch (error) {
    // 11000 = duplicate key, the user already has a vote on this comment
    if (error.code === 11000) {
      res.status(409);
      error.message = "You already voted on this comment, try again";
    }
    next(error);
  }
};

// @desc    Get the logged-in user's vote on a comment (1, -1 or 0)
// @route   GET /api/comments/:id/my-vote
// @access  Public (returns 0 if not logged in)
const getMyCommentVote = async (req, res, next) => {
  try {
    const commentId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      res.status(400);
      throw new Error("Invalid comment id");
    }

    if (!req.user) {
      return res.json({ commentId, userVote: 0 });
    }

    const vote = await CommentVote.findOne({ userId: req.user._id, commentId });

    res.json({ commentId, userVote: vote ? vote.value : 0 });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  votePost,
  getMyVote,
  voteComment,
  getMyCommentVote,
};
