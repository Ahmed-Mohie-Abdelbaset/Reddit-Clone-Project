import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getCommunityByName,
  joinCommunity,
  leaveCommunity,
} from "../api/communityApi";
import CommunityPostsFeed from "../components/post/CommunityPostsFeed";
import { useAuth } from "../context/AuthContext";
import { getFriendlyErrorMessage } from "../utils/errorMessage";

function formatCreatedAt(value) {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function LoadingSkeleton() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading community">
      <div className="h-32 rounded-lg bg-[#E5EBEE]" />
      <div className="flex items-end gap-3 px-4">
        <div className="-mt-9 h-[88px] w-[88px] rounded-full border-4 border-white bg-[#E5EBEE]" />
        <div className="flex-1 space-y-2 pb-2">
          <div className="h-7 w-48 rounded bg-[#E5EBEE]" />
          <div className="h-4 w-32 rounded bg-[#E5EBEE]" />
        </div>
      </div>
      <div className="mt-6 space-y-3">
        <div className="h-24 rounded-xl bg-[#E5EBEE]" />
        <div className="h-24 rounded-xl bg-[#E5EBEE]" />
      </div>
    </div>
  );
}

export default function CommunityPage() {
  const { name } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, refreshUser } = useAuth();

  // Keep the loaded name together with the data so a previous community is
  // never rendered while the next one is loading.
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let active = true;

    const loadCommunity = async () => {
      setLoading(true);
      setNotFound(false);
      setError("");
      setActionError("");
      setData(null);

      try {
        const community = await getCommunityByName(name);
        if (!active) return;
        setData({ name, community });
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 404) {
          setNotFound(true);
        } else {
          setError(
            getFriendlyErrorMessage(err, "Could not load this community.")
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCommunity();

    return () => {
      active = false;
    };
  }, [name, reloadKey]);

  const community = data && data.name === name ? data.community : null;

  const moderator = community?.moderatorId;
  const moderatorId =
    moderator && typeof moderator === "object" ? moderator._id : moderator;
  const isModerator = Boolean(
    user && moderatorId && String(moderatorId) === String(user._id)
  );

  const memberFromUser = useMemo(() => {
    if (!community) return false;
    const joined = Array.isArray(user?.joinedCommunities)
      ? user.joinedCommunities
      : [];
    return joined.some((entry) => {
      const id = entry && typeof entry === "object" ? entry._id : entry;
      return String(id) === String(community._id);
    });
  }, [community, user]);

  const isMember =
    typeof community?.isMember === "boolean"
      ? community.isMember
      : memberFromUser;

  const handleMembership = async () => {
    if (!community || busy) return;

    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    if (isModerator) return;

    setBusy(true);
    setActionError("");

    try {
      const updated = isMember
        ? await leaveCommunity(community._id)
        : await joinCommunity(community._id);

      setData({ name, community: { ...community, ...updated } });

      try {
        await refreshUser();
      } catch {
        // The membership change already succeeded; a failed refresh is not a
        // failed join/leave, so we deliberately ignore it.
      }
    } catch (err) {
      setActionError(
        getFriendlyErrorMessage(
          err,
          "Could not update your membership. Please try again."
        )
      );
    } finally {
      setBusy(false);
    }
  };

  if (notFound) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-white">
        <div className="mx-auto w-full max-w-[600px] px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-[#181C1F]">Community not found</h1>
          <p className="mt-2 text-sm text-[#5C6C74]">
            We couldn&apos;t find r/{name}. It may have been misspelled or
            hasn&apos;t been created yet.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex h-10 items-center rounded-full bg-[#0045AC] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#00347F]"
          >
            Go Home
          </Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-white">
        <div className="mx-auto w-full max-w-[600px] px-4 py-16 text-center">
          <h1 className="text-2xl font-bold text-[#181C1F]">
            Couldn&apos;t load r/{name}
          </h1>
          <p role="alert" className="mt-2 text-sm text-[#B3001B]">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-6 inline-flex h-10 items-center rounded-full bg-[#0045AC] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#00347F]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (loading || !community) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-white">
        <div className="mx-auto w-full max-w-[1100px] p-4">
          <LoadingSkeleton />
        </div>
      </div>
    );
  }

  const description = community.description || "";
  const memberCount = community.memberCount ?? 0;
  const memberLabel = `${memberCount} ${
    memberCount === 1 ? "member" : "members"
  }`;

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-white">
      <div className="mx-auto w-full max-w-[1100px] p-4">
        <div className="h-32 rounded-lg bg-[#A9CBE8]" aria-hidden="true" />

        <header className="flex flex-wrap items-end gap-3 px-4">
          <div
            aria-hidden="true"
            className="-mt-9 grid h-[88px] w-[88px] shrink-0 select-none place-items-center rounded-full border-4 border-white bg-[#0045AC] text-[30px] font-bold text-white"
          >
            r/
          </div>

          <h1 className="min-w-0 break-words text-[28px] font-bold leading-tight text-[#181C1F]">
            r/{community.name}
          </h1>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Link
              to={`/submit?community=${encodeURIComponent(community.name)}`}
              className="inline-flex h-10 items-center rounded-full border border-[#576F76] bg-white px-4 text-sm font-semibold text-[#181C1F] transition-colors hover:bg-[#F2F4F5]"
            >
              + Create Post
            </Link>

            {isModerator ? (
              <span className="inline-flex h-10 items-center rounded-full bg-[#E5EBEE] px-4 text-sm font-semibold text-[#5C6C74]">
                Moderator
              </span>
            ) : (
              <button
                type="button"
                onClick={handleMembership}
                disabled={busy}
                className={`inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-50 ${
                  isMember
                    ? "border border-[#576F76] bg-white text-[#181C1F] hover:bg-[#F2F4F5]"
                    : "bg-[#0045AC] text-white hover:bg-[#00347F]"
                }`}
              >
                {busy ? "Updating..." : isMember ? "Joined" : "Join"}
              </button>
            )}
          </div>
        </header>

        <p className="mt-3 px-4 text-sm text-[#5C6C74] min-[960px]:hidden">
          {description ? `${description} \u00b7 ` : ""}
          {memberLabel}
        </p>

        {actionError && (
          <p role="alert" className="mt-2 px-4 text-sm font-medium text-[#B3001B]">
            {actionError}
          </p>
        )}

        <div className="mt-4 flex items-start gap-4">
          <section className="min-w-0 flex-1" aria-label="Community posts">
            <CommunityPostsFeed communityName={name} />
          </section>

          <aside className="hidden w-[316px] shrink-0 self-start break-words rounded-2xl bg-[#F7F9FA] p-4 min-[960px]:sticky min-[960px]:top-[72px] min-[960px]:block">
            <h2 className="text-sm font-bold text-[#181C1F]">
              r/{community.name}
            </h2>
            <p className="mt-2 text-sm text-[#5C6C74]">
              {description || "No description yet."}
            </p>
            <p className="mt-2 text-sm text-[#5C6C74]">
              Created {formatCreatedAt(community.createdAt)}
            </p>

            <hr className="my-4 border-[#E5EBEE]" />
            <div className="text-lg font-bold text-[#181C1F]">{memberCount}</div>
            <p className="text-sm text-[#5C6C74]">Members</p>

            <hr className="my-4 border-[#E5EBEE]" />
            <h2 className="text-sm font-bold text-[#181C1F]">Moderator</h2>
            {moderator && moderator.username ? (
              <p className="mt-2 text-sm">
                <Link
                  to={`/u/${moderator.username}`}
                  className="font-semibold text-[#0045AC] hover:underline"
                >
                  u/{moderator.username}
                </Link>
              </p>
            ) : (
              <p className="mt-2 text-sm text-[#5C6C74]">Unknown</p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
