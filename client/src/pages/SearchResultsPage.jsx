import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { searchUsers } from "../api/authApi";

function UserResultAvatar({ user }) {
  const [broken, setBroken] = useState(false);

  if (user.avatarUrl && !broken) {
    return (
      <img
        src={user.avatarUrl}
        alt={`u/${user.username}`}
        onError={() => setBroken(true)}
        className="w-11 h-11 rounded-full object-cover border border-gray-200 bg-gray-100 shrink-0"
      />
    );
  }

  return (
    <div className="w-11 h-11 rounded-full bg-[#FF4500] text-white font-bold text-base flex items-center justify-center shrink-0 select-none">
      {user.username?.[0]?.toUpperCase() || "U"}
    </div>
  );
}

export default function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = (searchParams.get("q") || "").trim();
  const activeTab = searchParams.get("tab") === "communities" ? "communities" : "people";

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userError, setUserError] = useState("");

  // NOTE FOR COMMUNITY TEAMMATE:
  // Import `searchCommunities` from `../api/communityApi` and wire `communities` state here
  // following the exact same pattern as `searchUsers` below!
  const [communities] = useState([]);

  useEffect(() => {
    let isMounted = true;

    if (!query) {
      setUsers([]);
      setUserError("");
      return;
    }

    setLoadingUsers(true);
    setUserError("");

    searchUsers(query, 25)
      .then((results) => {
        if (isMounted) {
          setUsers(results);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setUserError(err.userMessage || "Failed to search users.");
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoadingUsers(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [query]);

  const switchTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next);
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6] py-6 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-4">
          <h1 className="text-lg font-bold text-gray-900">
            {query ? (
              <>
                Search results for{" "}
                <span className="text-[#FF4500]">&ldquo;{query}&rdquo;</span>
              </>
            ) : (
              "Search Reddit"
            )}
          </h1>
        </div>

        {/* Reddit Pill Tabs */}
        <div className="flex items-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => switchTab("people")}
            className={`px-4 h-9 rounded-full text-sm font-bold transition-colors cursor-pointer ${
              activeTab === "people"
                ? "bg-gray-900 text-white"
                : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            People ({users.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab("communities")}
            className={`px-4 h-9 rounded-full text-sm font-bold transition-colors cursor-pointer ${
              activeTab === "communities"
                ? "bg-gray-900 text-white"
                : "bg-white text-gray-700 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            Communities ({communities.length})
          </button>
        </div>

        {!query ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
            Type a username or community name in the top search bar to explore
            Reddit.
          </div>
        ) : activeTab === "people" ? (
          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 overflow-hidden shadow-2xs">
            {loadingUsers ? (
              <div className="p-8 text-center text-sm text-gray-500">
                Searching people...
              </div>
            ) : userError ? (
              <div className="p-6 text-center text-sm text-red-600">
                {userError}
              </div>
            ) : users.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-gray-800">
                  No people found for &ldquo;{query}&rdquo;
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Double-check your spelling or try a shorter username prefix.
                </p>
              </div>
            ) : (
              users.map((u) => (
                <div
                  key={u._id || u.username}
                  className="p-4 hover:bg-gray-50 flex items-center justify-between gap-4 transition-colors"
                >
                  <Link
                    to={`/u/${u.username}`}
                    className="flex items-center gap-3.5 min-w-0 flex-1"
                  >
                    <UserResultAvatar user={u} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 hover:text-[#0079D3] truncate">
                        u/{u.username}
                      </p>
                      {u.bio ? (
                        <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">
                          {u.bio}
                        </p>
                      ) : (
                        <p className="text-xs text-gray-400 mt-0.5">
                          Redditor since{" "}
                          {new Date(u.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </div>
                  </Link>

                  <Link
                    to={`/u/${u.username}`}
                    className="px-4 h-8 rounded-full bg-[#EAEDEF] hover:bg-[#DCE1E5] text-xs font-bold text-gray-800 flex items-center justify-center shrink-0 transition-colors"
                  >
                    View Profile
                  </Link>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Communities Tab — Ready for Community Teammate integration */
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center shadow-2xs">
            <p className="text-sm font-semibold text-gray-800">
              Community search UI slot (`GET /api/communities/search?q={query}`)
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Ready for Community teammate integration via{" "}
              <code className="bg-gray-100 px-1.5 py-0.5 rounded">
                communityApi.js
              </code>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
