import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { voteComment } from "../../api/voteApi";

export default function CommentVoteButtons({
  commentId,
  initialScore = 0,
  initialVote = 0,
}) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [score, setScore] = useState(initialScore ?? 0);
  const [vote, setVote] = useState(initialVote || 0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setScore(initialScore ?? 0);
    setVote(initialVote || 0);
  }, [commentId, initialScore, initialVote]);

  const handleVote = async (value) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (loading) return;

    // Clicking the already active arrow removes the vote.
    const nextValue = vote === value ? 0 : value;

    setLoading(true);
    try {
      const data = await voteComment(commentId, nextValue);
      setScore(data.score);
      setVote(data.userVote);
    } catch (err) {
      alert(err.userMessage || "Could not update vote");
    } finally {
      setLoading(false);
    }
  };

  let scoreColor = "text-gray-700";
  if (vote === 1) scoreColor = "text-[#FF4500]";
  if (vote === -1) scoreColor = "text-[#7193FF]";

  const arrowClass =
    "rounded p-1 transition-colors hover:bg-gray-100 disabled:opacity-50 cursor-pointer";

  return (
    <div
      className="inline-flex items-center gap-0.5"
      role="group"
      aria-label="Comment votes"
    >
      <button
        type="button"
        onClick={() => handleVote(1)}
        disabled={loading}
        aria-label="Upvote comment"
        aria-pressed={vote === 1}
        title="Upvote"
        className={`${arrowClass} ${
          vote === 1 ? "text-[#FF4500]" : "text-gray-400 hover:text-[#FF4500]"
        }`}
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M10 3 L17 11 H13 V17 H7 V11 H3 Z" />
        </svg>
      </button>

      <span
        className={`min-w-4 text-center text-xs font-bold tabular-nums ${scoreColor}`}
      >
        {score}
      </span>

      <button
        type="button"
        onClick={() => handleVote(-1)}
        disabled={loading}
        aria-label="Downvote comment"
        aria-pressed={vote === -1}
        title="Downvote"
        className={`${arrowClass} ${
          vote === -1 ? "text-[#7193FF]" : "text-gray-400 hover:text-[#7193FF]"
        }`}
      >
        <svg
          viewBox="0 0 20 20"
          className="h-4 w-4 rotate-180 fill-current"
          aria-hidden="true"
        >
          <path d="M10 3 L17 11 H13 V17 H7 V11 H3 Z" />
        </svg>
      </button>
    </div>
  );
}
