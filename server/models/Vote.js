const mongoose = require("mongoose");

const voteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User ID is required"],
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
      required: [true, "Post ID is required"],
    },
    value: {
      type: Number,
      enum: [1, -1],
      required: [true, "Vote value is required"],
    },
  },
  { timestamps: true }
);

// A user can only have one vote on each post
voteSchema.index({ userId: 1, postId: 1 }, { unique: true });

module.exports = mongoose.model("Vote", voteSchema);
