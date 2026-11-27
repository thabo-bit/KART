import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { CardSkeleton } from "../components/Skeleton";

const API_BASE_URL =
  import.meta.env.VITE_KART_API_BASE_URL || "http://127.0.0.1:8000";

const CATEGORIES = [
  "All",
  "Grains & Pasta",
  "Meat & Poultry",
  "Pantry & Sauces",
  "Dairy & Eggs",
  "Beverages",
  "Electronics & Gaming",
];

const RETAILERS = ["Pick n Pay", "Checkers", "Shoprite", "Woolworths", "Makro"];

const STORE_CODE_MAP = {
  "Pick n Pay": "pnp",
  Checkers: "checkers",
  Shoprite: "shoprite",
  Woolworths: "woolworths",
  Makro: "makro",
};

const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "cheapest", label: "Cheapest price" },
  { value: "discount", label: "Biggest discount" },
  { value: "value", label: "Best value" },
  { value: "nearest", label: "Nearest store" },
];

function inferCategory(name = "", fallback = "Pantry & Sauces") {
  const lower = name.toLowerCase();
  if (
    lower.includes("rice") ||
    lower.includes("maize") ||
    lower.includes("spaghetti") ||
    lower.includes("macaroni") ||
    lower.includes("oats") ||
    lower.includes("flour") ||
    lower.includes("beans") ||
    lower.includes("corn flakes")
  ) {
    return "Grains & Pasta";
  }
  if (
    lower.includes("chicken") ||
    lower.includes("beef") ||
    lower.includes("pork") ||
    lower.includes("braai") ||
    lower.includes("pilchard")
  ) {
    return "Meat & Poultry";
  }
  if (
    lower.includes("milk") ||
    lower.includes("egg") ||
    lower.includes("cheese") ||
    lower.includes("yoghurt") ||
    lower.includes("butter")
  ) {
    return "Dairy & Eggs";
  }
  if (
    lower.includes("cola") ||
    lower.includes("juice") ||
    lower.includes("water") ||
    lower.includes("coffee") ||
    lower.includes("tea") ||
    lower.includes("drink")
  ) {
    return "Beverages";
  }
  if (
    lower.includes("playstation") ||
    lower.includes("ps5") ||
    lower.includes("tv") ||
    lower.includes("console") ||
    lower.includes("electronics")
  ) {
    return "Electronics & Gaming";
  }
  return fallback;
}

function seededOrderItems(list, seed) {
  const copy = [...list];
  let state = (seed * 1664525 + 1013904223) % 4294967296;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function fetchGroceryFromApi({ searchTerm, storeParam }) {
  const params = new URLSearchParams();

  if (searchTerm.trim()) {
    params.set("search", searchTerm.trim());
  }

  if (storeParam && storeParam !== "all") {
    params.set("retailer", storeParam.toUpperCase());
  }

  const response = await fetch(
    `${API_BASE_URL}/api/products/?${params.toString()}`,
    {
      headers: {
        Accept: "application/json",
      },
    }
  );

  if (!response.ok) {
    throw new Error(`KART API error: ${response.status}`);
  }

  const items = await response.json();
  const dataArray = Array.isArray(items) ? items : items.results || [];

  return dataArray.map((item) => {
    const price = Number(item.current_price || 0);
    const previousPrice =
      item.previous_price != null ? Number(item.previous_price) : null;
    const isOnSpecial = Boolean(
      item.is_on_special || (previousPrice && previousPrice > price)
    );
    const discount =
      previousPrice && previousPrice > price
        ? Math.round(((previousPrice - price) / previousPrice) * 100)
        : 0;

    const name = item.product_name || item.name || "Unknown Product";

    return {
      id: item.id,
      name,
      category: inferCategory(name, item.category || "Pantry & Sauces"),
      image_url: item.image_url || "",
      price,
      previous_price: previousPrice,
      discount,
      is_on_special: isOnSpecial,
      retailer: item.retailer_name || "Makro",
      distance_km: null,
      unit_label: "",
      promotions: isOnSpecial ? ["Special"] : [],
      in_stock:
        item.stock_status === "in_stock" || item.stock_status === "limited",
      url: item.product_url || "",
    };
  });
}

export default function Discover() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [isScraping, setIsScraping] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(1);

  const [category, setCategory] = useState("All");
  const [selectedRetailers, setSelectedRetailers] = useState([]);
  const [maxPrice, setMaxPrice] = useState(50000);
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [sortBy, setSortBy] = useState("recommended");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setQuery(searchParams.get("q") || "");
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setApiError("");

    const storeParam =
      selectedRetailers.length === 1 && STORE_CODE_MAP[selectedRetailers[0]]
        ? STORE_CODE_MAP[selectedRetailers[0]]
        : "all";

    async function loadData() {
      try {
        const items = await fetchGroceryFromApi({
          searchTerm: query,
          storeParam,
        });
        if (!active) return;
        setProducts(items);
        setShuffleSeed((s) => s + 1);
        setLoading(false);

        if (items.length === 0 && query.trim().length > 2) {
          setIsScraping(true);

          try {
            await fetch(`${API_BASE_URL}/api/products/scrape/`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ q: query.trim() }),
            });

            await new Promise((resolve) => setTimeout(resolve, 2000));

            if (active) {
              const newItems = await fetchGroceryFromApi({
                searchTerm: query,
                storeParam,
              });
              setProducts(newItems);
              setShuffleSeed((s) => s + 1);
            }
          } catch (err) {
            console.error("Failed to trigger scrape", err);
          } finally {
            if (active) setIsScraping(false);
          }
        }
      } catch (err) {
        if (!active) return;
        setProducts([]);
        setApiError(err.message || "Unable to load products from KART.");
        setLoading(false);
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [query, selectedRetailers]);

  function handleViewDetails(product) {
    if (!product) return;
    if (product.url) {
      window.open(product.url, "_blank", "noopener,noreferrer");
      return;
    }
    const q = encodeURIComponent(product.name || "");
    window.open(
      `https://www.google.com/search?q=${q}+${encodeURIComponent(product.retailer || "")}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function handleCompareProduct(product) {
    if (!product) return;
    const params = new URLSearchParams();
    if (product.name) params.set("q", product.name);
    if (product.id != null) params.set("id", String(product.id));
    params.set("compare", "1");

    navigate(`/compare?${params.toString()}`, {
      state: { product, mode: "compare" },
    });
  }

  function toggleRetailer(retailer) {
    setSelectedRetailers((prev) =>
      prev.includes(retailer)
        ? prev.filter((r) => r !== retailer)
        : [...prev, retailer]
    );
  }

  function resetFilters() {
    setQuery("");
    setCategory("All");
    setSelectedRetailers([]);
    setMaxPrice(50000);
    setOnlyDeals(false);
    setSortBy("recommended");
    setShuffleSeed((s) => s + 1);
    setSearchParams({});
  }

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = products.filter((p) => {
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !p.retailer.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (category !== "All" && p.category !== category) return false;
      if (
        selectedRetailers.length > 0 &&
        !selectedRetailers.includes(p.retailer)
      ) {
        return false;
      }
      if (p.price > maxPrice) return false;
      if (onlyDeals && !p.discount && !p.is_on_special) return false;
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case "cheapest":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "discount":
        sorted.sort((a, b) => {
          const aScore =
            a.discount > 0 ? a.discount : a.is_on_special ? 0.5 : 0;
          const bScore =
            b.discount > 0 ? b.discount : b.is_on_special ? 0.5 : 0;
          return bScore - aScore;
        });
        break;
      case "value":
        sorted.sort(
          (a, b) =>
            (b.previous_price ? b.previous_price - b.price : 0) -
            (a.previous_price ? a.previous_price - a.price : 0)
        );
        break;
      case "nearest":
        sorted.sort((a, b) => (a.distance_km ?? 99) - (b.distance_km ?? 99));
        break;
      case "recommended":
      default:
        return seededOrderItems(sorted, shuffleSeed);
    }
    return sorted;
  }, [
    products,
    query,
    category,
    selectedRetailers,
    maxPrice,
    onlyDeals,
    sortBy,
    shuffleSeed,
  ]);

  const mobileSliderRows = useMemo(() => {
    const rows = [
      {
        id: "pnp-row",
        title: "Pick n Pay",
        subtitle: "Live offers from Pick n Pay",
        items: filteredProducts.filter((p) => p.retailer === "Pick n Pay"),
      },
      {
        id: "checkers-row",
        title: "Checkers",
        subtitle: "Live offers from Checkers",
        items: filteredProducts.filter((p) => p.retailer === "Checkers"),
      },
      {
        id: "makro-row",
        title: "Makro",
        subtitle: "Products from Makro",
        items: filteredProducts.filter((p) => p.retailer === "Makro"),
      },
      {
        id: "cheap-row",
        title: "Cheap Groceries",
        subtitle: "Budget staples under R100",
        items: filteredProducts.filter((p) => p.price <= 100),
      },
      {
        id: "discounts-row",
        title: "Biggest Discounts",
        subtitle: "Highest savings and promotions",
        items: [...filteredProducts].sort(
          (a, b) => (b.discount || 0) - (a.discount || 0)
        ),
      },
    ].filter((r) => r.items.length > 0);

    if (rows.length === 0 && filteredProducts.length > 0) {
      return [
        {
          id: "matching-row",
          title: "Matching Items",
          subtitle: "Filtered API results",
          items: filteredProducts,
        },
      ];
    }
    return rows;
  }, [filteredProducts]);

  const activeFilterCount =
    (category !== "All" ? 1 : 0) +
    selectedRetailers.length +
    (maxPrice < 50000 ? 1 : 0) +
    (onlyDeals ? 1 : 0) +
    (query.trim() ? 1 : 0);

  function renderClickableCard(product, key) {
    const hasDiscount = Boolean(product.discount > 0 || product.is_on_special);

    return (
      <div
        key={key}
        role="group"
        aria-label={product.name}
        className="group relative rounded-2xl transition-transform active:scale-[0.99]"
      >
        {hasDiscount && (
          <span className="pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            {product.discount > 0 ? `${product.discount}% OFF` : "ON DISCOUNT"}
          </span>
        )}

        <ProductCard product={product} onSelect={() => {}} />

        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-center gap-2 rounded-xl bg-slate-900/90 p-2 opacity-0 backdrop-blur-xs transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleCompareProduct(product);
            }}
            className="flex-1 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100 transition-colors"
          >
            Compare
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleViewDetails(product);
            }}
            className="flex-1 rounded-lg bg-kart px-3 py-2 text-xs font-bold text-white hover:bg-kart-dark transition-colors"
          >
            View Details
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <span className="text-xs font-bold uppercase tracking-widest text-kart">
            Grocery & Pantry Catalogue
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-1">
            Discover Groceries
          </h1>
          <p className="text-sm sm:text-base text-slate-500 mt-1">
            Compare products and prices from trusted South African retailers.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75"
              />
            </svg>
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-kart text-white text-[11px] font-bold px-1.5 py-0.5 leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>

          <label className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-2xs">
            <span className="text-slate-500 font-medium hidden sm:inline">
              Sort:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent font-semibold text-slate-800 focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 no-scrollbar">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
                active
                  ? "bg-kart text-white shadow-sm"
                  : "bg-white text-slate-600 shadow-2xs hover:text-slate-900"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside
          className={`${
            mobileFiltersOpen ? "block" : "hidden"
          } lg:block lg:col-span-3 bg-white rounded-2xl p-5 space-y-6 shadow-sm`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Filters</h2>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-kart hover:text-kart-dark"
              >
                Reset all
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="discover-filter-q"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
            >
              Item / Brand
            </label>
            <input
              id="discover-filter-q"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Milk, Rice, PS5"
              className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-kart"
            />
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
              Retailers
            </h3>
            <div className="space-y-2">
              {RETAILERS.map((retailer) => (
                <label
                  key={retailer}
                  className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={selectedRetailers.includes(retailer)}
                    onChange={() => toggleRetailer(retailer)}
                    className="h-4 w-4 rounded text-kart focus:ring-kart"
                  />
                  <span>{retailer}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              <span>Max Price</span>
              <span className="text-slate-900 font-extrabold">
                R{maxPrice.toLocaleString()}
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={50000}
              step={100}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-kart cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1">
              <span>R20</span>
              <span>R50k</span>
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-center justify-between text-sm font-medium text-slate-700 cursor-pointer">
              <span>Discounts only</span>
              <input
                type="checkbox"
                checked={onlyDeals}
                onChange={(e) => setOnlyDeals(e.target.checked)}
                className="h-4 w-4 rounded text-kart focus:ring-kart"
              />
            </label>
          </div>
        </aside>

        <div className="lg:col-span-9 min-w-0">
          <div className="flex items-center justify-between mb-4 text-sm text-slate-500">
            <span>
              Showing{" "}
              <strong className="text-slate-900">
                {filteredProducts.length}
              </strong>{" "}
              {filteredProducts.length === 1 ? "item" : "items"}
              {query.trim() ? (
                <>
                  {" "}
                  for <strong className="text-slate-900">“{query.trim()}”</strong>
                </>
              ) : null}
            </span>

            {isScraping && (
              <span className="text-kart font-semibold animate-pulse">
                Searching stores live... this may take a few seconds.
              </span>
            )}
          </div>

          {loading || isScraping ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : filteredProducts.length > 0 ? (
            <>
              <div className="space-y-7 lg:hidden">
                {mobileSliderRows.map((row) => (
                  <section
                    key={row.id}
                    aria-label={row.title}
                    className="min-w-0"
                  >
                    <div className="flex items-baseline justify-between mb-2.5">
                      <div className="min-w-0">
                        <h2 className="text-lg font-extrabold text-slate-900 tracking-tight truncate">
                          {row.title}
                        </h2>
                        <p className="text-xs text-slate-500 truncate">
                          {row.subtitle}
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400 shrink-0 ml-2">
                        Swipe →
                      </span>
                    </div>

                    <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x snap-mandatory -mx-4 px-4">
                      {row.items.map((product) => (
                        <div
                          key={`${row.id}-${product.id}`}
                          className="w-[68%] sm:w-[46%] shrink-0 snap-start"
                        >
                          {renderClickableCard(
                            product,
                            `${row.id}-${product.id}`
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>

              <div className="hidden lg:grid lg:grid-cols-3 gap-6">
                {filteredProducts.map((product, idx) =>
                  renderClickableCard(product, `${product.id}-${idx}`)
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl bg-white p-12 text-center shadow-2xs">
              <h3 className="text-base font-bold text-slate-800">
                {apiError
                  ? "Live grocery data unavailable"
                  : "No matching grocery items"}
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                {apiError ||
                  "Try clearing a retailer filter or raising your maximum price slider."}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex items-center rounded-full bg-kart px-5 py-2 text-sm font-semibold text-white hover:bg-kart-dark transition-colors"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}