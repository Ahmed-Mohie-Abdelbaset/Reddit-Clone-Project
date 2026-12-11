import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/layout/Navbar";
import { AuthProvider, useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import ProfilePage from "./pages/ProfilePage";
import RegisterPage from "./pages/RegisterPage";
import SearchResultsPage from "./pages/SearchResultsPage";

/**
 * Reusable route guard for pages that require a logged-in user
 * (e.g., CreateCommunityPage, CreatePostPage, ChatPage).
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6] flex items-center justify-center">
        <div className="text-sm font-semibold text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

/**
 * Temporary placeholder until teammates swap in their completed page components
 * (prevents Vite import errors while other subteams' page files are 0 bytes).
 */
function RoutePlaceholder({ title, subtitle }) {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#DAE0E6] flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow-xs border border-gray-200 p-8 max-w-lg w-full text-center">
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-[#FF4500] mb-3">
          Reddit Clone
        </span>
        <h1 className="text-xl font-bold text-gray-900">{title}</h1>
        <p className="mt-2 text-sm text-gray-600">{subtitle}</p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {isAuthenticated ? (
            <>
              <Link
                to={`/u/${user.username}`}
                className="px-4 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold flex items-center"
              >
                My Profile (u/{user.username})
              </Link>
              <Link
                to="/search?q=a"
                className="px-4 h-9 rounded-full bg-[#EAEDEF] hover:bg-[#DCE1E5] text-gray-800 text-xs font-bold flex items-center"
              >
                Search Users
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-5 h-9 rounded-full bg-[#FF4500] hover:bg-[#e03d00] text-white text-xs font-bold flex items-center"
              >
                Log In
              </Link>
              <Link
                to="/register"
                className="px-5 h-9 rounded-full bg-[#EAEDEF] hover:bg-[#DCE1E5] text-gray-800 text-xs font-bold flex items-center"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-[#DAE0E6] text-gray-900">
          <Navbar />

          <Routes>
            {/* Auth & User routes (Implemented) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/u/:username" element={<ProfilePage />} />
            <Route path="/user/:username" element={<ProfilePage />} />
            <Route path="/search" element={<SearchResultsPage />} />

            {/* Community routes — swap with CommunityPage & CreateCommunityPage */}
            <Route
              path="/r/:name"
              element={
                <RoutePlaceholder
                  title="Community Page (r/:name)"
                  subtitle="Ready for Community teammate to mount <CommunityPage />."
                />
              }
            />
            <Route
              path="/communities/create"
              element={
                <ProtectedRoute>
                  <RoutePlaceholder
                    title="Create a Community"
                    subtitle="Ready for Community teammate to mount <CreateCommunityPage />."
                  />
                </ProtectedRoute>
              }
            />

            {/* Feed, Post & Chat routes — swap as Subteams 2 & 3 finish their pages */}
            <Route
              path="/"
              element={
                <RoutePlaceholder
                  title="Home Feed"
                  subtitle="Auth, User Profiles, and People Search are live! Use the top bar to log in, edit your profile, or search users."
                />
              }
            />
            <Route
              path="/submit"
              element={
                <ProtectedRoute>
                  <RoutePlaceholder
                    title="Create Post"
                    subtitle="Pending <CreatePostPage /> from Posts subteam."
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/posts/:id"
              element={
                <RoutePlaceholder
                  title="Post Detail"
                  subtitle="Pending <PostDetailPage /> from Posts & Comments subteam."
                />
              }
            />
            <Route
              path="/chat"
              element={
                <ProtectedRoute>
                  <RoutePlaceholder
                    title="Reddit Chat"
                    subtitle="Pending <ChatPage /> from Chat subteam."
                  />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
