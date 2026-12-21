import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { io } from "socket.io-client";

function UserAvatar({ user, size = "w-8 h-8" }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatarUrl]);

  if (user?.avatarUrl && !imgError) {
    return (
      <img
        src={user.avatarUrl}
        alt={`u/${user.username}`}
        onError={() => setImgError(true)}
        className={`${size} rounded-full object-cover border border-gray-200 bg-gray-100`}
      />
    );
  }

  const initial = user?.username ? user.username[0].toUpperCase() : "U";
  return (
    <div
      className={`${size} rounded-full bg-[#FF4500] text-white font-bold text-sm flex items-center justify-center select-none`}
    >
      {initial}
    </div>
  );
}

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, "")
    : "http://localhost:5000");

export default function Navbar() {
  const { user, token, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [query, setQuery] = useState(() =>
    location.pathname === "/search" ? searchParams.get("q") || "" : ""
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);

  // 1. Clear the orange dot whenever the user opens /chat
  useEffect(() => {
    if (location.pathname.startsWith("/chat")) {
      setHasUnreadChat(false);
    }
  }, [location.pathname]);

  // 2. Listen globally for incoming messages when NOT on /chat
  useEffect(() => {
    if (!isAuthenticated || !token || !user?._id) {
      setHasUnreadChat(false);
      return undefined;
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socket.on("chat:message", (message) => {
      const getId = (val) =>
        val && typeof val === "object" ? val._id ?? val.id ?? val : val;

      const senderId = String(getId(message.senderId) ?? "");
      const receiverId = String(getId(message.receiverId) ?? "");
      const myId = String(user._id);

      // Show orange dot if someone else sent a message to me while I'm not on /chat
      if (
        receiverId === myId &&
        senderId !== myId &&
        !window.location.pathname.startsWith("/chat")
      ) {
        setHasUnreadChat(true);
      }
    });

    return () => {
      socket.off("chat:message");
      socket.disconnect();
    };
  }, [isAuthenticated, token, user?._id]);
  

  // Clear the orange dot automatically whenever the user opens /chat
  useEffect(() => {
    if (location.pathname.startsWith("/chat")) {
      setHasUnreadChat(false);
    }
  }, [location.pathname]);

  // Listen for incoming messages from Subteam 3's socket/chat page
  useEffect(() => {
    const handleNewMessage = (event) => {
      // Only show dot if the user is NOT currently viewing /chat
      if (!location.pathname.startsWith("/chat")) {
        const senderId = event?.detail?.senderId;
        if (!senderId || String(senderId) !== String(user?._id)) {
          setHasUnreadChat(true);
        }
      }
    };

    window.addEventListener("chat:new-message", handleNewMessage);
    return () => window.removeEventListener("chat:new-message", handleNewMessage);
  }, [location.pathname, user?._id]);
  const menuRef = useRef(null);

  useEffect(() => {
    if (location.pathname === "/search") {
      setQuery(searchParams.get("q") || "");
    }
  }, [location.pathname, searchParams]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 h-14 bg-white border-b border-gray-200 px-3 sm:px-5 flex items-center justify-between gap-3">
      {/* Left: Reddit Logo */}
      <Link
        to="/"
        className="flex items-center gap-2 shrink-0 group focus:outline-none"
      >
        <div className="w-8 h-8 rounded-full bg-[#FF4500] flex items-center justify-center shadow-xs group-hover:bg-[#e03d00] transition-colors">
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-white fill-current"
            aria-hidden="true"
          >
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5.8 11.33c.04.22.06.45.06.68 0 2.74-3.19 4.97-7.13 4.97-3.94 0-7.13-2.23-7.13-4.97 0-.23.02-.46.06-.68-.59-.27-.99-.87-.99-1.56 0-.95.77-1.71 1.71-1.71.46 0 .88.18 1.19.48 1.18-.85 2.8-1.4 4.61-1.46l.87-4.09c.06-.28.33-.46.61-.4l2.85.61c.3-.6.92-1.01 1.64-1.01 1.01 0 1.83.82 1.83 1.83s-.82 1.83-1.83 1.83c-.98 0-1.78-.77-1.83-1.74l-2.37-.51-.73 3.47c1.77.08 3.36.62 4.52 1.46.31-.3.73-.48 1.19-.48.95 0 1.71.77 1.71 1.71 0 .69-.4 1.29-.91 1.57zM9.25 12c-.69 0-1.25.56-1.25 1.25s.56 1.25 1.25 1.25 1.25-.56 1.25-1.25S9.94 12 9.25 12zm5.5 0c-.69 0-1.25.56-1.25 1.25s.56 1.25 1.25 1.25 1.25-.56 1.25-1.25S15.44 12 14.75 12zm-5.12 3.85c-.18-.18-.18-.47 0-.65.18-.18.47-.18.65 0 .62.62 1.72.84 2.72.84s2.1-.22 2.72-.84c.18-.18.47-.18.65 0 .18.18.18.47 0 .65-.83.83-2.16 1.11-3.37 1.11s-2.54-.28-3.37-1.11z" />
          </svg>
        </div>
        <span className="hidden sm:inline text-xl font-extrabold tracking-tight text-gray-900">
          reddit
        </span>
      </Link>

      {/* Center: Global Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex-1 max-w-xl mx-auto"
        role="search"
      >
        <div className="relative flex items-center">
          <svg
            className="w-4 h-4 text-gray-500 absolute left-3.5 pointer-events-none"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Reddit"
            aria-label="Search Reddit"
            maxLength={300}
            className="w-full h-10 pl-10 pr-9 rounded-full bg-[#EAEDEF] hover:bg-[#E2E7E9] focus:bg-white text-sm text-gray-900 placeholder-gray-500 border border-transparent focus:border-blue-500 focus:outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-3 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          )}
        </div>
      </form>

      {/* Right: Auth Actions or User Menu */}
      <div className="flex items-center gap-2 shrink-0">
        {isAuthenticated ? (
          <>
            <Link
              to="/submit"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 4v16m8-8H4"
                />
              </svg>
              <span>Create</span>
            </Link>

            <Link
              to="/chat"
              title="Chat"
              aria-label={hasUnreadChat ? "Chat (new messages)" : "Chat"}
              onClick={() => setHasUnreadChat(false)}
              className="relative p-2 rounded-full text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>

              {hasUnreadChat && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#FF4500] ring-2 ring-white"
                />
              )}
            </Link>

            {/* Profile Dropdown */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-transparent hover:border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <div className="relative">
                  <UserAvatar user={user} size="w-8 h-8" />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-green-500 ring-2 ring-white" />
                </div>
                <span className="hidden sm:block text-xs font-semibold text-gray-800 max-w-[110px] truncate">
                  u/{user?.username}
                </span>
                <svg
                  className="w-4 h-4 text-gray-500"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 z-50">
                  <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-2.5">
                    <UserAvatar user={user} size="w-9 h-9" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        u/{user?.username}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {user?.email}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={`/u/${user?.username}`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <svg
                      className="w-4 h-4 text-gray-500"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                    <span>View Profile</span>
                  </Link>

                  <Link
                    to="/communities/create"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <svg
                      className="w-4 h-4 text-gray-500"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 4v16m8-8H4"
                      />
                    </svg>
                    <span>Create a Community</span>
                  </Link>

                  <Link
                    to="/submit"
                    onClick={() => setMenuOpen(false)}
                    className="flex md:hidden items-center gap-2.5 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <svg
                      className="w-4 h-4 text-gray-500"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      />
                    </svg>
                    <span>Create Post</span>
                  </Link>

                  <div className="border-t border-gray-100 mt-1 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                        />
                      </svg>
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <Link
              to="/register"
              className="hidden sm:inline-flex items-center justify-center px-4 h-9 rounded-full text-sm font-semibold text-gray-800 bg-[#EAEDEF] hover:bg-[#DCE1E5] transition-colors"
            >
              Sign Up
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center px-5 h-9 rounded-full text-sm font-semibold text-white bg-[#FF4500] hover:bg-[#e03d00] transition-colors shadow-xs"
            >
              Log In
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
