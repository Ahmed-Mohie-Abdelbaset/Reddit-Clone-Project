require("dotenv").config();
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Community = require("../models/Community");
const Post = require("../models/Post");
const Comment = require("../models/Comment");

const findOrCreateUser = async (username) => {
  const existing = await User.findOne({ username });
  if (existing) return existing;
  return User.create({
    username,
    email: `${username}@test.com`,
    passwordHash: "not-a-real-hash",
  });
};

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const alice = await findOrCreateUser("alice");
  const bob = await findOrCreateUser("bob");
  const carol = await findOrCreateUser("carol");

  let community = await Community.findOne({ name: "testcommunity" });
  if (!community) {
    community = await Community.create({
      name: "testcommunity",
      description: "Seed community",
      moderatorId: alice._id,
    });
  }

  const post = await Post.create({
    title: "How should I structure a MERN project?",
    content: "I am starting a MERN project with a team of six and wondering how to split folders, models and routes.",
    authorId: bob._id,
    communityId: community._id,
  });

  const top = await Comment.create({
    postId: post._id,
    authorId: carol._id,
    content: "Split by feature, not by file type.",
  });
  const reply = await Comment.create({
    postId: post._id,
    authorId: bob._id,
    parentCommentId: top._id,
    content: "Thanks, that makes sense!",
  });
  await Comment.create({
    postId: post._id,
    authorId: alice._id,
    parentCommentId: reply._id,
    content: "Agreed, it scales better.",
  });
  await Comment.create({
    postId: post._id,
    authorId: bob._id,
    content: "Another top-level comment.",
  });

  console.log("POST ID:", String(post._id));
  console.log("TOP COMMENT ID:", String(top._id));
  for (const user of [alice, bob, carol]) {
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    console.log(`\n${user.username} token:\n${token}`);
  }

  await mongoose.disconnect();
};

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});