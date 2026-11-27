import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import shopriteLogo from "../assets/Shoprite.webp";
import sparLogo from "../assets/spar.png";
import takealotLogo from "../assets/takealot.webp";
import woolworthsLogo from "../assets/woolworths.png";
import gameLogo from "../assets/game.png";
import makroLogo from "../assets/makro.png";
import foodloversLogo from "../assets/foodlovers.png";
import clicksLogo from "../assets/clicks.png";

const STORES = [
  {
    name: "Shoprite",
    logo: shopriteLogo,
    tag: "Groceries & Pantry",
    query: "Shoprite",
  },
  {
    name: "SPAR",
    logo: sparLogo,
    tag: "Neighbourhood Groceries",
    query: "SPAR",
  },
  {
    name: "Takealot",
    logo: takealotLogo,
    tag: "Online Marketplace",
    query: "Takealot",
  },
  {
    name: "Woolworths",
    logo: woolworthsLogo,
    tag: "Fresh Food & Essentials",
    query: "Woolworths",
  },
  {
    name: "Game",
    logo: gameLogo,
    tag: "Bulk, Home & Appliances",
    query: "Game",
  },
  {
    name: "Makro",
    logo: makroLogo,
    tag: "Wholesale & Groceries",
    query: "Makro",
  },
  {
    name: "Food Lover's Market",
    logo: foodloversLogo,
    tag: "Fresh Produce & Deli",
    query: "Food Lovers",
  },
  {
    name: "Clicks",
    logo: clicksLogo,
    tag: "Health, Care & Household",
    query: "Clicks",
  },
];

export default function StoreSlideshow({ autoPlayInterval = 3200 }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % STORES.length);
    }, autoPlayInterval);
    return () => clearInterval(timer);
  }, [paused, autoPlayInterval]);

  function handlePrev() {
    setActiveIndex((prev) => (prev - 1 + STORES.length) % STORES.length);
  }

  function handleNext() {
    setActiveIndex((prev) => (prev + 1) % STORES.length);
  }

  // Rotate list so activeIndex starts first on desktop/mobile rows
  const orderedStores = [
    ...STORES.slice(activeIndex),
    ...STORES.slice(0, activeIndex),
  ];

  return (
    <section
      aria-label="Supported retailers slideshow"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-200 p-5 sm:p-8 shadow-sm"
    >
      {/* Header + Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-kart">
            Connected Retailers
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-1">
            Supported Stores ({STORES.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Live prices compared across South African supermarkets, bulk stores, and online shops.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous store"
            className="h-9 w-9 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors"
          >
            &larr;
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next store"
            className="h-9 w-9 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors"
          >
            &rarr;
          </button>
        </div>
      </div>

      {/* Slideshow Track (shows 2 cards on mobile, 3 on tablet, 4 on desktop) */}
      <div className="overflow-hidden">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 transition-all duration-500">
          {orderedStores.slice(0, 4).map((store, idx) => {
            const isFeatured = idx === 0;
            return (
              <Link
                key={store.name}
                to={`/discover?q=${encodeURIComponent(store.query)}`}
                className={`group rounded-2xl border p-4 sm:p-5 flex flex-col items-center text-center transition-all duration-300 hover:-translate-y-0.5 ${
                  isFeatured
                    ? "border-kart/40 bg-kart-light/20 shadow-sm"
                    : "border-slate-200 bg-slate-50/60 hover:bg-white hover:shadow-md"
                }`}
              >
                <div className="h-16 sm:h-20 w-full rounded-xl bg-white border border-slate-100 p-3 flex items-center justify-center mb-3 overflow-hidden">
                  <img
                    src={store.logo}
                    alt={store.name}
                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                </div>

                <span className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-kart transition-colors">
                  {store.name}
                </span>
                <span className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5">
                  {store.tag}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Slide Dots */}
      <div className="flex items-center justify-center gap-1.5 mt-5">
        {STORES.map((store, i) => (
          <button
            key={store.name}
            type="button"
            onClick={() => setActiveIndex(i)}
            aria-label={`Show ${store.name}`}
            className={`h-2 rounded-full transition-all ${
              i === activeIndex ? "w-6 bg-kart" : "w-2 bg-slate-200 hover:bg-slate-300"
            }`}
          />
        ))}
      </div>
    </section>
  );
}