const mongoose = require("mongoose");

const commentVoteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User ID is required"],
    },
    commentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Comment",
      required: [true, "Comment ID is required"],
    },
    value: {
      type: Number,
      enum: [1, -1],
      required: [true, "Vote value is required"],
    },
  },
  { timestamps: true }
);

// A user can only have one vote on each comment
commentVoteSchema.index({ userId: 1, commentId: 1 }, { unique: true });

module.exports = mongoose.model("CommentVote", commentVoteSchema);
