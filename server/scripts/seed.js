// Fills your own database with test users, communities, posts and votes.
// Run: node scripts/seed.js
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Community = require("../models/Community");
const Post = require("../models/Post");
const Vote = require("../models/Vote");

const titles = [
  "What are you working on this week?",
  "Just finished my first project",
  "Any tips for beginners?",
  "This is my favorite so far",
  "Unpopular opinion",
  "Need help with something",
  "Look what I found",
  "Weekly discussion thread",
  "Is it just me?",
  "Best thing I tried this year",
];

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const dbName = mongoose.connection.name;
    console.log(`Database: ${dbName}`);

    // Never wipe the shared team database
    if (dbName === "reddit_clone") {
      console.log("Stopped: this is the team database, use your own database in .env");
      return;
    }

    await Vote.deleteMany({});
    await Post.deleteMany({});
    await Community.deleteMany({});
    await User.deleteMany({});

    // Same hashing as authController
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash("password123", salt);

    const userData = [];
    for (let i = 1; i <= 10; i++) {
      userData.push({
        username: `user${i}`,
        email: `user${i}@test.com`,
        passwordHash,
      });
    }
    const users = await User.insertMany(userData);

    const communities = await Community.insertMany([
      { name: "webdev", description: "Web development talk", moderatorId: users[0]._id },
      { name: "gaming", description: "Games and gaming news", moderatorId: users[1]._id },
      { name: "movies", description: "Movies and TV shows", moderatorId: users[2]._id },
    ]);

    // Everyone joins every community
    for (const user of users) {
      user.joinedCommunities = communities.map((community) => community._id);
      await user.save();
    }
    await Community.updateMany({}, { memberCount: users.length });

    const postData = [];
    for (let i = 0; i < 50; i++) {
      postData.push({
        title: titles[i % titles.length],
        content: `This is test post number ${i + 1}`,
        authorId: users[i % users.length]._id,
        communityId: communities[i % communities.length]._id,
        score: 0,
      });
    }
    const posts = await Post.insertMany(postData);

    // Each user votes on about half of the posts
    const voteData = [];
    for (const user of users) {
      for (const post of posts) {
        if (Math.random() < 0.5) {
          voteData.push({
            userId: user._id,
            postId: post._id,
            value: Math.random() < 0.7 ? 1 : -1,
          });
        }
      }
    }
    await Vote.insertMany(voteData);

    for (const post of posts) {
      let score = 0;
      for (const vote of voteData) {
        if (vote.postId.equals(post._id)) {
          score += vote.value;
        }
      }
      await Post.updateOne({ _id: post._id }, { score });
    }

    console.log(`Created ${users.length} users (password: password123)`);
    console.log(`Created ${communities.length} communities`);
    console.log(`Created ${posts.length} posts`);
    console.log(`Created ${voteData.length} votes`);
  } catch (error) {
    console.error("Seed error:", error.message);
  } finally {
    await mongoose.connection.close();
  }
};

seed();
