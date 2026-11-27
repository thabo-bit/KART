
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { CardSkeleton, StatSkeleton } from "../components/Skeleton";

import shopriteLogo from "../assets/Shoprite.webp";
import sparLogo from "../assets/spar.png";
import takealotLogo from "../assets/takealot.webp";
import woolworthsLogo from "../assets/woolworths.png";
import gameLogo from "../assets/game.png";
import makroLogo from "../assets/makro.png";
import foodloversLogo from "../assets/foodlovers.png";
import clicksLogo from "../assets/clicks.png";

const API_BASE_URL =
  import.meta.env.VITE_KART_API_BASE_URL || "http://127.0.0.1:8000";

const STORES = [
  { name: "Shoprite", logo: shopriteLogo, tag: "Groceries & Pantry", query: "Shoprite" },
  { name: "SPAR", logo: sparLogo, tag: "Neighbourhood Groceries", query: "SPAR" },
  { name: "Takealot", logo: takealotLogo, tag: "Online Marketplace", query: "Takealot" },
  { name: "Woolworths", logo: woolworthsLogo, tag: "Fresh Food & Essentials", query: "Woolworths" },
  { name: "Game", logo: gameLogo, tag: "Bulk, Home & Appliances", query: "Game" },
  { name: "Makro", logo: makroLogo, tag: "Wholesale & Groceries", query: "Makro" },
  { name: "Food Lover's Market", logo: foodloversLogo, tag: "Fresh Produce & Deli", query: "Food Lovers" },
  { name: "Clicks", logo: clicksLogo, tag: "Health, Care & Household", query: "Clicks" },
];

const HOW_IT_WORKS = [
  {
    n: "01",
    title: "Search once",
    body: "Type a product, brand or model number.",
  },
  {
    n: "02",
    title: "Compare instantly",
    body: "See prices from supported retailers side-by-side.",
  },
  {
    n: "03",
    title: "Buy smart",
    body: "Find the best prices and save on your shopping.",
  },
];

function normalizeProduct(item) {
  const price = Number(item.current_price || 0);

  const previousPrice =
    item.previous_price != null
      ? Number(item.previous_price)
      : null;

  const discount =
    previousPrice && previousPrice > price && price > 0
      ? Math.round(
          ((previousPrice - price) / previousPrice) * 100
        )
      : 0;

  return {
    id: item.id,
    product_id: item.id,
    name: item.product_name || item.name || "Unknown Product",
    image_url: item.image_url || "",
    price,
    previous_price: previousPrice,
    discount,
    retailer: item.retailer_name || "Unknown retailer",
    category: item.category || "General",
    in_stock:
      item.stock_status === "in_stock" ||
      item.stock_status === "limited",
    url: item.product_url || "",
  };
}

async function fetchHomeProducts() {
  const response = await fetch(`${API_BASE_URL}/api/products/`);

  if (!response.ok) {
    throw new Error(
      `Unable to load products (${response.status})`
    );
  }

  const result = await response.json();

  const items = Array.isArray(result)
    ? result
    : result.results || [];

  return items
    .map(normalizeProduct)
    .filter((product) => product.price > 0);
}

// Randomly shuffle products using Fisher-Yates.
function shuffleProducts(items) {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ];
  }

  return shuffled;
}

export default function Home() {
  const [products, setProducts] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  // Fetch products from the database.
  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        setLoading(true);
        setApiError("");

        const items = await fetchHomeProducts();

        if (active) {
          setProducts(items);
        }
      } catch (error) {
        console.error("Home page product loading error:", error);

        if (active) {
          setApiError(
            "We couldn't load products. Please check your connection and try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProducts();

    return () => {
      active = false;
    };
  }, []);

  // Calculate statistics using database products.
  const stats = useMemo(() => {
    const retailers = new Set(
      products
        .map((product) => product.retailer)
        .filter(Boolean)
    );

    const discountedProducts = products.filter(
      (product) =>
        product.previous_price &&
        product.previous_price > product.price
    );

    const averageSaving =
      discountedProducts.length > 0
        ? Math.round(
            discountedProducts.reduce(
              (total, product) =>
                total +
                (product.previous_price - product.price),
              0
            ) / discountedProducts.length
          )
        : 0;

    return {
      retailer_count: retailers.size,
      product_count: products.length,
      live_price_count: products.filter(
        (product) => product.price > 0
      ).length,
      avg_saving: averageSaving,
    };
  }, [products]);

  // Select four random products and refresh every 15 seconds.
  useEffect(() => {
    if (products.length === 0) {
      setRecommended([]);
      return;
    }

    function selectRandomProducts(previous = []) {
      const shuffled = shuffleProducts(products);
      const next = shuffled.slice(0, 4);

      // Avoid showing exactly the same four products again.
      if (products.length > 4 && previous.length === 4) {
        const previousIds = new Set(
          previous.map((product) => product.id)
        );

        const sameProducts = next.every((product) =>
          previousIds.has(product.id)
        );

        if (sameProducts) {
          const replacement = shuffled.find(
            (product) => !previousIds.has(product.id)
          );

          if (replacement) {
            next[0] = replacement;
          }
        }
      }

      return next;
    }

    // Show random products immediately.
    setRecommended(selectRandomProducts());

    // Shuffle again every 15 seconds.
    const interval = setInterval(() => {
      setRecommended((current) =>
        selectRandomProducts(current)
      );
    }, 15000);

    return () => clearInterval(interval);
  }, [products]);

  // Random trending products from the database.
  const trending = useMemo(() => {
    return products
      .slice(0, 4)
      .map((product) => product.name);
  }, [products]);

  return (
    <div className="pb-10 sm:pb-12">

      {/* Hero section */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-[2rem] bg-slate-900 text-white p-6 sm:p-10 md:p-16 mb-8 sm:mb-12 shadow-xl sm:shadow-2xl">

        <div className="absolute inset-0 bg-gradient-to-br from-kart via-kart-dark to-slate-900 opacity-90" />

        <div className="absolute -top-24 -right-24 w-72 sm:w-96 h-72 sm:h-96 bg-white/10 rounded-full blur-3xl pointer-events-none" />

        <div className="absolute bottom-0 left-6 sm:left-10 w-56 sm:w-72 h-56 sm:h-72 bg-kart-light/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl">

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-3 sm:mb-4 drop-shadow-sm leading-[1.1]">
            Search once. <br className="hidden sm:block" />

            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-kart-light">
              Compare every retailer.
            </span>
          </h1>

          <p className="text-slate-200 text-base sm:text-lg md:text-xl mb-6 sm:mb-8 max-w-2xl font-medium leading-relaxed">
            KART pulls product prices from supported South African
            retailers so you can find the best prices.
          </p>

          {loading ? (
            <div className="flex flex-wrap gap-2">
              <div className="h-8 sm:h-9 w-28 sm:w-32 rounded-full bg-white/20 animate-pulse" />
              <div className="h-8 sm:h-9 w-20 sm:w-24 rounded-full bg-white/20 animate-pulse" />
              <div className="h-8 sm:h-9 w-24 sm:w-28 rounded-full bg-white/20 animate-pulse" />
            </div>
          ) : (
            trending.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm">

                <span className="w-full sm:w-auto text-slate-300 font-medium mb-1 sm:mb-0 sm:mr-1">
                  Trending:
                </span>

                {trending.map((term, index) => (
                  <Link
                    key={`${term}-${index}`}
                    to={`/discover?q=${encodeURIComponent(term)}`}
                    className="rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/10 px-3 sm:px-4 py-1 sm:py-1.5 transition-all text-white font-medium hover:scale-105"
                  >
                    {term}
                  </Link>
                ))}

              </div>
            )
          )}

        </div>
      </section>

      {/* Database statistics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 mb-10 sm:mb-16">

        {loading
          ? Array.from({ length: 4 }).map((_, index) => (
              <StatSkeleton key={index} />
            ))
          : [
              {
                v: stats.retailer_count,
                label: "Retailers",
                icon: "🏪",
              },
              {
                v: stats.product_count.toLocaleString(),
                label: "Products",
                icon: "📦",
              },
              {
                v: stats.live_price_count.toLocaleString(),
                label: "Live prices",
                icon: "⚡",
              },
              {
                v: `R${stats.avg_saving.toLocaleString()}`,
                label: "Avg. saving",
                icon: "📉",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="min-w-0 bg-white rounded-2xl border border-slate-100 p-4 sm:p-6 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.05)] flex items-center gap-3.5 sm:gap-4 hover:-translate-y-1 transition-transform duration-300"
              >

                <div className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 rounded-full bg-slate-50 flex items-center justify-center text-lg sm:text-xl shadow-inner">
                  {stat.icon}
                </div>

                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 mb-0.5 truncate">
                    {stat.v}
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wide truncate">
                    {stat.label}
                  </div>
                </div>

              </div>
            ))}
      </section>

      {/* Popular products */}
      <section className="mb-12 sm:mb-20">

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5 sm:mb-6">

          <div className="min-w-0">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Popular Right Now
            </h2>

            <p className="text-sm sm:text-base text-slate-500 mt-1 font-medium">
              Discover products from our database.
            </p>
          </div>

          <Link
            to="/discover"
            className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-kart hover:text-kart-dark transition-colors bg-kart-light/50 hover:bg-kart-light px-3.5 sm:px-4 py-2 rounded-full"
          >
            Explore <span aria-hidden="true">&rarr;</span>
          </Link>

        </div>

        {apiError ? (
          <div className="rounded-2xl bg-red-50 border border-red-100 p-6 text-center">
            <p className="text-sm font-medium text-red-600">
              {apiError}
            </p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 text-sm font-bold text-red-700 hover:underline"
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {Array.from({ length: 4 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : recommended.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {recommended.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-100 p-8 text-center">

            <div className="text-4xl mb-3">📦</div>

            <h3 className="font-bold text-lg text-slate-900">
              No products available yet
            </h3>

            <p className="text-sm text-slate-500 mt-1">
              Products will appear here once they are added to the database.
            </p>

            <Link
              to="/discover"
              className="inline-block mt-4 text-sm font-bold text-kart hover:underline"
            >
              Discover products
            </Link>

          </div>
        )}

      </section>

      {/* How it works */}
      <section className="relative rounded-2xl sm:rounded-[2rem] bg-slate-900 overflow-hidden p-6 sm:p-10 lg:p-12 mb-12 sm:mb-16">

        <div className="absolute inset-0 bg-gradient-to-tl from-kart-dark to-slate-900 opacity-95" />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 text-white">

          {HOW_IT_WORKS.map((step) => (
            <div key={step.n} className="min-w-0 flex flex-col">

              <div className="text-kart-light font-extrabold text-3xl sm:text-4xl mb-2 sm:mb-4 opacity-50">
                {step.n}
              </div>

              <h3 className="font-bold text-lg sm:text-xl mb-1.5 sm:mb-2">
                {step.title}
              </h3>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {step.body}
              </p>

            </div>
          ))}

        </div>
      </section>

      {/* Supported retailers */}
      <section
        aria-label="Supported retailers slideshow"
        className="bg-white rounded-2xl sm:rounded-[2rem] py-6 sm:py-8 shadow-sm overflow-hidden"
      >

        <style>{`
          @keyframes kart-auto-slide {
            0% {
              transform: translateX(0);
            }

            100% {
              transform: translateX(-50%);
            }
          }

          .kart-auto-track {
            display: flex;
            width: max-content;
            animation: kart-auto-slide 24s linear infinite;
          }

          .kart-auto-wrap:hover .kart-auto-track {
            animation-play-state: paused;
          }

          @media (prefers-reduced-motion: reduce) {
            .kart-auto-track {
              animation: none;
            }
          }
        `}</style>

        <div className="px-5 sm:px-8 mb-5">

          <span className="text-xs font-bold uppercase tracking-widest text-kart">
            Connected Retailers
          </span>

          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            Supported Stores ({STORES.length})
          </h2>

          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Compare products across South African supermarkets,
            bulk stores, and online shops.
          </p>

        </div>

        <div className="kart-auto-wrap relative overflow-hidden">

          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-20 bg-gradient-to-r from-white to-transparent" />

          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-20 bg-gradient-to-l from-white to-transparent" />

          <div className="kart-auto-track">

            {[...STORES, ...STORES].map((store, index) => (
              <Link
                key={`${store.name}-${index}`}
                to={`/discover?q=${encodeURIComponent(store.query)}`}
                className="group mx-2 sm:mx-3 w-44 sm:w-52 shrink-0 rounded-2xl bg-slate-50/80 hover:bg-white hover:shadow-md p-4 flex flex-col items-center text-center transition-all duration-300"
              >

                <div className="h-16 sm:h-20 w-full rounded-xl bg-white p-3 flex items-center justify-center mb-3 overflow-hidden">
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

                <span className="text-[11px] sm:text-xs font-medium text-slate-500 mt-0.5 line-clamp-1">
                  {store.tag}
                </span>

              </Link>
            ))}

          </div>
        </div>
      </section>

    </div>
  );
}
