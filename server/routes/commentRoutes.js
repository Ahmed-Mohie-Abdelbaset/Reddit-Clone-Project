const express = require("express");
const router = express.Router();
const { protect, optionalProtect } = require("../middleware/authMiddleware");
const {
  getComments,
  addComment,
  editComment,
  deleteComment,
} = require("../controllers/commentController");
const {
  voteComment,
  getMyCommentVote,
} = require("../controllers/voteController");

router.get("/posts/:postId/comments", optionalProtect, getComments);
router.post("/posts/:postId/comments", protect, addComment);
router.put("/comments/:id", protect, editComment);
router.delete("/comments/:id", protect, deleteComment);
router.post("/comments/:id/vote", protect, voteComment);
router.get("/comments/:id/my-vote", optionalProtect, getMyCommentVote);

module.exports = router;