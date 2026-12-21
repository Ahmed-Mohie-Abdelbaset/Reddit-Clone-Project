import { useState } from "react";
import { Link } from "react-router-dom";
import { addComment, deleteComment, editComment } from "../../api/commentAiApi";
import CommentForm from "./CommentForm";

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

export default function CommentNode({ comment, postId, user, isModerator, onChanged }) {
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);

  const removed = comment.isRemoved;
  const isAuthor = user && comment.authorId && user._id === comment.authorId._id;

  const handleReply = async (content) => {
    await addComment(postId, { content, parentCommentId: comment._id });
    setReplying(false);
    await onChanged();
  };

  const handleEdit = async (content) => {
    await editComment(comment._id, content);
    setEditing(false);
    await onChanged();
  };

  const handleDelete = async () => {
    if (!window.confirm("Remove this comment?")) return;
    try {
      await deleteComment(comment._id);
      await onChanged();
    } catch (err) {
      alert(err.userMessage || "Could not remove comment");
    }
  };

  const buttonClass =
    "px-2 py-1 rounded text-xs font-bold text-gray-500 hover:bg-gray-100 cursor-pointer";

  return (
    <div className="mt-3">
      <div className="text-xs text-gray-500">
        {removed || !comment.authorId ? (
          <span>[deleted]</span>
        ) : (
          <Link
            to={`/u/${comment.authorId.username}`}
            className="font-semibold text-gray-900 hover:underline"
          >
            u/{comment.authorId.username}
          </Link>
        )}
        <span> • {timeAgo(comment.createdAt)}</span>
      </div>

      {editing ? (
        <div className="mt-1">
          <CommentForm
            initialValue={comment.content}
            submitLabel="Save"
            onSubmit={handleEdit}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <p
          className={`text-sm mt-1 whitespace-pre-wrap ${
            removed ? "text-gray-400 italic" : "text-gray-800"
          }`}
        >
          {comment.content}
        </p>
      )}

      {!removed && !editing && user && (
        <div className="flex gap-1 mt-1">
          <button onClick={() => setReplying(!replying)} className={buttonClass}>
            Reply
          </button>
          {isAuthor && (
            <button onClick={() => setEditing(true)} className={buttonClass}>
              Edit
            </button>
          )}
          {(isAuthor || isModerator) && (
            <button
              onClick={handleDelete}
              className={`${buttonClass} hover:text-red-600`}
            >
              Delete
            </button>
          )}
        </div>
      )}

      {replying && (
        <div className="mt-2">
          <CommentForm
            placeholder="Write a reply..."
            submitLabel="Reply"
            onSubmit={handleReply}
            onCancel={() => setReplying(false)}
          />
        </div>
      )}

      {comment.replies && comment.replies.length > 0 && (
        <div className="ml-4 pl-3 border-l-2 border-gray-200">
          {comment.replies.map((reply) => (
            <CommentNode
              key={reply._id}
              comment={reply}
              postId={postId}
              user={user}
              isModerator={isModerator}
              onChanged={onChanged}
            />
          ))}
        </div>
      )}
    </div>
  );
}