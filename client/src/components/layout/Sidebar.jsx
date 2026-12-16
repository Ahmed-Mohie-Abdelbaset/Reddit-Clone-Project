import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

/**
 * joinedCommunities can contain populated objects ({ _id, name }) or raw id
 * strings. Normalize both into { id, name } and drop empty entries.
 */
function normalizeJoined(list) {
  if (!Array.isArray(list)) return [];

  const seen = new Set();
  const result = [];

  for (const entry of list) {
    let id = "";
    let name = "";

    if (entry && typeof entry === "object") {
      id = entry._id ? String(entry._id) : "";
      name = entry.name ? String(entry.name) : id;
    } else if (entry) {
      id = String(entry);
      name = String(entry);
    }

    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, name });
  }

  return result;
}

const rowClasses = (active) =>
  `flex h-10 items-center gap-2.5 rounded-lg px-3 transition-colors ${
    active ? "bg-[#E5EBEE]" : "hover:bg-[#E5EBEE]"
  }`;

const iconClasses =
  "grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#F2F4F5] text-[#5C6C74]";

export default function Sidebar() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // Close the mobile slide-over whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const joined = useMemo(
    () => normalizeJoined(user?.joinedCommunities),
    [user]
  );

  const currentCommunity =
    location.pathname.match(/^\/r\/([^/]+)/i)?.[1]?.toLowerCase() || null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open communities menu"
        className="fixed bottom-5 left-4 z-30 grid h-11 w-11 place-items-center rounded-full border border-[#E5EBEE] bg-white text-[#181C1F] shadow-lg md:hidden"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Communities sidebar"
        className={`fixed left-0 top-14 z-50 h-[calc(100vh-3.5rem)] w-[270px] shrink-0 self-start overflow-y-auto border-r border-[#E5EBEE] bg-white p-3 transition-transform duration-200 md:sticky md:z-auto md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <nav className="flex flex-col">
          <Link to="/" className={rowClasses(location.pathname === "/")} aria-current={location.pathname === "/" ? "page" : undefined}>
            <span className={iconClasses} aria-hidden="true">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-10.5Z" />
              </svg>
            </span>
            <span className="truncate text-sm font-medium">Home</span>
          </Link>

          <Link
            to="/communities/create"
            className={rowClasses(location.pathname === "/communities/create")}
            aria-current={location.pathname === "/communities/create" ? "page" : undefined}
          >
            <span className={iconClasses} aria-hidden="true">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <span className="truncate text-sm font-medium">Create a community</span>
          </Link>

          <h2 className="mt-3 border-t border-[#E5EBEE] pb-2 pt-4 text-xs font-medium text-[#5C6C74] px-3">
            Communities
          </h2>

          {joined.length === 0 ? (
            <p className="px-3 py-1 text-xs text-[#5C6C74]">
              Communities you join will appear here.
            </p>
          ) : (
            joined.map((community) => {
              const active =
                currentCommunity === community.name.toLowerCase();
              return (
                <Link
                  key={community.id}
                  to={`/r/${community.name}`}
                  className={rowClasses(active)}
                  aria-current={active ? "page" : undefined}
                  title={`r/${community.name}`}
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#0045AC] text-[11px] font-bold text-white">
                    r/
                  </span>
                  <span className="truncate text-sm font-medium">
                    r/{community.name}
                  </span>
                </Link>
              );
            })
          )}
        </nav>
      </aside>
    </>
  );
}
