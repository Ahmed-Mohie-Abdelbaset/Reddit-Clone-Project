import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { deletePost, getPost, updatePost } from "../api/postApi";
import { useAuth } from "../context/AuthContext";
import VoteButtons from "../components/post/VoteButtons";
import { addComment, getComments } from "../api/commentAiApi";
import CommentNode from "../components/comment/CommentNode";
import CommentForm from "../components/comment/CommentForm";
import { getCommunityByName } from "../api/communityApi";
// Fares has modified this code
import AISummaryBox from "../components/post/AISummaryBox";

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
  const { user } = useAuth();
  const navigate = useNavigate();

  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentsError, setCommentsError] = useState("");
  const [moderatorId, setModeratorId] = useState(null);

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

  useEffect(() => {
  const loadComments = async () => {
    try {
      const data = await getComments(id);
      setComments(data);
    } catch (err) {
      setCommentsError(err.userMessage || "Could not load comments");
    }
  };
  loadComments();
}, [id]);

const communityName = post?.communityId?.name;

useEffect(() => {
  if (!communityName) return;
  let cancelled = false;

  const loadModerator = async () => {
    try {
      const data = await getCommunityByName(communityName);
      const community = data.community || data;
      const mod = community.moderatorId?._id || community.moderatorId;
      if (!cancelled) setModeratorId(mod ? String(mod) : null);
    } catch {
      if (!cancelled) setModeratorId(null);
    }
  };

  loadModerator();
  return () => {
    cancelled = true;
  };
}, [communityName]);

const reloadComments = async () => {
  const data = await getComments(id);
  setComments(data);
};

const handleAddComment = async (content) => {
  await addComment(id, { content });
  await reloadComments();
};

  const startEdit = () => {
    setEditTitle(post.title);
    setEditContent(post.content);
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (editTitle.trim() === "") {
      alert("Title cannot be empty");
      return;
    }
    setSaving(true);
    try {
      const updated = await updatePost(post._id, {
        title: editTitle,
        content: editContent,
      });
      setPost(updated);
      setIsEditing(false);
    } catch (err) {
      alert(err.userMessage);
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    try {
      await deletePost(post._id);
      navigate("/");
    } catch (err) {
      alert(err.userMessage);
    }
  };

  const handleModeratorRemove = async () => {
    if (!window.confirm("Remove this post as community moderator?")) return;
    try {
      await deletePost(post._id);
      setPost((prev) => ({
        ...prev,
        title: "[removed]",
        content: "[removed]",
        isRemoved: true,
      }));
    } catch (err) {
      alert(err.userMessage || "Could not remove post.");
    }
  };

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

    const isAuthor = user && post.authorId && user._id === post.authorId._id;
    const isModerator = Boolean(user && moderatorId && moderatorId === String(user._id));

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
            {isEditing ? (
              <div>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 mb-2 text-lg font-semibold focus:outline-none focus:border-[#0079D3]"
                />
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  rows={6}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-[#0079D3]"
                />
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-1.5 rounded-full text-sm font-semibold text-[#0079D3] hover:bg-gray-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={saving}
                    className="px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-[#0079D3] hover:bg-[#0064b0] disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h1 className="text-xl font-semibold text-gray-900 mb-3">{post.title}</h1>

                <p
                  className={`text-sm whitespace-pre-wrap ${
                    post.isRemoved ? "text-gray-400 italic" : "text-gray-800"
                  }`}
                >
                  {post.content}
                </p>
                {/* Fares has modified this code */}
                {!post.isRemoved && (
                  <AISummaryBox
                    postId={post._id}
                    initialSummary={post.aiSummary}
                    initialGeneratedAt={post.aiSummary?.generatedAt}
                  />
                )}
              </>
            )}

            {(isAuthor || isModerator) && !post.isRemoved && !isEditing && (
              <div className="flex gap-1 mt-3">
                {isAuthor && (
                  <>
                    <button
                      onClick={startEdit}
                      className="px-2 py-1 rounded text-xs font-bold text-gray-500 hover:bg-gray-100 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      onClick={handleDelete}
                      className="px-2 py-1 rounded text-xs font-bold text-gray-500 hover:bg-gray-100 hover:text-red-600 cursor-pointer"
                    >
                      Delete
                    </button>
                  </>
                )}

                {isModerator && !isAuthor && (
                  <button
                    onClick={handleModeratorRemove}
                    className="px-2 py-1 rounded text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    Remove (Mod)
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* commentsssssssss */}
        <div className="bg-white rounded border border-gray-300 mt-3 p-4">
          <h2 className="text-sm font-semibold text-gray-900 mb-2">Comments</h2>
          {user && !post.isRemoved ? (
  <div className="mb-4">
    <CommentForm onSubmit={handleAddComment} />
  </div>
) : (
  !post.isRemoved && (
    <p className="text-sm text-gray-500 mb-4">
      <Link to="/login" className="text-[#0079D3] hover:underline">Log in</Link> to comment.
    </p>
  )
)}
          {commentsError && <p className="text-sm text-red-700">{commentsError}</p>}
          {!commentsError && comments.length === 0 && (
            <p className="text-sm text-gray-500">No comments yet.</p>
          )}
        {comments.map((c) => (
  <CommentNode
    key={c._id}
    comment={c}
    postId={id}
    user={user}
    isModerator={isModerator}
    onChanged={reloadComments}
  />
))}
        </div>
      </div>
    </div>
  );
}