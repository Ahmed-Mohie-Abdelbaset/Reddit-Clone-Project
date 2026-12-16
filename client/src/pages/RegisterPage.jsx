import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getFriendlyErrorMessage } from "../utils/errorMessage";

const USERNAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_]*$/;

export default function RegisterPage() {
  const { register, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isConflict, setIsConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsConflict(false);

    const trimmedUsername = username.trim().toLowerCase();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedUsername || !trimmedEmail || !password) {
      setError("Please fill out all required fields.");
      return;
    }

    if (trimmedUsername.length < 3 || trimmedUsername.length > 50) {
      setError("Username must be between 3 and 50 characters.");
      return;
    }

    if (!USERNAME_PATTERN.test(trimmedUsername)) {
      setError(
        "Username must start with a letter or number and use only letters, numbers, and underscores."
      );
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        username: trimmedUsername,
        email: trimmedEmail,
        password,
      });
      navigate(`/u/${created.username}`, { replace: true });
    } catch (err) {
      setIsConflict(err.response?.status === 409);
      setError(
        getFriendlyErrorMessage(
          err,
          "Could not create account. Please try again."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-md border border-gray-200 p-7 sm:p-9">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-full bg-[#FF4500] flex items-center justify-center mb-3 shadow-xs">
            <svg
              viewBox="0 0 24 24"
              className="w-6 h-6 text-white fill-current"
              aria-hidden="true"
            >
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5.8 11.33c.04.22.06.45.06.68 0 2.74-3.19 4.97-7.13 4.97-3.94 0-7.13-2.23-7.13-4.97 0-.23.02-.46.06-.68-.59-.27-.99-.87-.99-1.56 0-.95.77-1.71 1.71-1.71.46 0 .88.18 1.19.48 1.18-.85 2.8-1.4 4.61-1.46l.87-4.09c.06-.28.33-.46.61-.4l2.85.61c.3-.6.92-1.01 1.64-1.01 1.01 0 1.83.82 1.83 1.83s-.82 1.83-1.83 1.83c-.98 0-1.78-.77-1.83-1.74l-2.37-.51-.73 3.47c1.77.08 3.36.62 4.52 1.46.31-.3.73-.48 1.19-.48.95 0 1.71.77 1.71 1.71 0 .69-.4 1.29-.91 1.57z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Sign Up</h1>
          <p className="mt-1.5 text-xs text-gray-500 max-w-xs">
            Create your Reddit account to join communities, post, vote, and
            customize your profile.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-start gap-2"
          >
            <svg
              className="w-5 h-5 text-red-500 shrink-0 mt-0.5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <div className="flex-1">
              <p>{error}</p>
              {isConflict && (
                <Link
                  to="/login"
                  state={{ email: email.trim().toLowerCase() }}
                  className="mt-1 inline-block font-semibold text-[#0079D3] hover:underline"
                >
                  Log in with this email instead &rarr;
                </Link>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="register-username"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5"
            >
              Username <span className="text-red-500">*</span>
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-sm font-semibold text-gray-400 select-none">
                u/
              </span>
              <input
                id="register-username"
                type="text"
                autoComplete="username"
                required
                maxLength={50}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="choose_a_username"
                className="w-full h-11 pl-8 pr-4 rounded-xl bg-[#F6F7F8] border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors"
              />
            </div>
            <p className="mt-1 text-[11px] text-gray-400">
              3–50 characters; letters, numbers, and underscores only.
            </p>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5"
            >
              Email <span className="text-red-500">*</span>
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-4 rounded-xl bg-[#F6F7F8] border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5"
            >
              Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full h-11 pl-4 pr-14 rounded-xl bg-[#F6F7F8] border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5"
            >
              Confirm Password <span className="text-red-500">*</span>
            </label>
            <input
              id="register-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full h-11 px-4 rounded-xl bg-[#F6F7F8] border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 mt-2 rounded-full bg-[#FF4500] hover:bg-[#e03d00] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors shadow-xs cursor-pointer"
          >
            {submitting ? "Creating account..." : "Continue"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          Already a redditor?{" "}
          <Link
            to="/login"
            className="font-semibold text-[#0079D3] hover:underline"
          >
            Log In
          </Link>
        </p>
      </div>
    </div>
  );
}
