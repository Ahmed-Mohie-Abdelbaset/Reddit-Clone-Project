import { useState } from "react";
import { Link } from "react-router-dom";
import { addComment, deleteComment, editComment } from "../../api/commentAiApi";
import CommentForm from "./CommentForm";
import CommentVoteButtons from "./CommentVoteButtons";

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

// Same speech-bubble icon used for the comment count on post cards.
function CommentIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 5.5A2.5 2.5 0 015.5 3h9A2.5 2.5 0 0117 5.5v6A2.5 2.5 0 0114.5 14H8l-4 3v-3.5A2.5 2.5 0 013 11.5v-6z"
      />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12.9 4.6l2.5 2.5M4 16l.8-3.2L13.7 3.9a1.4 1.4 0 012 2l-8.9 8.9L4 16z"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className="h-3.5 w-3.5"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 5.5h12M8 5.5V4a1 1 0 011-1h2a1 1 0 011 1v1.5M5.5 5.5l.7 9.5a1 1 0 001 .9h5.6a1 1 0 001-.9l.7-9.5M8.5 8.5v4.5M11.5 8.5v4.5"
      />
    </svg>
  );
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

  const actionClass =
    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-bold text-gray-500 hover:bg-gray-100 hover:text-gray-700 cursor-pointer";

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
        <span> · {timeAgo(comment.createdAt)}</span>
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
          className={`text-sm mt-1 whitespace-pre-wrap break-words ${
            removed ? "text-gray-400 italic" : "text-gray-800"
          }`}
        >
          {comment.content}
        </p>
      )}

      {!removed && (
        <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5">
          <CommentVoteButtons
            commentId={comment._id}
            initialScore={comment.score ?? 0}
            initialVote={comment.myVote ?? 0}
          />

          {!editing && user && (
            <div className="ml-1 flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setReplying(!replying)}
                className={actionClass}
              >
                <CommentIcon />
                <span>Reply</span>
              </button>

              {isAuthor && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className={actionClass}
                >
                  <EditIcon />
                  <span>Edit</span>
                </button>
              )}

              {(isAuthor || isModerator) && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className={`${actionClass} hover:text-red-600`}
                >
                  <span>Delete</span>
                  <TrashIcon />
                </button>
              )}
            </div>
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
