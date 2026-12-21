/**
 * Comment controller.
 *
 * Prior subteam work (comment content limit, already in the codebase):
 *   - 10,000-character maximum on comment content, enforced at all layers:
 *     Mongoose validator (`maxlength`), controller validation
 *     (`validateCommentContent`), client `maxLength` prop,
 *     Swagger `maxLength` schema, database docs.
 *   - 400 error: "Comment cannot exceed 10000 characters".
 *
 * New in this session (comment voting enrichment):
 *   - `getComments()` now enriches each comment node with `score` and `myVote`
 *     by querying `CommentVote.find({userId, commentId: {$in: [...]}})`.
 *   - `CommentVote` model with unique `{userId, commentId}` index.
 *   - `POST /api/comments/:id/vote` and `GET /api/comments/:id/my-vote` endpoints.
 *
 * Both the content limit and the vote enrichment coexist in this file;
 * the limit is the prior subteam's decision, the vote logic was added here.
 */
const canModerate = require("../utils/canModerate");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const CommentVote = require("../models/CommentVote");
const Post = require("../models/Post");

const MAX_COMMENT_LENGTH = 10000;

// Returns the trimmed comment text, or an error message when invalid.
const validateCommentContent = (value) => {
  if (typeof value !== "string") {
    return { error: "Comment cannot be empty" };
  }
  const content = value.trim();
  if (!content) {
    return { error: "Comment cannot be empty" };
  }
  if (content.length > MAX_COMMENT_LENGTH) {
    return { error: "Comment cannot exceed 10000 characters" };
  }
  return { content };
};

// Turns a flat list of comments into a nested tree
const buildTree = (comments) => {
  const map = new Map();

  comments.forEach((c) => {
    map.set(String(c._id), {
      ...c,
      content: c.isRemoved ? "[removed]" : c.content,
      replies: [],
    });
  });

  const roots = [];

  map.forEach((node) => {
    const parent = node.parentCommentId && map.get(String(node.parentCommentId));
    if (parent) {
      parent.replies.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
};

const getComments = async (req, res) => {
  try {
    const { postId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "Invalid post id" });
    }

    const post = await Post.findById(postId).select("_id");
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const comments = await Comment.find({ postId })
      .sort({ createdAt: 1 })
      .populate("authorId", "username avatarUrl")
      .lean();

    const commentIds = comments.map((comment) => comment._id);
    const votes =
      req.user && commentIds.length
        ? await CommentVote.find({
            userId: req.user._id,
            commentId: { $in: commentIds },
          }).select("commentId value")
        : [];
    const voteByComment = new Map(
      votes.map((vote) => [String(vote.commentId), vote.value])
    );

    const commentsWithVotes = comments.map((comment) => ({
      ...comment,
      score: comment.score ?? 0,
      myVote: voteByComment.get(String(comment._id)) ?? 0,
    }));

    res.json(buildTree(commentsWithVotes));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


//add comment
const addComment = async (req, res) => {
  try {
    const { postId } = req.params;
    const { content, error } = validateCommentContent(req.body?.content);
    const parentCommentId = req.body?.parentCommentId || null;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "Invalid post id" });
    }
    if (error) {
      return res.status(400).json({ message: error });
    }

    const post = await Post.findById(postId).select("isRemoved");
    if (!post || post.isRemoved) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (parentCommentId) {
      if (!mongoose.Types.ObjectId.isValid(parentCommentId)) {
        return res.status(400).json({ message: "Invalid parent comment id" });
      }
      const parent = await Comment.findById(parentCommentId).select("postId isRemoved");
      if (!parent || String(parent.postId) !== postId) {
        return res.status(400).json({ message: "Parent comment not found on this post" });
      }
      if (parent.isRemoved) {
        return res.status(400).json({ message: "Cannot reply to a removed comment" });
      }
    }

    const comment = await Comment.create({
      postId,
      authorId: req.user._id,
      parentCommentId,
      content,
    });
    await comment.populate("authorId", "username avatarUrl");

    res.status(201).json(comment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const editComment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid comment id" });
    }

    const { content, error } = validateCommentContent(req.body?.content);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }
    if (String(comment.authorId) !== String(req.user._id)) {
      return res.status(403).json({ message: "You can only edit your own comments" });
    }
    if (comment.isRemoved) {
      return res.status(400).json({ message: "Cannot edit a removed comment" });
    }

    comment.content = content;
    await comment.save();
    await comment.populate("authorId", "username avatarUrl");

    res.json(comment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteComment = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid comment id" });
    }

    const comment = await Comment.findById(id);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const isAuthor = String(comment.authorId) === String(req.user._id);
    let allowed = isAuthor;

    if (!allowed) {
      const post = await Post.findById(comment.postId).select("communityId");
      allowed = !!post && (await canModerate(req.user._id, post.communityId));
    }

    if (!allowed) {
      return res.status(403).json({ message: "Not allowed to remove this comment" });
    }

    comment.isRemoved = true;
    await comment.save();

    res.json({ message: "Comment removed", id: comment._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getComments, addComment, editComment, deleteComment };