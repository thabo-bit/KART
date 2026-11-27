import { useEffect, useMemo, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

const API_BASE_URL =
  import.meta.env.VITE_KART_API_BASE_URL || "http://localhost:8000";

function mapProducts(items) {
  return items
    .map((item) => ({
      id: item.id,
      retailer: item.retailer_name || item.retailer?.name || "Unknown Retailer",
      productName: item.product_name || item.name,
      price: Number(item.current_price),
      previous_price:
        item.previous_price != null ? Number(item.previous_price) : null,
      in_stock:
        item.stock_status === "in_stock" || item.stock_status === "limited",
      imageUrl: item.image_url || "",
      url: item.product_url || "",
    }))
    .filter((offer) => Number.isFinite(offer.price) && offer.price > 0);
}

async function fetchProducts(searchTerm) {
  const response = await fetch(
    `${API_BASE_URL}/api/products/?search=${encodeURIComponent(searchTerm)}`,
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) throw new Error("Failed to fetch products.");
  const data = await response.json();
  const items = Array.isArray(data) ? data : data.results || [];
  return mapProducts(items);
}

async function scrapeRetailers(query) {
  const response = await fetch(`${API_BASE_URL}/api/products/scrape/`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ q: query }),
  });
  if (!response.ok) throw new Error("Failed to trigger scraper.");
  return response.json();
}

function CompareSkeleton({ activeQuery, isScraping, searchBar }) {
  return (
    <div className="space-y-6 pb-14 max-w-7xl mx-auto px-4 mt-8">
      <div className="max-w-3xl mx-auto mb-8">{searchBar}</div>

      {/* Breadcrumb placeholder */}
      <div className="flex items-center gap-2 mb-6">
        <div className="h-3.5 w-12 rounded-full bg-slate-200 animate-pulse" />
        <span className="text-slate-300 text-xs">/</span>
        <div className="h-3.5 w-16 rounded-full bg-slate-200 animate-pulse" />
        <span className="text-slate-300 text-xs">/</span>
        <div className="h-3.5 w-36 rounded-full bg-slate-200 animate-pulse" />
      </div>

      {/* Live scrape banner */}
      {isScraping && (
        <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200/80 p-4 flex items-center gap-3.5 shadow-2xs">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-5 h-5 animate-spin"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-emerald-900">
              Checking live retailer prices for “{activeQuery}”...
            </p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Scanning Makro, Woolworths, Pick n Pay, Checkers, and Shoprite.
            </p>
          </div>
        </div>
      )}

      {/* Hero Comparison Card Skeleton */}
      <section className="bg-white rounded-2xl p-5 sm:p-8 shadow-sm border border-slate-100">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          {/* Image box skeleton */}
          <div className="lg:col-span-4 aspect-[4/3] lg:aspect-square rounded-2xl bg-slate-100 p-6 flex flex-col items-center justify-center gap-3 animate-pulse">
            <div className="h-28 w-28 rounded-2xl bg-slate-200/90" />
            <div className="h-3 w-24 rounded-full bg-slate-200/70" />
          </div>

          {/* Details & Best Offer block skeleton */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="h-6 w-28 rounded-full bg-slate-200 animate-pulse" />
              <div className="h-6 w-40 rounded-full bg-emerald-100/80 animate-pulse" />
            </div>

            <div className="space-y-2.5">
              <div className="h-8 w-3/4 rounded-xl bg-slate-200 animate-pulse" />
              <div className="h-4 w-60 rounded-lg bg-slate-100 animate-pulse" />
            </div>

            {/* Dark best-offer panel skeleton */}
            <div className="mt-4 rounded-2xl bg-slate-900/95 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-2.5 flex-1">
                <div className="h-3 w-36 rounded-full bg-slate-700 animate-pulse" />
                <div className="flex items-baseline gap-3">
                  <div className="h-9 w-28 rounded-lg bg-slate-700 animate-pulse" />
                  <div className="h-4 w-16 rounded bg-slate-800 animate-pulse" />
                </div>
                <div className="h-3.5 w-52 rounded bg-slate-800 animate-pulse" />
              </div>

              <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                <div className="h-10 w-36 rounded-xl bg-slate-700 animate-pulse" />
                <div className="h-10 w-36 rounded-xl bg-slate-800 animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Alternative Store Rows Skeleton */}
      <section className="space-y-3">
        <div className="flex items-center justify-between mb-2">
          <div className="h-6 w-48 rounded-lg bg-slate-200 animate-pulse" />
          <div className="h-4 w-24 rounded-full bg-slate-100 animate-pulse" />
        </div>

        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl bg-white p-4 sm:p-5 shadow-sm border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <div className="h-5 w-28 rounded-md bg-slate-200 animate-pulse" />
                {idx === 0 && (
                  <div className="h-5 w-20 rounded-full bg-emerald-100 animate-pulse" />
                )}
              </div>
              <div className="h-4 w-2/3 max-w-md rounded bg-slate-100 animate-pulse" />
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0">
              <div className="space-y-1.5 sm:text-right">
                <div className="h-6 w-24 rounded-md bg-slate-200 animate-pulse" />
                <div className="h-3.5 w-20 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="flex items-center gap-2">
                <div className="h-9 w-20 rounded-xl bg-slate-200 animate-pulse" />
                <div className="h-9 w-16 rounded-xl bg-slate-100 animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function Compare() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const stateProduct = location.state?.product || null;
  const activeQuery = searchParams.get("q") || stateProduct?.name || "";
  const hasSelectedProduct = Boolean(activeQuery);

  const [search, setSearch] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [isScraping, setIsScraping] = useState(false);
  const [error, setError] = useState("");
  const [imgError, setImgError] = useState(false);

  const [comparison, setComparison] = useState({
    title: stateProduct?.name || activeQuery,
    imageUrl: stateProduct?.image_url || "",
    offers: [],
  });

  const [addedRetailer, setAddedRetailer] = useState(null);

  useEffect(() => {
    setSearch(activeQuery);
  }, [activeQuery]);

  useEffect(() => {
    setImgError(false);
  }, [comparison.imageUrl]);

  useEffect(() => {
    const query = search.trim();
    const controller = new AbortController();

    if (query.length < 2) {
      setSuggestions([]);
      setSuggestionsOpen(false);
      setSuggestionsLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/products/search/suggest/?q=${encodeURIComponent(query)}`,
          { signal: controller.signal, headers: { Accept: "application/json" } }
        );
        if (!response.ok) throw new Error("Could not load suggestions.");
        const data = await response.json();
        if (!controller.signal.aborted) {
          setSuggestions(Array.isArray(data) ? data : data.results || []);
          setSuggestionsOpen(true);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Autocomplete error:", err);
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) setSuggestionsLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  function handleSearch(e) {
    e.preventDefault();
    const query = search.trim();
    if (!query) return;
    setSuggestionsOpen(false);
    setSuggestions([]);
    navigate(`/compare?q=${encodeURIComponent(query)}`);
  }

  function handleSelectSuggestion(item) {
    const query = item.query || item.label || item.name;
    if (!query) return;
    setSearch(query);
    setSuggestionsOpen(false);
    setSuggestions([]);
    navigate(`/compare?q=${encodeURIComponent(query)}`);
  }

  function renderSearchBar() {
    return (
      <div className="relative w-full">
        <form onSubmit={handleSearch} role="search" className="relative">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => {
              if (suggestions.length > 0) setSuggestionsOpen(true);
            }}
            onBlur={() => setTimeout(() => setSuggestionsOpen(false), 200)}
            placeholder="Search products to compare..."
            autoComplete="off"
            className="w-full rounded-full border border-slate-300 bg-slate-50 pl-5 pr-14 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-kart focus:border-kart"
          />
          <button
            type="submit"
            aria-label="Search"
            disabled={!search.trim()}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 h-10 w-10 grid place-items-center rounded-full bg-kart text-white hover:bg-kart-dark disabled:opacity-50"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>
        </form>

        {suggestionsOpen && search.trim().length >= 2 && (
          <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
            {suggestionsLoading && (
              <div className="px-4 py-3 text-sm text-slate-400">Searching...</div>
            )}
            {!suggestionsLoading &&
              suggestions.length > 0 &&
              suggestions.map((item, index) => (
                <button
                  key={item.query || item.label || index}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectSuggestion(item)}
                  className={`w-full text-left flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 ${
                    index < suggestions.length - 1
                      ? "border-b border-slate-100"
                      : ""
                  }`}
                >
                  <span className="truncate text-sm text-slate-700">
                    {item.label || item.query || item.name}
                  </span>
                  {item.price_from != null && (
                    <span className="text-slate-400 text-xs whitespace-nowrap">
                      From R{item.price_from}
                    </span>
                  )}
                </button>
              ))}
            {!suggestionsLoading && suggestions.length === 0 && (
              <div className="px-4 py-3 text-sm text-slate-400">
                No suggestions found. Press Enter to search.
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  useEffect(() => {
    let active = true;

    if (!hasSelectedProduct || !activeQuery.trim()) {
      setLoading(false);
      setIsScraping(false);
      setError("");
      setComparison({ title: "", imageUrl: "", offers: [] });
      return;
    }

    async function loadComparison() {
      setLoading(true);
      setIsScraping(false);
      setError("");

      try {
        setIsScraping(true);
        await scrapeRetailers(activeQuery).catch((err) => {
          console.warn(
            "Scraper failed or timed out, continuing with DB data.",
            err
          );
        });
        setIsScraping(false);

        if (!active) return;

        const offers = await fetchProducts(activeQuery);
        if (!active) return;

        const inStockOffers = offers.filter((offer) => offer.in_stock);
        const cheapestOffer =
          inStockOffers.length > 0
            ? [...inStockOffers].sort((a, b) => a.price - b.price)[0]
            : [...offers].sort((a, b) => a.price - b.price)[0];

        const finalOffers = offers.map((offer) => ({
          ...offer,
          isCheapest: Boolean(cheapestOffer) && offer.id === cheapestOffer.id,
        }));

        setComparison({
          title: activeQuery,
          imageUrl:
            stateProduct?.image_url ||
            offers.find((offer) => offer.imageUrl)?.imageUrl ||
            "",
          offers: finalOffers,
        });

        if (offers.length === 0) {
          setError("No matching products were found. Try another search.");
        }
      } catch (err) {
        if (!active) return;
        console.error("Comparison error:", err);
        setError(err.message || "Unable to search products.");
      } finally {
        if (active) {
          setLoading(false);
          setIsScraping(false);
        }
      }
    }

    loadComparison();

    return () => {
      active = false;
    };
  }, [activeQuery, hasSelectedProduct, stateProduct]);

  const sortedOffers = useMemo(() => {
    return [...comparison.offers].sort((a, b) => a.price - b.price);
  }, [comparison.offers]);

  const bestOffer =
    sortedOffers.find((offer) => offer.isCheapest && offer.in_stock) ||
    sortedOffers.find((offer) => offer.in_stock) ||
    sortedOffers[0];

  const highestPrice =
    sortedOffers.length > 0
      ? Math.max(...sortedOffers.map((offer) => offer.price))
      : 0;

  const maxSpread = bestOffer ? Math.max(0, highestPrice - bestOffer.price) : 0;

  async function handleAddToKart(offer) {
    const userStr = localStorage.getItem("kart_user");
    if (!userStr) {
      alert("Please sign in to add items to your cart.");
      navigate("/login");
      return;
    }

    try {
      const csrfRes = await fetch(`${API_BASE_URL}/api/products/csrf/`, {
        credentials: "include",
      });
      if (!csrfRes.ok) throw new Error("Could not get security token.");
      const csrfData = await csrfRes.json();

      const res = await fetch(`${API_BASE_URL}/api/cart/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfData.csrfToken,
        },
        body: JSON.stringify({ product: offer.id, quantity: 1 }),
        credentials: "include",
      });

      if (res.status === 401 || res.status === 403) {
        alert("Your session expired. Please sign in again.");
        localStorage.removeItem("kart_user");
        navigate("/login");
        return;
      }

      if (res.ok) {
        setAddedRetailer(offer.retailer);
        window.dispatchEvent(new Event("kart-updated"));
        setTimeout(() => setAddedRetailer(null), 2000);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.detail || "Failed to add to cart.");
      }
    } catch (err) {
      console.error("Cart error:", err);
      alert(err.message || "Network error.");
    }
  }

  if (!hasSelectedProduct) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-5xl mx-auto px-4 py-20 sm:py-28">
          <div className="max-w-3xl mx-auto text-center">
            <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-700 px-4 py-2 text-xs font-bold uppercase tracking-wider">
              Smart Price Comparison
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 mt-7 tracking-tight">
              What product do you want to compare?
            </h1>
            <p className="text-base sm:text-lg text-slate-500 mt-5 leading-relaxed">
              Find the best prices for your favourite products. Compare offers from
              different retailers and discover where you can save money.
            </p>
            <div className="mt-10">{renderSearchBar()}</div>
            <p className="text-xs text-slate-400 mt-5">
              Search products across South African retailers.
            </p>
            <button
              type="button"
              onClick={() => navigate("/discover")}
              className="mt-8 text-sm font-bold text-slate-600 hover:text-kart transition-colors"
            >
              Or browse all products →
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <CompareSkeleton
        activeQuery={activeQuery}
        isScraping={isScraping}
        searchBar={renderSearchBar()}
      />
    );
  }

  const hasImage = Boolean(comparison.imageUrl) && !imgError;

  return (
    <div className="pb-14 max-w-7xl mx-auto px-4 mt-8">
      <div className="max-w-3xl mx-auto mb-8">{renderSearchBar()}</div>

      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 mb-6"
      >
        <Link to="/" className="hover:text-slate-900">
          Home
        </Link>
        <span>/</span>
        <Link to="/discover" className="hover:text-slate-900">
          Discover
        </Link>
        <span>/</span>
        <span className="font-semibold text-slate-800 truncate max-w-[200px] sm:max-w-md">
          {comparison.title}
        </span>
      </nav>

      <section className="bg-white rounded-2xl p-5 sm:p-8 mb-8 shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="lg:col-span-4 aspect-[4/3] lg:aspect-square rounded-2xl bg-slate-50 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
            {hasImage ? (
              <img
                src={comparison.imageUrl}
                alt={comparison.title}
                onError={() => setImgError(true)}
                className="h-full w-full object-contain mix-blend-multiply"
              />
            ) : (
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                No Image Available
              </span>
            )}
          </div>

          <div className="lg:col-span-8 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="rounded-full bg-slate-100 text-slate-700 text-xs font-bold px-3 py-1">
                {sortedOffers.length} products found
              </span>
              {maxSpread > 0 && (
                <span className="rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1">
                  Save up to R{maxSpread.toFixed(2)} vs highest price
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {comparison.title}
            </h1>
            <p className="text-sm text-slate-500 mt-1.5">
              Comparing prices across available retailers.
            </p>

            {bestOffer ? (
              <div className="mt-6 rounded-2xl bg-slate-900 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-kart-light">
                    Cheapest In-Stock Option
                  </div>
                  <div className="flex items-baseline gap-2.5 mt-1">
                    <span className="text-3xl sm:text-4xl font-extrabold">
                      R{bestOffer.price.toFixed(2)}
                    </span>
                    {bestOffer.previous_price && (
                      <span className="text-sm text-slate-400 line-through">
                        R{bestOffer.previous_price.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    {bestOffer.productName}
                  </p>
                </div>

                <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAddToKart(bestOffer)}
                    className="rounded-xl bg-kart hover:bg-kart-dark px-5 py-2.5 text-sm font-bold text-white transition-colors"
                  >
                    {addedRetailer === bestOffer.retailer
                      ? "Added to KART ✓"
                      : "Add Best to KART"}
                  </button>
                  {bestOffer.url && (
                    <a
                      href={bestOffer.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-sm font-semibold text-center transition-colors"
                    >
                      Visit {bestOffer.retailer}
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">
                {error || "No offers found in the database for this product."}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
            Alternative Brands & Stores
          </h2>
        </div>

        {sortedOffers.length > 0 ? (
          sortedOffers.map((offer) => {
            const diff = bestOffer ? offer.price - bestOffer.price : 0;
            return (
              <div
                key={offer.id}
                className={`rounded-2xl bg-white p-4 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  offer.isCheapest
                    ? "ring-2 ring-kart/30 shadow-sm"
                    : "shadow-sm border border-slate-100"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {offer.retailer}
                    </h3>
                    {offer.isCheapest && (
                      <span className="rounded-full bg-emerald-500 text-white text-[11px] font-extrabold px-2.5 py-0.5 uppercase tracking-wide">
                        Best Price
                      </span>
                    )}
                    {!offer.in_stock && (
                      <span className="rounded-full bg-slate-100 text-slate-500 text-[11px] font-bold px-2.5 py-0.5">
                        Out of stock
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {offer.productName}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0">
                  <div className="sm:text-right">
                    <div className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      R{offer.price.toFixed(2)}
                    </div>
                    {diff > 0 ? (
                      <span className="text-xs font-semibold text-amber-600">
                        +R{diff.toFixed(2)} more
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-600">
                        Lowest offer
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAddToKart(offer)}
                      className="rounded-xl bg-slate-900 hover:bg-kart px-3.5 py-2 text-xs sm:text-sm font-bold text-white transition-colors"
                    >
                      {addedRetailer === offer.retailer
                        ? "Added ✓"
                        : "+ KART"}
                    </button>
                    {offer.url && (
                      <a
                        href={offer.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl bg-slate-100 hover:bg-slate-200 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 transition-colors"
                      >
                        Visit
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm border border-slate-100">
            <h3 className="text-base font-bold text-slate-800">
              No retailer offers found
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              {error || "Try searching for another product."}
            </p>
            <Link
              to="/discover"
              className="mt-4 inline-flex items-center rounded-full bg-kart px-5 py-2 text-sm font-semibold text-white hover:bg-kart-dark transition-colors"
            >
              Back to Discover
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}