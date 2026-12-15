import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axiosClient from "../api/axiosClient";
import CommunityPostsFeed from "../components/post/CommunityPostsFeed";
import { useAuth } from "../context/AuthContext";

export default function CommunityPage() {
  const { name } = useParams();
  const { user, isAuthenticated, refreshUser } = useAuth();

  const [community, setCommunity] = useState(null);
  const [loadingCommunity, setLoadingCommunity] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadCommunity = async () => {
      setLoadingCommunity(true);
      setNotFound(false);

      try {
        const res = await axiosClient.get(
          `/communities/${encodeURIComponent(name)}`
        );
        if (isMounted) {
          setCommunity(res.data);
        }
      } catch (err) {
        if (!isMounted) return;
        if (err.response?.status === 404) {
          setNotFound(true);
        }
      } finally {
        if (isMounted) {
          setLoadingCommunity(false);
        }
      }
    };

    loadCommunity();

    return () => {
      isMounted = false;
    };
  }, [name]);

  const isMember = Boolean(
    community &&
      user?.joinedCommunities?.some((c) => {
        const id = typeof c === "object" && c !== null ? c._id : c;
        return String(id) === String(community._id);
      })
  );

  const handleToggleMembership = async () => {
    if (!community || joining) return;
    setJoining(true);
    try {
      const action = isMember ? "leave" : "join";
      const res = await axiosClient.post(
        `/communities/${community._id}/${action}`
      );
      if (res.data?.community) {
        setCommunity(res.data.community);
      } else {
        setCommunity((prev) =>
          prev
            ? {
                ...prev,
                memberCount: Math.max(
                  0,
                  (prev.memberCount || 0) + (isMember ? -1 : 1)
                ),
              }
            : prev
        );
      }
      await refreshUser();
    } catch (err) {
      alert(err.userMessage || "Could not update community membership.");
    } finally {
      setJoining(false);
    }
  };

  if (notFound) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-10">
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <h1 className="text-xl font-bold text-gray-900">
            Community r/{name} not found
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            This community may have been misspelled or hasn&apos;t been created
            yet.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center px-5 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold"
          >
            Back to Home Feed
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-6">
      {/* Community Header Banner */}
      <header className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden mb-4">
        <div className="h-14 bg-gradient-to-r from-[#FF4500] to-orange-500" />
        <div className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 break-words">
                r/{community?.name || name}
              </h1>
              {typeof community?.memberCount === "number" && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EAEDEF] text-gray-700">
                  {community.memberCount}{" "}
                  {community.memberCount === 1 ? "member" : "members"}
                </span>
              )}
            </div>

            {loadingCommunity ? (
              <div className="mt-2 h-4 bg-gray-200 rounded w-2/3 animate-pulse" />
            ) : (
              community?.description && (
                <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">
                  {community.description}
                </p>
              )
            )}
          </div>

          {isAuthenticated && community && (
            <button
              type="button"
              onClick={handleToggleMembership}
              disabled={joining}
              className={`px-5 h-9 rounded-full text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                isMember
                  ? "border border-gray-300 bg-white text-gray-800 hover:bg-gray-100"
                  : "bg-[#FF4500] hover:bg-[#e03d00] text-white"
              }`}
            >
              {joining ? "Updating..." : isMember ? "Joined" : "Join"}
            </button>
          )}
        </div>
      </header>

      {/* Community Posts Feed (Subteam 2) */}
      <CommunityPostsFeed communityName={name} />
    </main>
  );
}