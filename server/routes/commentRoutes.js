const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  getComments,
  addComment,
  editComment,
  deleteComment,
} = require("../controllers/commentController");

router.get("/posts/:postId/comments", getComments);
router.post("/posts/:postId/comments", protect, addComment);
router.put("/comments/:id", protect, editComment);
router.delete("/comments/:id", protect, deleteComment);

module.exports = router;