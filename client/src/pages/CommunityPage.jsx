import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getCommunityByName,
  joinCommunity,
  leaveCommunity,
  updateCommunityDescription,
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

const MAX_DESCRIPTION = 500;

function EditDescriptionButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Edit community description"
      title="Edit description"
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#5C6C74] opacity-70 transition-colors hover:bg-[#E5EBEE] hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0045AC]"
    >
      <svg
        className="h-3.5 w-3.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zM19.5 13.5v5.25A2.25 2.25 0 0117.25 21H5.25A2.25 2.25 0 013 18.75V6.75A2.25 2.25 0 015.25 4.5h5.25"
        />
      </svg>
    </button>
  );
}

function EditDescriptionDialog({
  communityName,
  draft,
  onChange,
  onSave,
  onCancel,
  saving,
  error,
}) {
  useEffect(() => {
    if (saving) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onCancel, saving]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 px-4 py-12"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-description-title"
        className="mx-auto w-full max-w-[520px] rounded-2xl bg-white p-5 shadow-[0_8px_32px_rgba(0,0,0,0.24)]"
      >
        <h2
          id="edit-description-title"
          className="text-lg font-bold text-[#181C1F]"
        >
          Edit description
        </h2>
        <p className="mt-0.5 text-sm text-[#5C6C74]">r/{communityName}</p>

        <form onSubmit={onSave} noValidate>
          <label
            htmlFor="edit-community-description"
            className="mt-4 block text-sm font-semibold text-[#181C1F]"
          >
            Description
          </label>
          <textarea
            id="edit-community-description"
            value={draft}
            maxLength={MAX_DESCRIPTION}
            rows={5}
            autoFocus
            onChange={(event) => onChange(event.target.value)}
            disabled={saving}
            placeholder="Tell people what this community is about..."
            className="mt-1 min-h-[120px] w-full resize-y rounded-2xl border border-[#E5EBEE] bg-[#F7F9FA] px-4 py-3 text-sm text-[#5C6C74] placeholder:text-[#5C6C74] focus:border-[#0045AC] focus:outline-none disabled:opacity-60"
          />
          <small className="mt-1 block text-right text-xs text-[#5C6C74]">
            {draft.length}/{MAX_DESCRIPTION}
          </small>

          {error && (
            <p role="alert" className="mt-2 text-sm font-medium text-[#B3001B]">
              {error}
            </p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="h-9 rounded-full bg-[#E5EBEE] px-4 text-sm font-semibold text-[#181C1F] transition-colors hover:bg-[#DCE1E5] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 rounded-full bg-[#0045AC] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00347F] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CommunityPage() {
  const { name } = useParams();
  const navigate = useNavigate();
  const { user, token, isAuthenticated, refreshUser } = useAuth();
  // A token exists even while the profile is still loading, so the button
  // doesn't flicker; it disappears as soon as the user logs out.
  const signedIn = isAuthenticated || Boolean(token);

  // Keep the loaded name together with the data so a previous community is
  // never rendered while the next one is loading.
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [savingDescription, setSavingDescription] = useState(false);

  useEffect(() => {
    let active = true;

    const loadCommunity = async () => {
      setLoading(true);
      setNotFound(false);
      setError("");
      setActionError("");
      setEditingDescription(false);
      setDescriptionDraft("");
      setDescriptionError("");
      setSavingDescription(false);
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
  const description = community?.description || "";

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
    signedIn &&
    (typeof community?.isMember === "boolean"
      ? community.isMember
      : memberFromUser);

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

  const startEditDescription = () => {
    if (!community || !isModerator || savingDescription) return;
    setDescriptionDraft(description);
    setDescriptionError("");
    setEditingDescription(true);
  };

  const cancelEditDescription = () => {
    if (savingDescription) return;
    setEditingDescription(false);
    setDescriptionError("");
  };

  const handleSaveDescription = async (event) => {
    event?.preventDefault();
    if (!community || savingDescription) return;

    const trimmed = descriptionDraft.trim();

    if (trimmed.length > MAX_DESCRIPTION) {
      setDescriptionError("Description cannot exceed 500 characters");
      return;
    }

    setSavingDescription(true);
    setDescriptionError("");

    try {
      const updated = await updateCommunityDescription(community._id, trimmed);
      setData({ name, community: { ...community, ...updated } });
      setEditingDescription(false);
    } catch (err) {
      setDescriptionError(
        getFriendlyErrorMessage(
          err,
          "Could not update the description. Please try again."
        )
      );
    } finally {
      setSavingDescription(false);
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
            {isMember || isModerator ? (
              <Link
                to={`/submit?community=${encodeURIComponent(community.name)}`}
                className="inline-flex h-10 items-center rounded-full border border-[#576F76] bg-white px-4 text-sm font-semibold text-[#181C1F] transition-colors hover:bg-[#F2F4F5]"
              >
                + Create Post
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    navigate("/login");
                    return;
                  }
                  setActionError(`Join r/${community.name} to post here.`);
                }}
                className="inline-flex h-10 items-center rounded-full border border-[#576F76] bg-white px-4 text-sm font-semibold text-[#181C1F] transition-colors hover:bg-[#F2F4F5]"
              >
                + Create Post
              </button>
            )}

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

        <div className="mt-3 flex items-start gap-1 px-4 text-sm text-[#5C6C74] min-[960px]:hidden">
          <p className="min-w-0 flex-1 break-words">
            {description ? `${description} \u00b7 ` : ""}
            {memberLabel}
          </p>
          {isModerator && (
            <EditDescriptionButton onClick={startEditDescription} />
          )}
        </div>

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
            <div className="mt-2 flex items-start gap-1">
              <p className="min-w-0 flex-1 break-words text-sm text-[#5C6C74]">
                {description || "No description yet."}
              </p>
              {isModerator && (
                <EditDescriptionButton onClick={startEditDescription} />
              )}
            </div>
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

      {editingDescription && isModerator && (
        <EditDescriptionDialog
          communityName={community.name}
          draft={descriptionDraft}
          onChange={setDescriptionDraft}
          onSave={handleSaveDescription}
          onCancel={cancelEditDescription}
          saving={savingDescription}
          error={descriptionError}
        />
      )}
    </div>
  );
}
