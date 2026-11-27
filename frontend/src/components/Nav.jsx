import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import SearchBar from "./SearchBar";
import cartGif from "../assets/shopping-cart.gif";

const API_BASE_URL =
  import.meta.env.VITE_KART_API_BASE_URL || "http://localhost:8000";

const LINKS = [
  { href: "/discover", label: "Discover" },
  { href: "/compare", label: "Compare" },
  { href: "/deals", label: "Deals" },
  { href: "/stores", label: "Stores" },
  { href: "/tracker", label: "Price Tracker" },
];

function readCartCountFromStorage(fallbackCount = 0) {
  try {
    const rawCart =
      localStorage.getItem("kart_items") ||
      localStorage.getItem("kart_cart") ||
      localStorage.getItem("cart_items");

    if (!rawCart) return Number(fallbackCount) || 0;

    const parsed = JSON.parse(rawCart);
    if (Array.isArray(parsed)) {
      return parsed.reduce((total, item) => {
        const qty = Number(item?.quantity ?? item?.qty ?? 1);
        return total + (Number.isNaN(qty) ? 1 : qty);
      }, 0);
    }

    if (parsed && Array.isArray(parsed.items)) {
      return parsed.items.reduce((total, item) => {
        const qty = Number(item?.quantity ?? item?.qty ?? 1);
        return total + (Number.isNaN(qty) ? 1 : qty);
      }, 0);
    }

    return Number(fallbackCount) || 0;
  } catch {
    return Number(fallbackCount) || 0;
  }
}

export default function Nav({ kartCount = 0 }) {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("kart_user"));
    } catch {
      return null;
    }
  });

  const [liveCartCount, setLiveCartCount] = useState(() =>
    Math.max(Number(kartCount) || 0, readCartCountFromStorage(kartCount))
  );

  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const syncState = () => {
      try {
        setUser(JSON.parse(localStorage.getItem("kart_user")));
      } catch {
        setUser(null);
      }
      setLiveCartCount(readCartCountFromStorage(kartCount));
    };

    syncState();
    window.addEventListener("storage", syncState);
    window.addEventListener("kart-updated", syncState);

    return () => {
      window.removeEventListener("storage", syncState);
      window.removeEventListener("kart-updated", syncState);
    };
  }, [path, kartCount]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      const csrfRes = await fetch(`${API_BASE_URL}/api/csrf/`, {
        credentials: "include",
      });

      if (!csrfRes.ok) throw new Error("Could not retrieve security token.");
      const csrfData = await csrfRes.json();

      const logoutRes = await fetch(`${API_BASE_URL}/api/logout/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfData.csrfToken,
        },
        credentials: "include",
      });

      if (!logoutRes.ok) throw new Error("Could not log out. Please try again.");

      localStorage.removeItem("kart_user");
      setUser(null);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Logout error:", error);
      alert(error.message);
    } finally {
      setLoggingOut(false);
    }
  };

  const displayedCount = Math.max(Number(kartCount) || 0, liveCartCount);

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-slate-200 shadow-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 sm:h-20 items-center gap-4 sm:gap-6">
          {/* Logo */}
          <div
            onClick={() => navigate("/")}
            className="flex items-center gap-2.5 shrink-0 group cursor-pointer"
            aria-label="KART home"
          >
            <img
              src={cartGif}
              alt="KART Logo"
              className="h-10 w-10 object-contain group-hover:scale-110 transition-transform duration-300"
            />
            <span className="text-xl font-extrabold tracking-tight text-slate-900 hidden sm:inline">
              KART
            </span>
          </div>

          {/* Desktop Search */}
          <div className="flex-1 max-w-2xl hidden md:block">
            <SearchBar />
          </div>

          {/* Desktop Navigation */}
          <nav
            className="hidden xl:flex items-center gap-1 text-sm font-medium"
            aria-label="Primary"
          >
            {LINKS.map((link) => {
              const isActive = path === link.href;
              return (
                <button
                  key={link.href}
                  onClick={() => navigate(link.href)}
                  className={`px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                    isActive
                      ? "bg-kart-light text-kart-dark font-semibold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Action Icons */}
          <div className="flex items-center gap-2 sm:gap-4 ml-auto">
            {/* Cart Icon */}
            <button
              onClick={() => navigate("/cart")}
              className="relative p-2.5 rounded-full hover:bg-slate-100 text-slate-600 transition-colors group cursor-pointer"
              aria-label="My KART"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-6 h-6 group-hover:text-kart transition-colors"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
                />
              </svg>

              {/* RED BADGE (Only shows if logged in) */}
              {user && (
                <span className="absolute top-0 right-0 bg-red-500 text-white text-[11px] font-bold leading-none rounded-full h-5 w-5 flex items-center justify-center border-2 border-white shadow-sm">
                  {displayedCount > 99 ? "99+" : displayedCount}
                </span>
              )}
            </button>

            {/* Notifications */}
            <button
              onClick={() => navigate("/notifications")}
              className="relative p-2.5 rounded-full hover:bg-slate-100 text-slate-600 transition-colors group cursor-pointer"
              aria-label="Notifications"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-6 h-6 group-hover:text-kart transition-colors"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
                />
              </svg>
            </button>

            {/* Login / Logout */}
            {user ? (
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-all active:scale-95 cursor-pointer disabled:opacity-60"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            ) : (
              <button
                onClick={() => navigate("/login")}
                className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md transition-all active:scale-95 cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Search */}
      <div className="md:hidden px-4 pb-4">
        <SearchBar />
      </div>
    </header>
  );
}