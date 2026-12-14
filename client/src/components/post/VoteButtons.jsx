import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { votePost } from "../../api/voteApi";
import { useLocation, useNavigate } from "react-router-dom";

export default function VoteButtons({ postId, initialScore, initialVote }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [score, setScore] = useState(initialScore);
  const [vote, setVote] = useState(initialVote || 0);
  const [loading, setLoading] = useState(false);

  const handleVote = async (value) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (loading) return;
    // clicking the same arrow again removes the vote
    const newValue = vote === value ? 0 : value;

    setLoading(true);
    try {
      const data = await votePost(postId, newValue);
      setScore(data.score);
      setVote(data.userVote);
    } catch (err) {
      alert(err.userMessage);
    }
    setLoading(false);
  };

  let scoreColor = "text-gray-900";
  if (vote === 1) scoreColor = "text-[#FF4500]";
  if (vote === -1) scoreColor = "text-[#7193FF]";

  return (
    <div className="flex flex-col items-center w-10 py-2 bg-[#F8F9FA]">
      <button
        onClick={() => handleVote(1)}
        className={`p-1 rounded hover:bg-gray-200 cursor-pointer ${
          vote === 1 ? "text-[#FF4500]" : "text-gray-400 hover:text-[#FF4500]"
        }`}
      >
        <svg viewBox="0 0 20 20" className="w-5 h-5 fill-current">
          <path d="M10 3 L17 11 H13 V17 H7 V11 H3 Z" />
        </svg>
      </button>

      <span className={`text-xs font-bold my-1 ${scoreColor}`}>{score}</span>

      <button
        onClick={() => handleVote(-1)}
        className={`p-1 rounded hover:bg-gray-200 cursor-pointer ${
          vote === -1 ? "text-[#7193FF]" : "text-gray-400 hover:text-[#7193FF]"
        }`}
      >
        <svg viewBox="0 0 20 20" className="w-5 h-5 fill-current rotate-180">
          <path d="M10 3 L17 11 H13 V17 H7 V11 H3 Z" />
        </svg>
      </button>
    </div>
  );
}