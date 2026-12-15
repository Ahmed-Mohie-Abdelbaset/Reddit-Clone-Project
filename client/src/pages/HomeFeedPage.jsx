import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getGlobalFeed } from "../api/postApi";
import PostCard from "../components/post/PostCard";
import { useAuth } from "../context/AuthContext";

const PAGE_LIMIT = 10;

export default function HomeFeedPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read sort & page from URL (?sort=top&page=2), normalizing invalid values safely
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
    let isMounted = true;

    const fetchFeed = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await getGlobalFeed({ sort, page, limit: PAGE_LIMIT });
        if (!isMounted) return;

        setPosts(data.posts || []);
        setTotalPages(data.totalPages || 1);
        setTotal(data.total || 0);
        setHasMore(Boolean(data.hasMore));
      } catch (err) {
        if (!isMounted) return;
        setError(err.userMessage || "Failed to load posts.");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchFeed();

    return () => {
      isMounted = false;
    };
  }, [sort, page, reloadKey]);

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
    <main className="max-w-4xl mx-auto px-4 py-6">
      {/* Top Action & Sort Bar */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-3 sm:p-3.5 mb-4 flex flex-wrap items-center justify-between gap-3">
        {/* New / Top Sort Tabs */}
        <div className="flex items-center gap-2" role="tablist" aria-label="Sort posts">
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

        {/* Create Post CTA */}
        <Link
          to={isAuthenticated ? "/submit" : "/login"}
          className="px-4 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
        >
          <span>+ Create Post</span>
        </Link>
      </div>

      {/* Loading State */}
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
                <div className="h-3 bg-gray-200 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="bg-white rounded-xl border border-red-200 p-6 text-center">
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
            No posts yet
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Be the first to start a conversation in a community!
          </p>
          <Link
            to={isAuthenticated ? "/submit" : "/login"}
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
              <PostCard key={post._id} post={post} />
            ))}
          </div>

          {/* Pagination Controls */}
          <nav
            aria-label="Feed pagination"
            className="mt-6 bg-white rounded-xl border border-gray-200 p-3 flex items-center justify-between text-xs sm:text-sm"
          >
            <button
              type="button"
              onClick={() => handlePageChange(page - 1)}
              disabled={page <= 1}
              className="px-4 h-9 rounded-full font-bold bg-[#EAEDEF] text-gray-800 hover:bg-[#DCE1E5] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Previous
            </button>

            <span className="font-semibold text-gray-600">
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
    </main>
  );
}