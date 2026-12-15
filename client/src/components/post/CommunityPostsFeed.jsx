import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getCommunityFeed } from "../../api/postApi";
import { useAuth } from "../../context/AuthContext";
import { getFriendlyErrorMessage } from "../../utils/errorMessage";
import PostCard from "./PostCard";

const PAGE_LIMIT = 10;

export default function CommunityPostsFeed({ communityName }) {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSort = searchParams.get("sort");
  const sort = rawSort === "top" ? "top" : "new";

  const rawPage = Number(searchParams.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [posts, setPosts] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!communityName) return;
    let isMounted = true;

    const fetchCommunityPosts = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await getCommunityFeed(communityName, {
          sort,
          page,
          limit: PAGE_LIMIT,
        });
        if (!isMounted) return;

        setPosts(data.posts || []);
        setTotalPages(data.totalPages || 1);
        setTotal(data.total || 0);
        setHasMore(Boolean(data.hasMore));
      } catch (err) {
        if (!isMounted) return;
        setError(getFriendlyErrorMessage(err, "Failed to load community posts."));
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchCommunityPosts();

    return () => {
      isMounted = false;
    };
  }, [communityName, sort, page, reloadKey]);

  const handleSortChange = (nextSort) => {
    if (nextSort === sort) return;
    setSearchParams({ sort: nextSort, page: "1" });
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setSearchParams({ sort, page: String(nextPage) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section aria-label={`Posts in r/${communityName}`}>
      {/* Sort & Create Post Bar */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-3 sm:p-3.5 mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="flex items-center gap-2"
          role="tablist"
          aria-label="Sort community posts"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sort === "new"}
            onClick={() => handleSortChange("new")}
            className={`px-4 h-9 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              sort === "new"
                ? "bg-[#FF4500] text-white"
                : "bg-[#EAEDEF] text-gray-700 hover:bg-[#DCE1E5]"
            }`}
          >
            New
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sort === "top"}
            onClick={() => handleSortChange("top")}
            className={`px-4 h-9 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              sort === "top"
                ? "bg-[#FF4500] text-white"
                : "bg-[#EAEDEF] text-gray-700 hover:bg-[#DCE1E5]"
            }`}
          >
            Top
          </button>
        </div>

        <Link
          to={
            isAuthenticated
              ? `/submit?community=${encodeURIComponent(communityName)}`
              : "/login"
          }
          className="px-4 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
        >
          <span>+ Create Post</span>
        </Link>
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white rounded-xl border border-gray-200 p-4 animate-pulse flex gap-4"
            >
              <div className="w-8 h-20 bg-gray-200 rounded" />
              <div className="flex-1 space-y-2.5">
                <div className="h-3 bg-gray-200 rounded w-1/3" />
                <div className="h-5 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-200 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="bg-white rounded-xl border border-red-200 p-6 text-center"
        >
          <p className="text-sm font-semibold text-red-600">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="mt-3 px-4 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && posts.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <h2 className="text-base sm:text-lg font-bold text-gray-900">
            No posts in r/{communityName} yet
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Start the first discussion in this community!
          </p>
          <Link
            to={
              isAuthenticated
                ? `/submit?community=${encodeURIComponent(communityName)}`
                : "/login"
            }
            className="mt-4 inline-flex items-center px-5 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold"
          >
            {isAuthenticated ? "Create First Post" : "Log In to Post"}
          </Link>
        </div>
      )}

      {/* Posts List */}
      {!loading && !error && posts.length > 0 && (
        <>
          <div className="space-y-3">
            {posts.map((post) => (
              <PostCard key={post._id} post={post} hideCommunity />
            ))}
          </div>

          <nav
            aria-label="Community feed pagination"
            className="mt-6 bg-white rounded-xl border border-gray-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
          >
            <button
              type="button"
              onClick={() => handlePageChange(page - 1)}
              disabled={page <= 1}
              className="px-4 h-9 rounded-full font-bold bg-[#EAEDEF] text-gray-800 hover:bg-[#DCE1E5] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Previous
            </button>

            <span className="font-semibold text-gray-600 text-center">
              Page {page} of {Math.max(totalPages, 1)} ({total} posts)
            </span>

            <button
              type="button"
              onClick={() => handlePageChange(page + 1)}
              disabled={!hasMore && page >= totalPages}
              className="px-4 h-9 rounded-full font-bold bg-[#EAEDEF] text-gray-800 hover:bg-[#DCE1E5] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Next
            </button>
          </nav>
        </>
      )}
    </section>
  );
}