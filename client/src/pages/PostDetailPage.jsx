import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPost } from "../api/postApi";
import VoteButtons from "../components/post/VoteButtons";

function timeAgo(dateString) {
  const seconds = Math.floor((Date.now() - new Date(dateString)) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + " min. ago";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " hr. ago";
  const days = Math.floor(hours / 24);
  return days + " days ago";
}

export default function PostDetailPage() {
  const { id } = useParams();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPost = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getPost(id);
        setPost(data);
      } catch (err) {
        if (err.response?.status === 404) {
          setError("Post not found");
        } else {
          setError(err.userMessage);
        }
      }
      setLoading(false);
    };
    loadPost();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#DAE0E6] pt-10 text-center text-gray-500">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#DAE0E6] pt-10">
        <div className="max-w-3xl mx-auto bg-white rounded border border-gray-300 p-6 text-center">
          <p className="text-lg font-semibold text-gray-900">{error}</p>
          <Link to="/" className="text-sm text-[#0079D3] hover:underline">
            Go back home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#DAE0E6] py-6 px-3">
      <div className="max-w-3xl mx-auto">
        {/* post */}
        <div className="flex bg-white rounded border border-gray-300 overflow-hidden">
          <VoteButtons
            key={post._id}
            postId={post._id}
            initialScore={post.score}
            initialVote={post.myVote}
          />

          <div className="flex-1 p-3">
            <div className="text-xs text-gray-500 mb-2">
              {post.communityId && (
                <Link
                  to={`/r/${post.communityId.name}`}
                  className="font-bold text-gray-900 hover:underline"
                >
                  r/{post.communityId.name}
                </Link>
              )}
              <span> • Posted by </span>
              {post.authorId ? (
                <Link to={`/u/${post.authorId.username}`} className="hover:underline">
                  u/{post.authorId.username}
                </Link>
              ) : (
                <span>[deleted]</span>
              )}
              <span> • {timeAgo(post.createdAt)}</span>
              {post.editedAt && <span> (edited)</span>}
            </div>

            <h1 className="text-xl font-semibold text-gray-900 mb-3">{post.title}</h1>

            <p
              className={`text-sm whitespace-pre-wrap ${
                post.isRemoved ? "text-gray-400 italic" : "text-gray-800"
              }`}
            >
              {post.content}
            </p>
          </div>
        </div>

        {/* comments (Subteam 3 will add CommentForm and CommentNode here) */}
        <div className="bg-white rounded border border-gray-300 mt-3 p-4">
          <h2 className="text-sm font-semibold text-gray-900 mb-2">Comments</h2>
          <p className="text-sm text-gray-500">No comments yet.</p>
        </div>
      </div>
    </div>
  );
}