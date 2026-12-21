import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { joinCommunity } from "../api/communityApi";
import {
  searchComments,
  searchCommunities,
  searchPosts,
  searchProfiles,
} from "../api/searchApi";
import { useAuth } from "../context/AuthContext";
import { getFriendlyErrorMessage } from "../utils/errorMessage";

const PAGE_SIZE = 10;
const NAME_MAX = 50;

const TABS = [
  { id: "posts", label: "Posts" },
  { id: "communities", label: "Communities" },
  { id: "comments", label: "Comments" },
  { id: "profiles", label: "Profiles" },
];

const TAB_LABELS = {
  posts: "posts",
  communities: "communities",
  comments: "comments",
  profiles: "profiles",
};

const TIME_OPTIONS = [
  { id: "all", label: "All time" },
  { id: "year", label: "Past year" },
  { id: "month", label: "Past month" },
  { id: "week", label: "Past week" },
  { id: "day", label: "Today (last 24 hours)" },
  { id: "hour", label: "Past hour" },
];

const VALID_TABS = new Set(TABS.map((tab) => tab.id));
const VALID_TIMES = new Set(TIME_OPTIONS.map((option) => option.id));

const TAB_FETCHERS = {
  posts: searchPosts,
  communities: searchCommunities,
  comments: searchComments,
  profiles: searchProfiles,
};

const resolveTab = (rawTab) => {
  if (rawTab === "people") return "profiles";
  return VALID_TABS.has(rawTab) ? rawTab : "posts";
};

const resolveTime = (rawTime) => (VALID_TIMES.has(rawTime) ? rawTime : "all");

function formatAge(value) {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return "just now";

  const units = [
    ["y", 31536000],
    ["mo", 2592000],
    ["w", 604800],
    ["d", 86400],
    ["h", 3600],
    ["m", 60],
  ];

  for (const [label, size] of units) {
    if (seconds >= size) return `${Math.floor(seconds / size)}${label} ago`;
  }
  return "just now";
}

function formatMembers(count) {
  const total = count ?? 0;
  return `${total} ${total === 1 ? "member" : "members"}`;
}

function normalizeJoinedIds(list) {
  const ids = new Set();
  if (!Array.isArray(list)) return ids;
  for (const entry of list) {
    const id = entry && typeof entry === "object" ? entry._id : entry;
    if (id) ids.add(String(id));
  }
  return ids;
}

function CommunityIcon() {
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full bg-[#0045AC] text-xs font-bold text-white"
    >
      r/
    </span>
  );
}

function ProfileAvatar({ profile }) {
  const [broken, setBroken] = useState(false);

  if (profile.avatarUrl && !broken) {
    return (
      <img
        src={profile.avatarUrl}
        alt={`u/${profile.username}`}
        onError={() => setBroken(true)}
        className="h-8 w-8 shrink-0 rounded-full border border-[#E5EBEE] bg-[#F7F9FA] object-cover"
      />
    );
  }

  const initial = profile.username?.[0]?.toUpperCase() || "U";
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-full bg-[#5C6C74] text-xs font-bold text-white"
    >
      {initial}
    </span>
  );
}

function PostRow({ post }) {
  const score = post.score ?? 0;
  const comments = post.commentCount ?? 0;

  return (
    <Link
      to={`/posts/${post._id}`}
      className="block border-b border-[#E5EBEE] px-2 py-4 transition-colors hover:bg-[#F7F9FA]"
    >
      <p className="break-words text-xs text-[#5C6C74]">
        r/{post.communityName || "unknown"} &middot;{" "}
        {formatAge(post.createdAt)}
      </p>
      <h3 className="mt-1 break-words text-lg font-semibold leading-snug text-[#181C1F]">
        {post.title}
      </h3>
      <p className="mt-1 text-xs text-[#5C6C74]">
        {score} {score === 1 ? "vote" : "votes"} &middot; {comments}{" "}
        {comments === 1 ? "comment" : "comments"}
      </p>
    </Link>
  );
}

function CommentRow({ comment }) {
  return (
    <Link
      to={`/posts/${comment.postId}`}
      className="block border-b border-[#E5EBEE] px-2 py-4 transition-colors hover:bg-[#F7F9FA]"
    >
      <p className="break-words text-xs text-[#5C6C74]">
        r/{comment.communityName || "unknown"} &middot;{" "}
        {comment.postTitle || "Untitled post"}
      </p>
      <p className="mt-1 text-xs text-[#5C6C74]">
        u/{comment.authorUsername || "unknown"} &middot;{" "}
        {formatAge(comment.createdAt)}
      </p>
      <p className="mt-1 line-clamp-3 break-words text-sm text-[#181C1F]">
        {comment.content}
      </p>
    </Link>
  );
}

function CommunityRow({ community, joined, busy, onJoin }) {
  return (
    <div className="flex items-center gap-3 border-b border-[#E5EBEE] px-2 py-4">
      <Link
        to={`/r/${community.name}`}
        className="flex min-w-0 flex-1 items-center gap-3"
      >
        <CommunityIcon />
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-[#181C1F]">
            r/{community.name}
          </p>
          <p className="line-clamp-1 break-words text-xs text-[#5C6C74]">
            {community.description || "No description yet."}
          </p>
          <p className="mt-0.5 text-xs text-[#5C6C74]">
            {formatMembers(community.memberCount)}
          </p>
        </div>
      </Link>

      {joined ? (
        <span className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#E5EBEE] px-3 text-xs font-semibold text-[#5C6C74]">
          Joined
        </span>
      ) : (
        <button
          type="button"
          onClick={() => onJoin(community)}
          disabled={busy}
          className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#0045AC] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#00347F] disabled:opacity-50"
        >
          {busy ? "Joining..." : "Join"}
        </button>
      )}
    </div>
  );
}

function ProfileRow({ profile }) {
  return (
    <Link
      to={`/u/${profile.username}`}
      className="flex items-center gap-3 border-b border-[#E5EBEE] px-2 py-4 transition-colors hover:bg-[#F7F9FA]"
    >
      <ProfileAvatar profile={profile} />
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold text-[#181C1F]">
          u/{profile.username}
        </p>
        {profile.bio && (
          <p className="line-clamp-1 break-words text-xs text-[#5C6C74]">
            {profile.bio}
          </p>
        )}
      </div>
    </Link>
  );
}

function TimeMenu({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const current =
    TIME_OPTIONS.find((option) => option.id === value) || TIME_OPTIONS[0];

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#F7F9FA] px-3 text-sm font-medium text-[#181C1F] transition-colors hover:bg-[#E5EBEE]"
      >
        {current.label}
        <svg
          className="h-4 w-4 text-[#5C6C74]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 z-20 mt-1 w-56 rounded-xl border border-[#E5EBEE] bg-white py-1 shadow-lg"
        >
          {TIME_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={option.id === value}
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors hover:bg-[#F7F9FA] ${
                option.id === value
                  ? "font-semibold text-[#181C1F]"
                  : "text-[#5C6C74]"
              }`}
            >
              {option.label}
              {option.id === value && (
                <svg
                  className="h-4 w-4 text-[#0045AC]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m5 13 4 4L19 7"
                  />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, refreshUser } = useAuth();

  const query = (searchParams.get("q") || "").trim();
  const activeTab = resolveTab(searchParams.get("tab"));
  const selectedTime = resolveTime(searchParams.get("t"));
  const time = activeTab === "posts" ? selectedTime : "all";
  const nameTooLong =
    (activeTab === "communities" || activeTab === "profiles") &&
    query.length > NAME_MAX;
  // Identifies which search the stored items belong to, so results from the
  // previous tab/query are never drawn as rows of the new tab.
  const searchKey = `${activeTab}|${query}|${time}`;

  const [items, setItems] = useState([]);
  const [itemsKey, setItemsKey] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [joinError, setJoinError] = useState("");
  const [joiningId, setJoiningId] = useState("");
  const [localJoined, setLocalJoined] = useState(() => new Set());

  const [sideCommunities, setSideCommunities] = useState([]);
  const [sideProfiles, setSideProfiles] = useState([]);

  const requestIdRef = useRef(0);
  const requestedPagesRef = useRef(new Set());
  const inFlightRef = useRef(false);
  const failedPageRef = useRef(false);
  const sentinelRef = useRef(null);
  const loadMoreRef = useRef(() => {});

  const fetcher = TAB_FETCHERS[activeTab];

  const joinedIds = useMemo(() => {
    const ids = normalizeJoinedIds(user?.joinedCommunities);
    for (const id of localJoined) ids.add(String(id));
    return ids;
  }, [user, localJoined]);

  useEffect(() => {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    requestedPagesRef.current = new Set();
    inFlightRef.current = false;
    failedPageRef.current = false;

    setItems([]);
    setItemsKey(searchKey);
    setPage(0);
    setHasMore(false);
    setLoading(false);
    setLoadingMore(false);
    setError("");
    setJoinError("");

    if (!query || nameTooLong) return undefined;

    requestedPagesRef.current.add(1);
    inFlightRef.current = true;
    setLoading(true);
    setHasMore(true);

    fetcher({
      q: query,
      page: 1,
      limit: PAGE_SIZE,
      ...(activeTab === "posts" ? { t: time } : {}),
    })
      .then((data) => {
        if (requestIdRef.current !== requestId) return;
        setItems(Array.isArray(data?.items) ? data.items : []);
        setPage(1);
        setHasMore(Boolean(data?.hasMore));
      })
      .catch((err) => {
        if (requestIdRef.current !== requestId) return;
        setError(
          getFriendlyErrorMessage(
            err,
            "Could not load results. Please try again."
          )
        );
      })
      .finally(() => {
        if (requestIdRef.current !== requestId) return;
        inFlightRef.current = false;
        setLoading(false);
      });

    return undefined;
  }, [query, activeTab, selectedTime, nameTooLong, reloadKey, fetcher, searchKey]);

  const loadMore = useCallback(async () => {
    if (
      !query ||
      nameTooLong ||
      !hasMore ||
      inFlightRef.current ||
      failedPageRef.current
    ) {
      return;
    }
    const nextPage = page + 1;
    if (requestedPagesRef.current.has(nextPage)) return;

    requestedPagesRef.current.add(nextPage);
    const requestId = requestIdRef.current;
    inFlightRef.current = true;
    setLoadingMore(true);
    setError("");

    try {
      const data = await fetcher({
        q: query,
        page: nextPage,
        limit: PAGE_SIZE,
        ...(activeTab === "posts" ? { t: time } : {}),
      });
      if (requestIdRef.current !== requestId) return;
      setItems((prev) => [
        ...prev,
        ...(Array.isArray(data?.items) ? data.items : []),
      ]);
      setPage(nextPage);
      setHasMore(Boolean(data?.hasMore));
    } catch (err) {
      if (requestIdRef.current !== requestId) return;
      failedPageRef.current = true;
      requestedPagesRef.current.delete(nextPage);
      setError(
        getFriendlyErrorMessage(err, "Could not load more results.")
      );
    } finally {
      if (requestIdRef.current === requestId) {
        inFlightRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [query, nameTooLong, hasMore, page, fetcher, activeTab, time]);

  useEffect(() => {
    loadMoreRef.current = loadMore;
  }, [loadMore]);

  useEffect(() => {
    if (!hasMore || loading || items.length < 4 || failedPageRef.current) {
      return undefined;
    }
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMoreRef.current();
        }
      },
      { rootMargin: "200px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, items.length, loadingMore]);

  const showSidePanel = activeTab === "posts";

  useEffect(() => {
    let active = true;

    if (!showSidePanel || !query || query.length > NAME_MAX) {
      setSideCommunities([]);
      setSideProfiles([]);
      return undefined;
    }

    Promise.allSettled([
      searchCommunities({ q: query, page: 1, limit: 5 }),
      searchProfiles({ q: query, page: 1, limit: 5 }),
    ]).then(([communitiesResult, profilesResult]) => {
      if (!active) return;
      setSideCommunities(
        communitiesResult.status === "fulfilled"
          ? communitiesResult.value?.items || []
          : []
      );
      setSideProfiles(
        profilesResult.status === "fulfilled"
          ? profilesResult.value?.items || []
          : []
      );
    });

    return () => {
      active = false;
    };
  }, [showSidePanel, query]);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === "") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    setSearchParams(next);
  };

  const switchTab = (tab) => updateParams({ tab });

  const changeTime = (nextTime) =>
    updateParams({ tab: "posts", t: nextTime === "all" ? null : nextTime });

  const handleJoin = async (community) => {
    if (!community?._id || joiningId) return;
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    const id = String(community._id);
    if (joinedIds.has(id)) return;

    setJoiningId(id);
    setJoinError("");
    try {
      await joinCommunity(community._id);
      setLocalJoined((prev) => new Set(prev).add(id));
      setItems((prev) =>
        prev.map((item) =>
          String(item._id) === id
            ? { ...item, memberCount: (item.memberCount ?? 0) + 1 }
            : item
        )
      );
      try {
        await refreshUser();
      } catch {
        // Joining already succeeded; a failed refresh must not look like a
        // failed join.
      }
    } catch (err) {
      setJoinError(
        getFriendlyErrorMessage(
          err,
          "Could not join this community. Please try again."
        )
      );
    } finally {
      setJoiningId("");
    }
  };

  const retry = () => {
    failedPageRef.current = false;
    if (items.length > 0) {
      setError("");
      loadMoreRef.current();
    } else {
      setReloadKey((key) => key + 1);
    }
  };

  const renderRow = (item, index) => {
    if (activeTab === "posts") return <PostRow post={item} />;
    if (activeTab === "comments") return <CommentRow comment={item} />;
    if (activeTab === "profiles") return <ProfileRow profile={item} />;
    const id = String(item._id);
    return (
      <CommunityRow
        community={item}
        joined={joinedIds.has(id)}
        busy={joiningId === id}
        onJoin={handleJoin}
      />
    );
  };

  const rowKey = (item, index) =>
    item?._id ? String(item._id) : `${activeTab}-${index}`;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-white">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-4">
        <div className="flex items-start gap-8">
          <section className="min-w-0 flex-1" aria-label="Search results">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Search result types"
            >
              {TABS.map((tab) => {
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchTab(tab.id)}
                    className={`h-10 rounded-full px-4 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-[#E5EBEE] text-[#181C1F]"
                        : "text-[#5C6C74] hover:bg-[#E5EBEE] hover:text-[#181C1F]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === "posts" && (
              <div className="mt-3">
                <TimeMenu value={selectedTime} onChange={changeTime} />
              </div>
            )}

            <div className="mt-3">
              {!query ? (
                <div className="border-t border-[#E5EBEE] py-10 text-center text-sm text-[#5C6C74]">
                  Search for posts, communities, comments, or people.
                </div>
              ) : nameTooLong ? (
                <div
                  role="alert"
                  className="border-t border-[#E5EBEE] py-10 text-center text-sm font-medium text-[#B3001B]"
                >
                  Names are at most 50 characters.
                </div>
              ) : loading || itemsKey !== searchKey ? (
                <div className="border-t border-[#E5EBEE] py-10 text-center text-sm text-[#5C6C74]">
                  Searching...
                </div>
              ) : error && items.length === 0 ? (
                <div
                  role="alert"
                  className="border-t border-[#E5EBEE] py-10 text-center"
                >
                  <p className="text-sm text-[#B3001B]">{error}</p>
                  <button
                    type="button"
                    onClick={retry}
                    className="mt-3 inline-flex h-8 items-center rounded-full bg-[#0045AC] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#00347F]"
                  >
                    Retry
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="border-t border-[#E5EBEE] py-10 text-center">
                  <p className="break-words text-sm font-semibold text-[#181C1F]">
                    No {TAB_LABELS[activeTab]} found for &ldquo;{query}&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-[#5C6C74]">
                    Try a different search term.
                  </p>
                </div>
              ) : (
                <div className="border-t border-[#E5EBEE]">
                  {joinError && (
                    <p
                      role="alert"
                      className="px-2 pt-3 text-sm font-medium text-[#B3001B]"
                    >
                      {joinError}
                    </p>
                  )}

                  {items.map((item, index) => (
                    <Fragment key={rowKey(item, index)}>
                      {renderRow(item, index)}
                      {index === items.length - 4 && (
                        <span ref={sentinelRef} aria-hidden="true" />
                      )}
                    </Fragment>
                  ))}

                  {loadingMore && (
                    <p className="py-4 text-center text-xs text-[#5C6C74]">
                      Loading more...
                    </p>
                  )}

                  {error && items.length > 0 && (
                    <div
                      role="alert"
                      className="border-b border-[#E5EBEE] px-2 py-3 text-center text-sm text-[#B3001B]"
                    >
                      {error}
                      <button
                        type="button"
                        onClick={retry}
                        className="ml-2 font-semibold text-[#0045AC] hover:underline"
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {!hasMore && !loadingMore && (
                    <p className="py-4 text-center text-xs text-[#5C6C74]">
                      End of results
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          {showSidePanel && (
            <aside
              aria-label="Related results"
              className="hidden w-[316px] shrink-0 self-start rounded-2xl bg-[#F7F9FA] p-4 min-[1100px]:block"
            >
              <h2 className="text-sm font-bold text-[#181C1F]">Communities</h2>
              <div className="mt-2">
                {sideCommunities.length === 0 ? (
                  <p className="text-xs text-[#5C6C74]">
                    No related communities.
                  </p>
                ) : (
                  sideCommunities.map((community) => (
                    <Link
                      key={community._id}
                      to={`/r/${community.name}`}
                      className="flex items-center gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-white"
                    >
                      <CommunityIcon />
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-[#181C1F]">
                          r/{community.name}
                        </p>
                        <p className="text-xs text-[#5C6C74]">
                          {formatMembers(community.memberCount)}
                        </p>
                      </div>
                    </Link>
                  ))
                )}
                <button
                  type="button"
                  onClick={() => switchTab("communities")}
                  className="mt-1 text-xs font-semibold text-[#0045AC] hover:underline"
                >
                  See more
                </button>
              </div>

              <hr className="my-4 border-[#E5EBEE]" />

              <h2 className="text-sm font-bold text-[#181C1F]">Profiles</h2>
              <div className="mt-2">
                {sideProfiles.length === 0 ? (
                  <p className="text-xs text-[#5C6C74]">No related profiles.</p>
                ) : (
                  sideProfiles.map((profile) => (
                    <Link
                      key={profile._id}
                      to={`/u/${profile.username}`}
                      className="flex items-center gap-2 rounded-lg px-1 py-1.5 transition-colors hover:bg-white"
                    >
                      <ProfileAvatar profile={profile} />
                      <p className="min-w-0 break-words text-sm font-medium text-[#181C1F]">
                        u/{profile.username}
                      </p>
                    </Link>
                  ))
                )}
                <button
                  type="button"
                  onClick={() => switchTab("profiles")}
                  className="mt-1 text-xs font-semibold text-[#0045AC] hover:underline"
                >
                  See more
                </button>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
