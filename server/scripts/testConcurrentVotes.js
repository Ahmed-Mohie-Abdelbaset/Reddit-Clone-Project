// Sends 50 upvotes at the same time to check the score stays correct.
// Start the server first (npm run dev), then run: node scripts/testConcurrentVotes.js
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const Post = require("../models/Post");
const Vote = require("../models/Vote");
const Community = require("../models/Community");
const generateToken = require("../utils/generateToken");

const PORT = process.env.PORT || 5000;
const NUMBER_OF_USERS = 50;

const testConcurrentVotes = async () => {
  let users = [];
  let post;
  let community;

  try {
    await mongoose.connect(process.env.MONGO_URI);

    for (let i = 0; i < NUMBER_OF_USERS; i++) {
      users.push({
        username: `votetest_${i}`,
        email: `votetest_${i}@test.com`,
        passwordHash: "test",
      });
    }
    users = await User.insertMany(users);

    community = await Community.create({
  name: "votetestcommunity",
  moderatorId: users[0]._id,
});
    post = await Post.create({
      title: "Concurrent vote test",
      content: "test post",
      authorId: users[0]._id,
      communityId: community._id, 
    });

    const requests = users.map((user) =>
      fetch(`http://localhost:${PORT}/api/posts/${post._id}/vote`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${generateToken(user._id)}`,
        },
        body: JSON.stringify({ value: 1 }),
      })
    );

    await Promise.all(requests);

    const updatedPost = await Post.findById(post._id);
    console.log(`score: ${updatedPost.score} (expected ${NUMBER_OF_USERS})`);
    console.log(updatedPost.score === NUMBER_OF_USERS ? "PASS" : "FAIL");
  } catch (error) {
    console.error("Test error:", error.message);
  } finally {
    if (post) {
      await Vote.deleteMany({ postId: post._id });
      await Post.deleteOne({ _id: post._id });
    }
    await User.deleteMany({ _id: { $in: users.map((user) => user._id) } });
    await Community.deleteOne({ _id: community._id });
    await mongoose.connection.close();
  }
};

testConcurrentVotes();
