import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createCommunity } from "../api/communityApi";
import { useAuth } from "../context/AuthContext";
import { getFriendlyErrorMessage } from "../utils/errorMessage";

const NAME_REGEX = /^[a-z0-9][a-z0-9_]*$/;
const RESERVED_NAMES = new Set([
  "search",
  "create",
  "new",
  "popular",
  "all",
  "api",
]);
const MAX_NAME = 50;
const MAX_DESCRIPTION = 500;

export function validateCommunityName(raw) {
  const name = typeof raw === "string" ? raw.trim().toLowerCase() : "";

  if (!name) return "Community name is required";
  if (name.length < 2 || name.length > MAX_NAME) {
    return "Community name must be between 2 and 50 characters";
  }
  if (!NAME_REGEX.test(name)) {
    return "Community names can only use letters, numbers, and underscores";
  }
  if (RESERVED_NAMES.has(name)) {
    return "That community name is reserved";
  }
  return "";
}

export default function CreateCommunityPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshUser } = useAuth();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // location.key is "default" when this page was the first one opened in the
  // tab, so there is nothing to go back to.
  const handleClose = () => {
    if (submitting) return;
    if (location.key !== "default") {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim().toLowerCase();
    const trimmedDescription = description.trim();

    const nameError = validateCommunityName(trimmedName);
    if (nameError) {
      setError(nameError);
      return;
    }
    if (trimmedDescription.length > MAX_DESCRIPTION) {
      setError("Description cannot exceed 500 characters");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const created = await createCommunity({
        name: trimmedName,
        description: trimmedDescription,
      });

      try {
        await refreshUser();
      } catch {
        // Creating the community already succeeded; ignore a failed refresh.
      }

      navigate(`/r/${created?.name || trimmedName}`, { replace: true });
    } catch (err) {
      setError(
        getFriendlyErrorMessage(err, "Could not create the community.")
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-8"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-community-title"
        className="mx-auto w-full max-w-[600px] rounded-2xl bg-white p-6 shadow-[0_8px_32px_rgba(0,0,0,0.24)]"
      >
        <h2 id="create-community-title" className="text-2xl font-bold text-[#181C1F]">
          Tell us about your community
        </h2>
        <p className="mt-1 text-sm text-[#5C6C74]">
          A name and description help people understand what it&apos;s about.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="mt-4">
            <label
              htmlFor="community-name"
              className="text-sm font-semibold text-[#181C1F]"
            >
              Community name
            </label>
            <div className="mt-1 flex items-center rounded-2xl bg-[#E5EBEE] px-4">
              <span className="text-sm font-semibold text-[#5C6C74]">r/</span>
              <input
                id="community-name"
                type="text"
                value={name}
                maxLength={MAX_NAME}
                onChange={(event) => setName(event.target.value.toLowerCase())}
                disabled={submitting}
                autoComplete="off"
                className="h-12 flex-1 bg-transparent px-1 text-sm text-[#181C1F] placeholder:text-[#5C6C74] focus:outline-none"
              />
            </div>
            <small className="mt-1 block text-right text-xs text-[#5C6C74]">
              {name.length}/{MAX_NAME}
            </small>
          </div>

          <div className="mt-3">
            <label
              htmlFor="community-description"
              className="text-sm font-semibold text-[#181C1F]"
            >
              Description
            </label>
            <textarea
              id="community-description"
              value={description}
              maxLength={MAX_DESCRIPTION}
              onChange={(event) => setDescription(event.target.value)}
              disabled={submitting}
              className="mt-1 min-h-[120px] w-full resize-y rounded-2xl bg-[#E5EBEE] px-4 py-3 text-sm text-[#181C1F] placeholder:text-[#5C6C74] focus:outline-none"
            />
            <small className="mt-1 block text-right text-xs text-[#5C6C74]">
              {description.length}/{MAX_DESCRIPTION}
            </small>
          </div>

          {error && (
            <p role="alert" className="mt-2 text-sm font-medium text-[#B3001B]">
              {error}
            </p>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="h-10 rounded-full bg-[#E5EBEE] px-4 text-sm font-semibold text-[#181C1F] transition-colors hover:bg-[#DCE1E5] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-full bg-[#0045AC] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00347F] disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create Community"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
