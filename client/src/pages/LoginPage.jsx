import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getFriendlyErrorMessage } from "../utils/errorMessage";

export default function LoginPage() {
  const { login, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState(
    () => location.state?.email || location.state?.username || ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || "/";

  if (!authLoading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setError("Please enter your email or username and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login({ identifier: trimmedIdentifier, password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        getFriendlyErrorMessage(err, "Invalid email, username, or password.")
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
          <h1 className="text-2xl font-bold text-gray-900">Log In</h1>
          <p className="mt-1.5 text-xs text-gray-500 max-w-xs">
            By continuing, you agree to join communities, upvote posts, and take
            part in discussions.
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
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-identifier"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5"
            >
              Email or username <span className="text-red-500">*</span>
            </label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com or username"
              className="w-full h-11 px-4 rounded-xl bg-[#F6F7F8] border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1.5"
            >
              Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 mt-2 rounded-full bg-[#FF4500] hover:bg-[#e03d00] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors shadow-xs cursor-pointer"
          >
            {submitting ? "Logging in..." : "Log In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-600">
          New to Reddit?{" "}
          <Link
            to="/register"
            className="font-semibold text-[#0079D3] hover:underline"
          >
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}
