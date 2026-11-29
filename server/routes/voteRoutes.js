const express = require("express");
const router = express.Router();
const { votePost, getMyVote } = require("../controllers/voteController");
const { protect, optionalProtect } = require("../middleware/authMiddleware");

router.post("/:id/vote", protect, votePost);
router.get("/:id/my-vote", optionalProtect, getMyVote);

module.exports = router;
