const express = require("express");
const router = express.Router();
const {
  searchPosts,
  searchCommunities,
  searchComments,
  searchUsers,
} = require("../controllers/searchController");

router.get("/posts", searchPosts);
router.get("/communities", searchCommunities);
router.get("/comments", searchComments);
router.get("/users", searchUsers);

module.exports = router;
