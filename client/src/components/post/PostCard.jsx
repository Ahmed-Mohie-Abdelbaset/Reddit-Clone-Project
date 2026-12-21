import { Link } from "react-router-dom";
import VoteButtons from "./VoteButtons";

const formatRelativeTime = (isoDate) => {
  if (!isoDate) return "";
  const seconds = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
};

const getContentPreview = (content, maxLength = 240) => {
  if (!content) return "";
  if (content.length <= maxLength) return content;
  return `${content.slice(0, maxLength).trimEnd()}...`;
};

export default function PostCard({ post, hideCommunity = false }) {
  if (!post) return null;

  const communityName = post.communityId?.name || null;
  const authorUsername = post.authorId?.username || "[deleted]";
  const preview = getContentPreview(post.content);
  const commentCount = post.commentCount ?? 0;
  const commentLabel = commentCount === 1 ? "1 Comment" : `${commentCount} Comments`;

  return (
    <article className="bg-white rounded-xl border border-gray-200 hover:border-gray-300 shadow-2xs transition-colors flex overflow-hidden">
      {/* Left Vote Column (Member B's VoteButtons) */}
      <div className="shrink-0 border-r border-gray-100 bg-[#F8F9FA]">
        <VoteButtons
          postId={post._id}
          initialScore={post.score ?? 0}
          initialVote={post.myVote ?? 0}
        />
      </div>

      {/* Main Post Content */}
      <div className="flex-1 min-w-0 p-3.5 sm:p-4">
        {/* Metadata Header */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-gray-500">
          {!hideCommunity && communityName && (
            <>
              <Link
                to={`/r/${communityName}`}
                className="font-bold text-gray-900 hover:text-[#FF4500] hover:underline"
              >
                r/{communityName}
              </Link>
              <span>•</span>
            </>
          )}

          <span>Posted by</span>
          {post.authorId?.username ? (
            <Link
              to={`/u/${authorUsername}`}
              className="font-medium text-gray-700 hover:underline"
            >
              u/{authorUsername}
            </Link>
          ) : (
            <span className="font-medium text-gray-500">{authorUsername}</span>
          )}

          <span>•</span>
          <time dateTime={post.createdAt} title={new Date(post.createdAt).toLocaleString()}>
            {formatRelativeTime(post.createdAt)}
          </time>

          {post.editedAt && (
            <span
              className="italic text-gray-400"
              title={`Edited ${new Date(post.editedAt).toLocaleString()}`}
            >
              (edited)
            </span>
          )}
        </div>

        {/* Title Link */}
        <Link to={`/posts/${post._id}`} className="block mt-1.5 group">
          <h2 className="text-base sm:text-lg font-bold text-gray-900 group-hover:text-[#FF4500] transition-colors leading-snug break-words">
            {post.title}
          </h2>
        </Link>

        {/* Content Preview */}
        {preview && (
          <Link to={`/posts/${post._id}`} className="block mt-2">
            <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line break-words">
              {preview}
            </p>
          </Link>
        )}

        {/* Footer Action Bar */}
        <div className="mt-3 flex items-center gap-3 text-xs font-semibold text-gray-500">
          <Link
            to={`/posts/${post._id}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-gray-100 text-gray-600 transition-colors"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="w-4 h-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 5.5A2.5 2.5 0 015.5 3h9A2.5 2.5 0 0117 5.5v6A2.5 2.5 0 0114.5 14H8l-4 3v-3.5A2.5 2.5 0 013 11.5v-6z"
              />
            </svg>
            <span>{commentLabel}</span>
          </Link>

          {post.aiSummary?.text && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-[#FF4500]">
              AI Summary Ready
            </span>
          )}
        </div>
      </div>
    </article>
  );
}