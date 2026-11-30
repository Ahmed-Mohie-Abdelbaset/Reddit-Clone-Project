// Sets every post's score to the real sum of its votes.
// Run: node scripts/recalcScores.js
require("dotenv").config();
const mongoose = require("mongoose");
const Post = require("../models/Post");
const Vote = require("../models/Vote");

const recalcScores = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const totals = await Vote.aggregate([
      { $group: { _id: "$postId", total: { $sum: "$value" } } },
    ]);

    const scores = {};
    totals.forEach((item) => {
      scores[item._id.toString()] = item.total;
    });

    const posts = await Post.find();
    let fixed = 0;

    for (const post of posts) {
      const realScore = scores[post._id.toString()] || 0;

      if (post.score !== realScore) {
        post.score = realScore;
        await post.save();
        fixed++;
      }
    }

    console.log(`Checked ${posts.length} posts, fixed ${fixed}`);
  } catch (error) {
    console.error("Recalc error:", error.message);
  } finally {
    await mongoose.connection.close();
  }
};

recalcScores();
