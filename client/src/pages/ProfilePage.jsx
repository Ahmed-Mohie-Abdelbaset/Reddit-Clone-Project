import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getUserProfile } from "../api/authApi";
import { useAuth } from "../context/AuthContext";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ProfileAvatar({ username, avatarUrl, sizeClass = "w-20 h-20 text-2xl" }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [avatarUrl]);

  if (avatarUrl && !broken) {
    return (
      <img
        src={avatarUrl}
        alt={`u/${username}`}
        onError={() => setBroken(true)}
        className={`${sizeClass} rounded-full object-cover bg-white border-4 border-white shadow-sm`}
      />
    );
  }

  const initial = username ? username[0].toUpperCase() : "U";
  return (
    <div
      className={`${sizeClass} rounded-full bg-[#FF4500] text-white font-extrabold flex items-center justify-center border-4 border-white shadow-sm select-none`}
    >
      {initial}
    </div>
  );
}

export default function ProfilePage() {
  const { username } = useParams();
  const { user: authUser, isAuthenticated, updateProfile } = useAuth();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  // Edit modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [bioInput, setBioInput] = useState("");
  const [avatarInput, setAvatarInput] = useState("");
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState("");

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError("");
    setNotFound(false);
    setSaveBanner("");

    getUserProfile(username)
      .then((data) => {
        if (isMounted) {
          setProfile(data);
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err.response?.status === 404) {
          setNotFound(true);
        } else {
          setError(
            err.userMessage || "Failed to load user profile. Please try again."
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [username]);

  const isOwnProfile = Boolean(
    isAuthenticated &&
      authUser &&
      profile &&
      authUser.username.toLowerCase() === profile.username.toLowerCase()
  );

  const openEditModal = () => {
    if (!profile) return;
    setBioInput(profile.bio || "");
    setAvatarInput(profile.avatarUrl || "");
    setEditError("");
    setIsEditOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setEditError("");

    const trimmedBio = bioInput.trim();
    const trimmedAvatar = avatarInput.trim();

    if (trimmedBio.length > 500) {
      setEditError("Bio must be 500 characters or fewer.");
      return;
    }

    if (trimmedAvatar !== "") {
      try {
        const parsed = new URL(trimmedAvatar);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error("Invalid protocol");
        }
      } catch {
        setEditError("Avatar URL must be a valid http:// or https:// link.");
        return;
      }
    }

    setSaving(true);
    try {
      const updated = await updateProfile({
        bio: trimmedBio,
        avatarUrl: trimmedAvatar,
      });
      setProfile((prev) => ({
        ...prev,
        bio: updated.bio,
        avatarUrl: updated.avatarUrl,
        joinedCommunities:
          updated.joinedCommunities || prev?.joinedCommunities || [],
      }));
      setIsEditOpen(false);
      setSaveBanner("Profile updated successfully.");
      setTimeout(() => setSaveBanner(""), 3500);
    } catch (err) {
      setEditError(
        err.userMessage ||
          err.response?.data?.message ||
          "Could not update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const posts = profile?.posts || [];
  const comments = profile?.comments || [];
  const joinedCommunities = profile?.joinedCommunities || [];

  const overviewItems = useMemo(() => {
    const taggedPosts = posts.map((p) => ({ ...p, _itemType: "post" }));
    const taggedComments = comments.map((c) => ({
      ...c,
      _itemType: "comment",
    }));
    return [...taggedPosts, ...taggedComments].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
  }, [posts, comments]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6]">
        <div className="h-28 bg-gradient-to-r from-[#0079D3] to-[#33a8ff] animate-pulse" />
        <div className="max-w-5xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-xl h-28 p-5 animate-pulse border border-gray-200" />
            <div className="bg-white rounded-xl h-48 p-5 animate-pulse border border-gray-200" />
          </div>
          <div className="bg-white rounded-xl h-72 p-5 animate-pulse border border-gray-200" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-8 max-w-md w-full text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-gray-100 flex items-center justify-center text-2xl mb-3">
            🔍
          </div>
          <h1 className="text-lg font-bold text-gray-900">
            Sorry, nobody on Reddit goes by that name.
          </h1>
          <p className="mt-1.5 text-sm text-gray-500">
            The person <span className="font-semibold">u/{username}</span> may
            not exist or the username was mistyped.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center justify-center px-5 h-10 rounded-full bg-[#0079D3] hover:bg-[#0064b0] text-white text-sm font-bold transition-colors"
          >
            Go Home
          </Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-red-200 p-6 max-w-md w-full text-center">
          <p className="text-sm font-semibold text-red-600">{error}</p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center justify-center px-4 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-sm font-semibold text-gray-800"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6]">
      {/* Profile Header & Banner */}
      <div className="bg-white border-b border-gray-200">
        <div className="h-24 sm:h-32 bg-gradient-to-r from-[#0079D3] via-[#24A0ED] to-[#FF4500]" />

        <div className="max-w-5xl mx-auto px-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 pb-4">
            <div className="flex items-end gap-4">
              <ProfileAvatar
                username={profile.username}
                avatarUrl={profile.avatarUrl}
                sizeClass="w-20 h-20 sm:w-24 sm:h-24 text-3xl"
              />
              <div className="pb-1">
                <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">
                  {profile.username}
                </h1>
                <p className="text-sm font-medium text-gray-500">
                  u/{profile.username}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isOwnProfile ? (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold text-gray-800 transition-colors cursor-pointer"
                >
                  <svg
                    className="w-4 h-4 text-gray-600"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                    />
                  </svg>
                  <span>Edit Profile</span>
                </button>
              ) : (
                isAuthenticated && (
                  <Link
                    to={`/chat?user=${encodeURIComponent(profile.username)}`}
                    className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[#0079D3] hover:bg-[#0064b0] text-sm font-semibold text-white transition-colors"
                  >
                    <span>Chat</span>
                  </Link>
                )
              )}
            </div>
          </div>

          {/* Reddit Profile Tabs */}
          <nav className="flex items-center gap-1 -mb-px overflow-x-auto">
            {[
              { id: "overview", label: "Overview" },
              { id: "posts", label: `Posts (${posts.length})` },
              { id: "comments", label: `Comments (${comments.length})` },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? "border-[#FF4500] text-gray-900"
                      : "border-transparent text-gray-500 hover:text-gray-800"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Success Toast Banner */}
      {saveBanner && (
        <div className="max-w-5xl mx-auto px-4 pt-4">
          <div className="rounded-xl bg-green-50 border border-green-200 px-4 py-2.5 text-sm font-medium text-green-800">
            {saveBanner}
          </div>
        </div>
      )}

      {/* Main Content + Right Sidebar */}
      <div className="max-w-5xl mx-auto px-4 py-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Activity Stream */}
        <div className="lg:col-span-2 space-y-3">
          {activeTab === "overview" && (
            <>
              {overviewItems.length === 0 ? (
                <EmptyActivityCard
                  message={`u/${profile.username} hasn't posted or commented yet`}
                  isOwnProfile={isOwnProfile}
                />
              ) : (
                overviewItems.map((item) =>
                  item._itemType === "post" ? (
                    <ProfilePostItem key={`post-${item._id}`} post={item} />
                  ) : (
                    <ProfileCommentItem
                      key={`comment-${item._id}`}
                      comment={item}
                      username={profile.username}
                    />
                  )
                )
              )}
            </>
          )}

          {activeTab === "posts" && (
            <>
              {posts.length === 0 ? (
                <EmptyActivityCard
                  message={`u/${profile.username} hasn't submitted any posts yet`}
                  isOwnProfile={isOwnProfile}
                />
              ) : (
                posts.map((post) => (
                  <ProfilePostItem key={post._id} post={post} />
                ))
              )}
            </>
          )}

          {activeTab === "comments" && (
            <>
              {comments.length === 0 ? (
                <EmptyActivityCard
                  message={`u/${profile.username} hasn't left any comments yet`}
                  isOwnProfile={false}
                />
              ) : (
                comments.map((comment) => (
                  <ProfileCommentItem
                    key={comment._id}
                    comment={comment}
                    username={profile.username}
                  />
                ))
              )}
            </>
          )}
        </div>

        {/* Right: User Info & Joined Communities Sidebar */}
        <aside className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
            <div className="h-12 bg-gradient-to-r from-[#0079D3] to-[#24A0ED]" />
            <div className="p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-gray-900">
                  u/{profile.username}
                </h2>
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="text-xs font-semibold text-[#0079D3] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                )}
              </div>

              {profile.bio ? (
                <p className="mt-2 text-sm text-gray-700 whitespace-pre-line break-words">
                  {profile.bio}
                </p>
              ) : (
                <p className="mt-2 text-xs italic text-gray-400">
                  {isOwnProfile
                    ? "No bio yet — click Edit Profile to introduce yourself."
                    : "No bio provided."}
                </p>
              )}

              <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="font-bold text-gray-900 text-sm">
                    {posts.length}
                  </p>
                  <p className="text-gray-500">Posts</p>
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm">
                    {comments.length}
                  </p>
                  <p className="text-gray-500">Comments</p>
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm">
                    {joinedCommunities.length}
                  </p>
                  <p className="text-gray-500">Communities</p>
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm">
                    {formatDate(profile.createdAt)}
                  </p>
                  <p className="text-gray-500">Cake day</p>
                </div>
              </div>

              {isOwnProfile && (
                <div className="mt-4 pt-3 border-t border-gray-100 flex flex-col gap-2">
                  <Link
                    to="/submit"
                    className="w-full h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold flex items-center justify-center transition-colors"
                  >
                    + New Post
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Joined Communities Card */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
              Joined Communities ({joinedCommunities.length})
            </h3>
            {joinedCommunities.length === 0 ? (
              <div className="text-xs text-gray-500">
                <p>Not a member of any communities yet.</p>
                {isOwnProfile && (
                  <Link
                    to="/communities/create"
                    className="mt-2.5 inline-flex items-center text-xs font-semibold text-[#0079D3] hover:underline"
                  >
                    + Create a community
                  </Link>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {joinedCommunities.map((community) => {
                  const name =
                    typeof community === "string"
                      ? community
                      : community.name;
                  const count =
                    typeof community === "object"
                      ? community.memberCount
                      : null;

                  return (
                    <li
                      key={community._id || name}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <Link
                        to={`/r/${name}`}
                        className="flex items-center gap-2.5 min-w-0 group"
                      >
                        <span className="w-7 h-7 rounded-full bg-[#0079D3] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          r/
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-gray-900 group-hover:text-[#0079D3] truncate">
                            r/{name}
                          </p>
                          {count !== null && count !== undefined && (
                            <p className="text-[11px] text-gray-500">
                              {count} {count === 1 ? "member" : "members"}
                            </p>
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Edit Profile Modal */}
      {isEditOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-title"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2
                id="edit-profile-title"
                className="text-lg font-bold text-gray-900"
              >
                Customize Profile
              </h2>
              <button
                type="button"
                onClick={() => setIsEditOpen(false)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
                aria-label="Close modal"
              >
                <svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>

            {editError && (
              <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Live Avatar Preview */}
              <div className="flex items-center gap-3.5 p-3 rounded-xl bg-[#F6F7F8] border border-gray-200">
                <ProfileAvatar
                  username={profile.username}
                  avatarUrl={avatarInput.trim()}
                  sizeClass="w-14 h-14 text-xl"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900">
                    u/{profile.username}
                  </p>
                  <p className="text-xs text-gray-500">Live avatar preview</p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-avatar"
                  className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5"
                >
                  Avatar Image URL
                </label>
                <div className="flex gap-2">
                  <input
                    id="edit-avatar"
                    type="url"
                    value={avatarInput}
                    onChange={(e) => setAvatarInput(e.target.value)}
                    placeholder="https://example.com/avatar.png"
                    className="flex-1 h-10 px-3.5 rounded-xl bg-[#F6F7F8] border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                  {avatarInput && (
                    <button
                      type="button"
                      onClick={() => setAvatarInput("")}
                      className="px-3 h-10 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="edit-bio"
                    className="block text-xs font-semibold uppercase tracking-wide text-gray-600"
                  >
                    About (Bio)
                  </label>
                  <span
                    className={`text-xs ${
                      bioInput.length > 500 ? "text-red-600 font-bold" : "text-gray-400"
                    }`}
                  >
                    {bioInput.length}/500
                  </span>
                </div>
                <textarea
                  id="edit-bio"
                  rows={4}
                  maxLength={500}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="A brief description of yourself shown on your profile."
                  className="w-full p-3.5 rounded-xl bg-[#F6F7F8] border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-4 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-sm font-semibold text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 h-9 rounded-full bg-[#0079D3] hover:bg-[#0064b0] disabled:opacity-60 text-sm font-bold text-white cursor-pointer"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyActivityCard({ message, isOwnProfile }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
      <p className="text-sm font-semibold text-gray-700">hmm... {message}</p>
      {isOwnProfile && (
        <Link
          to="/submit"
          className="mt-4 inline-flex items-center justify-center px-5 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold transition-colors"
        >
          Create Post
        </Link>
      )}
    </div>
  );
}

function ProfilePostItem({ post }) {
  const communityName =
    typeof post.communityId === "object" ? post.communityId?.name : null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 hover:border-gray-300 p-4 transition-colors">
      <div className="flex items-center gap-2 text-xs text-gray-500 mb-1.5">
        {communityName && (
          <Link
            to={`/r/${communityName}`}
            className="font-bold text-gray-800 hover:underline"
          >
            r/{communityName}
          </Link>
        )}
        <span>•</span>
        <span>{formatDate(post.createdAt)}</span>
      </div>
      <Link
        to={`/posts/${post._id}`}
        className="block text-base font-bold text-gray-900 hover:text-[#0079D3]"
      >
        {post.title}
      </Link>
      {post.content && (
        <p className="mt-1 text-sm text-gray-600 line-clamp-3">
          {post.content}
        </p>
      )}
      <div className="mt-2.5 flex items-center gap-4 text-xs font-semibold text-gray-500">
        <span>{post.score ?? 0} points</span>
        <Link to={`/posts/${post._id}`} className="hover:underline">
          {post.commentCount ?? 0} comments
        </Link>
      </div>
    </div>
  );
}

function ProfileCommentItem({ comment, username }) {
  const postTitle =
    typeof comment.postId === "object" ? comment.postId?.title : "a post";
  const postId =
    typeof comment.postId === "object" ? comment.postId?._id : comment.postId;

  return (
    <div className="bg-white rounded-xl border border-gray-200 hover:border-gray-300 p-4 transition-colors">
      <p className="text-xs text-gray-500 mb-2">
        <span className="font-semibold text-gray-800">u/{username}</span>{" "}
        commented on{" "}
        {postId ? (
          <Link
            to={`/posts/${postId}`}
            className="font-semibold text-gray-800 hover:underline"
          >
            {postTitle}
          </Link>
        ) : (
          <span className="font-semibold text-gray-800">{postTitle}</span>
        )}{" "}
        • {formatDate(comment.createdAt)}
      </p>
      <div className="pl-3 border-l-2 border-gray-200 text-sm text-gray-800 whitespace-pre-line">
        {comment.content}
      </div>
    </div>
  );
}
