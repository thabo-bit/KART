import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

const API_BASE_URL =
  import.meta.env.VITE_KART_API_BASE_URL || "http://127.0.0.1:8000";

function formatZar(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return "R0.00";
  return `R${num.toLocaleString("en-ZA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function normalizeProductPayload(raw, fallback = {}) {
  if (!raw && !fallback) return null;
  const source = raw || {};

  const price = Number(
    source.current_price != null ? source.current_price : fallback.price ?? 0
  );
  const rawPrev =
    source.previous_price != null
      ? source.previous_price
      : fallback.previous_price ?? null;
  const previousPrice = rawPrev !== null && rawPrev !== "" ? Number(rawPrev) : null;

  const isOnSpecial = Boolean(
    source.is_on_special ??
      fallback.is_on_special ??
      (previousPrice !== null && previousPrice > price)
  );

  const discountPct =
    previousPrice !== null && previousPrice > price && previousPrice > 0
      ? Math.round(((previousPrice - price) / previousPrice) * 100)
      : Number(fallback.discount || 0);

  const savingsAmount =
    previousPrice !== null && previousPrice > price
      ? previousPrice - price
      : 0;

  const rawStock = source.stock_status || (fallback.in_stock ? "in_stock" : "unknown");
  const stockLabelMap = {
    in_stock: "In Stock",
    limited: "Limited Stock",
    out_of_stock: "Out of Stock",
    unknown: "Stock Status Unknown",
  };

  const specs =
    source.specifications && typeof source.specifications === "object"
      ? source.specifications
      : {};

  return {
    id: source.id ?? fallback.id ?? null,
    name:
      source.product_name ||
      source.name ||
      fallback.name ||
      "Unknown Product",
    brand: source.brand || fallback.brand || "",
    category: source.category || fallback.category || "Uncategorized",
    description: source.description || "",
    retailer:
      source.retailer_name ||
      source.retailer?.name ||
      fallback.retailer ||
      "Retailer",
    sellerName: source.seller_name || "",
    sku: source.sku || "",
    barcode: source.barcode || "",
    retailerProductId: source.retailer_product_id || "",
    imageUrl: source.image_url || fallback.image_url || "",
    additionalImages: Array.isArray(source.additional_images)
      ? source.additional_images
      : [],
    price,
    previousPrice,
    savingsAmount,
    discountPct,
    isOnSpecial,
    currency: source.currency || "ZAR",
    stockStatus: rawStock,
    stockLabel: stockLabelMap[rawStock] || "Stock Status Unknown",
    stockQuantity: source.stock_quantity ?? null,
    averageRating: source.average_rating ?? null,
    reviewCount: Number(source.review_count || 0),
    productUrl: source.product_url || fallback.url || "",
    lastVerified: source.last_verified || source.updated_at || null,
    specifications: specs,
  };
}

export default function ProductDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();

  const stateProduct = location.state?.product || null;
  const productId = params.id || searchParams.get("id") || stateProduct?.id || "";

  const [product, setProduct] = useState(() =>
    stateProduct ? normalizeProductPayload(stateProduct, stateProduct) : null
  );
  const [selectedImage, setSelectedImage] = useState("");
  const [loading, setLoading] = useState(!stateProduct && Boolean(productId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (stateProduct) {
      const normalized = normalizeProductPayload(stateProduct, stateProduct);
      setProduct(normalized);
      setSelectedImage(normalized?.imageUrl || "");
    }
  }, [stateProduct]);

  useEffect(() => {
    if (!productId) {
      if (!stateProduct) {
        setLoading(false);
        setError("No product selected.");
      }
      return;
    }

    let active = true;
    setLoading(!stateProduct);
    setError("");

    async function loadDetail() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/products/${productId}/`, {
          headers: { Accept: "application/json" },
        });

        if (!res.ok) {
          throw new Error(`Could not load product details (${res.status}).`);
        }

        const data = await res.json();
        if (!active) return;

        const merged = normalizeProductPayload(data, stateProduct || {});
        setProduct(merged);
        setSelectedImage((prev) => prev || merged?.imageUrl || "");
      } catch (err) {
        if (!active) return;
        if (!stateProduct) {
          setError(err.message || "Failed to load product details.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDetail();

    return () => {
      active = false;
    };
  }, [productId, stateProduct]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const list = [
      product.imageUrl,
      ...(Array.isArray(product.additionalImages) ? product.additionalImages : []),
    ].filter(Boolean);
    return Array.from(new Set(list));
  }, [product]);

  const specEntries = useMemo(() => {
    if (!product?.specifications) return [];
    return Object.entries(product.specifications).filter(
      ([, val]) => val !== null && val !== undefined && String(val).trim() !== ""
    );
  }, [product]);

  function handleComparePrices() {
    if (!product) return;
    const query = new URLSearchParams();
    if (product.name) query.set("q", product.name);
    if (product.id != null) query.set("id", String(product.id));
    query.set("compare", "1");

    navigate(`/compare?${query.toString()}`, {
      state: { product, mode: "compare" },
    });
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto py-8">
        <div className="h-6 w-32 bg-slate-200 rounded-lg animate-pulse mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white rounded-3xl p-6 sm:p-8 shadow-sm">
          <div className="lg:col-span-5 aspect-square rounded-2xl bg-slate-100 animate-pulse" />
          <div className="lg:col-span-7 space-y-4">
            <div className="h-4 w-28 bg-slate-200 rounded animate-pulse" />
            <div className="h-8 w-3/4 bg-slate-200 rounded animate-pulse" />
            <div className="h-10 w-40 bg-slate-200 rounded animate-pulse" />
            <div className="h-24 w-full bg-slate-100 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="bg-white rounded-3xl p-8 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-slate-900">
            Product details unavailable
          </h1>
          <p className="text-sm text-slate-500 mt-2">
            {error || "We could not find details for this item."}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Go Back
            </button>
            <button
              type="button"
              onClick={() => navigate("/discover")}
              className="rounded-xl bg-kart px-5 py-2.5 text-sm font-semibold text-white hover:bg-kart-dark"
            >
              Back to Discover
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasDiscount = Boolean(product.discountPct > 0 || product.isOnSpecial);
  const activeImage = selectedImage || galleryImages[0] || "";

  return (
    <div className="max-w-6xl mx-auto pb-12">
      {/* Top navigation */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
        >
          <span>←</span>
          <span>Back</span>
        </button>

        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {product.category}
        </span>
      </div>

      {/* Main Product Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Image Column */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative aspect-square rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden p-6">
            {hasDiscount && (
              <span className="absolute top-3 left-3 z-10 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-xs">
                {product.discountPct > 0
                  ? `${product.discountPct}% OFF`
                  : "ON DISCOUNT"}
              </span>
            )}

            {activeImage ? (
              <img
                src={activeImage}
                alt={product.name}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <div className="text-sm font-medium text-slate-400">
                No product image available
              </div>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {galleryImages.map((imgUrl, idx) => {
                const isSelected = imgUrl === activeImage;
                return (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setSelectedImage(imgUrl)}
                    className={`h-16 w-16 shrink-0 rounded-xl border p-1.5 bg-slate-50 transition-all ${
                      isSelected
                        ? "border-kart ring-2 ring-kart/25"
                        : "border-slate-200 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} view ${idx + 1}`}
                      className="h-full w-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Details Column */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-kart mb-2">
              <span>{product.retailer}</span>
              {product.brand && (
                <>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-600">{product.brand}</span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {product.name}
            </h1>

            {/* Stock & Rating row */}
            <div className="flex flex-wrap items-center gap-3 mt-3 text-xs font-semibold">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 ${
                  product.stockStatus === "in_stock"
                    ? "bg-emerald-50 text-emerald-700"
                    : product.stockStatus === "limited"
                    ? "bg-amber-50 text-amber-700"
                    : product.stockStatus === "out_of_stock"
                    ? "bg-rose-50 text-rose-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {product.stockLabel}
                {product.stockQuantity != null ? ` (${product.stockQuantity})` : ""}
              </span>

              {product.averageRating != null && (
                <span className="text-slate-600">
                  ★ {Number(product.averageRating).toFixed(1)}
                  {product.reviewCount > 0 ? ` (${product.reviewCount} reviews)` : ""}
                </span>
              )}
            </div>
          </div>

          {/* Price & Discount Box */}
          <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl sm:text-4xl font-black text-slate-900">
                {formatZar(product.price)}
              </span>

              {product.previousPrice != null && product.previousPrice > product.price && (
                <span className="text-base font-semibold text-slate-400 line-through">
                  {formatZar(product.previousPrice)}
                </span>
              )}

              {hasDiscount && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  {product.savingsAmount > 0
                    ? `Save ${formatZar(product.savingsAmount)}`
                    : "Discount Active"}
                </span>
              )}
            </div>

            {product.lastVerified && (
              <p className="text-xs text-slate-400 mt-2">
                Last checked:{" "}
                {new Date(product.lastVerified).toLocaleString("en-ZA")}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleComparePrices}
              className="flex-1 inline-flex items-center justify-center rounded-xl bg-kart px-5 py-3 text-sm font-bold text-white shadow-xs hover:bg-kart-dark transition-colors"
            >
              Compare Prices Across Stores
            </button>

            {product.productUrl && (
              <a
                href={product.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                View on {product.retailer} ↗
              </a>
            )}
          </div>

          {/* Description */}
          {product.description && (
            <div className="pt-2 border-t border-slate-100">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">
                Description
              </h2>
              <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {product.description}
              </p>
            </div>
          )}

          {/* Specifications */}
          {specEntries.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                Specifications
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                {specEntries.map(([key, val]) => (
                  <div
                    key={key}
                    className="rounded-xl bg-slate-50 px-3.5 py-2.5 border border-slate-100"
                  >
                    <dt className="text-xs font-semibold text-slate-400">
                      {key}
                    </dt>
                    <dd className="font-semibold text-slate-800 mt-0.5 break-words">
                      {typeof val === "object" ? JSON.stringify(val) : String(val)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Identifiers */}
          {(product.sku || product.barcode || product.sellerName) && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
              {product.sku && (
                <span>
                  <strong className="text-slate-700">SKU:</strong> {product.sku}
                </span>
              )}
              {product.barcode && (
                <span>
                  <strong className="text-slate-700">Barcode:</strong> {product.barcode}
                </span>
              )}
              {product.sellerName && (
                <span>
                  <strong className="text-slate-700">Seller:</strong> {product.sellerName}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}