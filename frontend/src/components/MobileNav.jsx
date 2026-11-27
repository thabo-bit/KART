import { useNavigate, useLocation } from "react-router-dom";
import homeIcon from "../assets/home.png";
import discoverIcon from "../assets/discover.png";
import userIcon from "../assets/user.png";

const ITEMS = [
  {
    href: "/",
    label: "Home",
    imgSrc: homeIcon,
  },
  {
    href: "/discover",
    label: "Discover",
    imgSrc: discoverIcon,
  },
  {
    href: "/compare",
    label: "Compare",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M3 12h18M3 18h18" />
      </svg>
    ),
  },
  {
    href: "/cart",
    label: "My KART",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
      </svg>
    ),
  },
  {
    href: "/account",
    label: "Account",
    imgSrc: userIcon,
  },
];

export default function MobileNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;

  return (
    <nav
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 safe-bottom"
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-5 text-[11px] font-medium">
        {ITEMS.map((it) => {
          const isActive = path === it.href;
          return (
            <button
              key={it.href}
              onClick={() => navigate(it.href)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 transition-colors cursor-pointer ${
                isActive ? "text-kart font-semibold" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {it.imgSrc ? (
                <img
                  src={it.imgSrc}
                  alt={it.label}
                  className={`w-5 h-5 object-contain transition-opacity ${
                    isActive ? "opacity-100" : "opacity-65"
                  }`}
                />
              ) : (
                it.icon
              )}
              <span>{it.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}