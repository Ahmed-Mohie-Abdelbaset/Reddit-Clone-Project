import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { createPost } from "../api/postApi";
import { useAuth } from "../context/AuthContext";
import { getFriendlyErrorMessage } from "../utils/errorMessage";

const MAX_TITLE_LENGTH = 300;
const MAX_CONTENT_LENGTH = 10000;

export default function CreatePostPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Optional preselected community from query string (e.g., /submit?community=webdev)
  const preselectedName = searchParams.get("community")?.trim().toLowerCase() || "";

  // Normalize user.joinedCommunities (handles both populated objects { _id, name } and raw ID strings)
  const joinedCommunities = useMemo(() => {
    const raw = user?.joinedCommunities || [];
    return raw
      .map((item) => {
        if (typeof item === "object" && item !== null && item._id) {
          return {
            _id: String(item._id),
            name: item.name || String(item._id),
          };
        }
        return {
          _id: String(item),
          name: String(item),
        };
      })
      .filter((c) => Boolean(c._id));
  }, [user]);

  const [communityId, setCommunityId] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Refresh user once on mount so recently joined communities are up to date
  useEffect(() => {
    refreshUser().catch(() => {
      // AuthContext handles 401 cleanup if session expired
    });
  }, [refreshUser]);

  // Select matching preselected community or default to the first joined community
  useEffect(() => {
    if (joinedCommunities.length === 0) {
      setCommunityId("");
      return;
    }

    const stillValid = joinedCommunities.some((c) => c._id === communityId);
    if (stillValid) return;

    if (preselectedName) {
      const match = joinedCommunities.find(
        (c) => c.name.toLowerCase() === preselectedName
      );
      if (match) {
        setCommunityId(match._id);
        return;
      }
    }

    setCommunityId(joinedCommunities[0]._id);
  }, [joinedCommunities, communityId, preselectedName]);

  const trimmedTitle = title.trim();
  const isTitleValid =
    trimmedTitle.length >= 1 && trimmedTitle.length <= MAX_TITLE_LENGTH;
  const isContentValid = content.length <= MAX_CONTENT_LENGTH;
  const canSubmit =
    Boolean(communityId) && isTitleValid && isContentValid && !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!communityId) {
      setError("Please select a community you have joined.");
      return;
    }
    if (trimmedTitle.length === 0) {
      setError("Post title is required.");
      return;
    }
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setError(`Title cannot exceed ${MAX_TITLE_LENGTH} characters.`);
      return;
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      setError(`Content cannot exceed ${MAX_CONTENT_LENGTH} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPost({
        title: trimmedTitle,
        content,
        communityId,
      });
      navigate(`/posts/${created._id}`, { replace: true });
    } catch (err) {
      setError(
        getFriendlyErrorMessage(err, "Failed to create post. Please try again.")
      );
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-4 py-6">
      {/* Page Header */}
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-lg sm:text-xl font-bold text-gray-900">
          Create a Post
        </h1>
        <Link
          to="/"
          className="text-xs sm:text-sm font-semibold text-gray-600 hover:text-gray-900"
        >
          Cancel
        </Link>
      </div>

      {/* Empty Joined-Communities State */}
      {joinedCommunities.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-8 text-center">
          <h2 className="text-base sm:text-lg font-bold text-gray-900">
            Join a community before posting
          </h2>
          <p className="mt-1.5 text-sm text-gray-600 max-w-md mx-auto">
            You can only create posts in communities you belong to. Browse the
            home feed or create a new community to get started.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/"
              className="px-4 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold inline-flex items-center"
            >
              Browse Home Feed
            </Link>
            <Link
              to="/communities/create"
              className="px-4 h-9 rounded-full bg-[#EAEDEF] hover:bg-[#DCE1E5] text-gray-800 text-xs font-bold inline-flex items-center"
            >
              Create a Community
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white rounded-xl border border-gray-200 shadow-2xs p-4 sm:p-6 space-y-5"
        >
          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* Community Selector */}
          <div>
            <label
              htmlFor="community-select"
              className="block text-xs font-bold uppercase tracking-wide text-gray-600 mb-1.5"
            >
              Choose a community
            </label>
            <select
              id="community-select"
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
              disabled={submitting}
              className="w-full sm:w-80 h-10 px-3 rounded-lg border border-gray-300 bg-white text-sm font-medium text-gray-900 focus:outline-none focus:border-[#FF4500]"
            >
              {joinedCommunities.map((comm) => (
                <option key={comm._id} value={comm._id}>
                  r/{comm.name}
                </option>
              ))}
            </select>
          </div>

          {/* Title Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="post-title"
                className="text-xs font-bold uppercase tracking-wide text-gray-600"
              >
                Title <span className="text-[#FF4500]">*</span>
              </label>
              <span
                className={`text-xs font-medium ${
                  trimmedTitle.length > MAX_TITLE_LENGTH
                    ? "text-red-600 font-bold"
                    : "text-gray-400"
                }`}
              >
                {trimmedTitle.length}/{MAX_TITLE_LENGTH}
              </span>
            </div>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="An interesting title..."
              disabled={submitting}
              className="w-full h-10 px-3.5 rounded-lg border border-gray-300 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#FF4500]"
            />
          </div>

          {/* Content Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="post-content"
                className="text-xs font-bold uppercase tracking-wide text-gray-600"
              >
                Body (optional)
              </label>
              <span
                className={`text-xs font-medium ${
                  content.length > MAX_CONTENT_LENGTH
                    ? "text-red-600 font-bold"
                    : "text-gray-400"
                }`}
              >
                {content.length}/{MAX_CONTENT_LENGTH}
              </span>
            </div>
            <textarea
              id="post-content"
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Share details, code, or context..."
              disabled={submitting}
              className="w-full p-3.5 rounded-lg border border-gray-300 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#FF4500] resize-y"
            />
          </div>

          {/* Form Actions */}
          <div className="pt-2 border-t border-gray-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              disabled={submitting}
              className="px-4 h-9 rounded-full bg-[#EAEDEF] hover:bg-[#DCE1E5] text-gray-800 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-5 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              {submitting ? "Posting..." : "Post"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}