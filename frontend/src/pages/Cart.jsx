
import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";

const API_BASE_URL =
  import.meta.env.VITE_KART_API_BASE_URL || "http://localhost:8000";

const RETAILERS = [
  "Makro",
  "Checkers",
  "Shoprite",
  "Woolworths",
  "Pick n Pay",
];

export default function Cart() {
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  // ==========================================
  // GET CSRF TOKEN
  // ==========================================

  const getCsrfToken = async () => {
    const response = await fetch(`${API_BASE_URL}/api/csrf/`, {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Unable to retrieve security token.");
    }

    const data = await response.json();

    if (!data.csrfToken) {
      throw new Error("CSRF token was not returned by the server.");
    }

    return data.csrfToken;
  };

  // ==========================================
  // FETCH CART
  // ==========================================

  const fetchCart = async () => {
    const userStr = localStorage.getItem("kart_user");

    if (!userStr) {
      navigate("/login");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_BASE_URL}/api/cart/`, {
        method: "GET",
        credentials: "include",
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error("Cart fetch error:", response.status, data);

        if (response.status === 401 || response.status === 403) {
          setError(
            data.detail ||
            data.error ||
            "Your cart could not be accessed. Your server rejected the request. Please check your login session."
          );
          return;
        }

        throw new Error(
          data.detail || data.error || "Failed to load your cart."
        );
      }

      setCartItems(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      console.error("Fetch cart error:", err);
      setError(err.message || "Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();
  }, []);

  // ==========================================
  // UPDATE QUANTITY
  // ==========================================

  const updateQuantity = async (itemId, currentQty, amount) => {
    const newQty = currentQty + amount;

    if (newQty <= 0) {
      await removeItem(itemId);
      return;
    }

    try {
      const csrfToken = await getCsrfToken();

      const response = await fetch(
        `${API_BASE_URL}/api/cart/${itemId}/`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify({
            quantity: newQty,
          }),
          credentials: "include",
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error("Quantity update error:", response.status, data);

        setError(
          data.detail || data.error || "Unable to update quantity."
        );
        return;
      }

      setCartItems((previousItems) =>
        previousItems.map((item) =>
          item.id === itemId
            ? { ...item, quantity: newQty }
            : item
        )
      );
    } catch (err) {
      console.error("Update quantity error:", err);
      setError(err.message || "Unable to update quantity.");
    }
  };

  // ==========================================
  // REMOVE ITEM
  // ==========================================

  const removeItem = async (itemId) => {
    try {
      const csrfToken = await getCsrfToken();

      const response = await fetch(
        `${API_BASE_URL}/api/cart/${itemId}/`,
        {
          method: "DELETE",
          headers: {
            "X-CSRFToken": csrfToken,
          },
          credentials: "include",
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error("Remove item error:", response.status, data);

        setError(
          data.detail || data.error || "Unable to remove item."
        );
        return;
      }

      setCartItems((previousItems) =>
        previousItems.filter((item) => item.id !== itemId)
      );

      setError("");
    } catch (err) {
      console.error("Remove item error:", err);
      setError(err.message || "Unable to remove item.");
    }
  };

  // ==========================================
  // RETAILER TOTALS
  // ==========================================

  const retailerTotals = useMemo(() => {
    return RETAILERS.map((retailer) => {
      let total = 0;
      let hasItems = false;

      cartItems.forEach((item) => {
        if (item.product_details?.retailer_name === retailer) {
          total +=
            Number(item.product_details.current_price) *
            Number(item.quantity);

          hasItems = true;
        }
      });

      return {
        name: retailer,
        total,
        hasItems,
      };
    }).filter((retailer) => retailer.hasItems);
  }, [cartItems]);

  const cheapestRetailer = retailerTotals.length
    ? retailerTotals.reduce((lowest, current) =>
        current.total < lowest.total ? current : lowest
      )
    : null;

  const mostExpensive = retailerTotals.length
    ? Math.max(...retailerTotals.map((retailer) => retailer.total))
    : 0;

  const savings = cheapestRetailer
    ? mostExpensive - cheapestRetailer.total
    : 0;

  const formatPrice = (price) =>
    `R${Number(price || 0).toFixed(2)}`;

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-xl font-bold text-slate-400 animate-pulse">
          Loading your basket...
        </div>
      </div>
    );
  }

  // ==========================================
  // CART PAGE
  // ==========================================

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-12">
      <main className="mx-auto max-w-7xl px-5 py-10">

        <div className="mb-8">
          <p className="text-xs font-extrabold tracking-[2px] text-kart">
            YOUR SHOPPING LIST
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-slate-950 md:text-4xl">
            My Basket
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Compare your basket across retailers and find the best prices.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}

        {cartItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white px-6 py-20 text-center">
            <div className="text-5xl">🛒</div>

            <h2 className="mt-5 text-xl font-bold text-slate-900">
              Your basket is empty
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Add products to start comparing prices.
            </p>

            <Link
              to="/discover"
              className="mt-6 inline-block rounded-lg bg-kart px-6 py-3 text-sm font-bold text-white hover:bg-kart-dark"
            >
              Browse products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">

            {/* BASKET PRODUCTS */}

            <section className="space-y-5 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Basket items ({cartItems.length})
                </h2>
              </div>

              {cartItems.map((item) => {
                const product = item.product_details || {};
                const price = Number(product.current_price || 0);

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-5 sm:flex-row">

                      {/* PRODUCT IMAGE */}

                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-slate-50 overflow-hidden">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-contain mix-blend-multiply p-2"
                          />
                        ) : (
                          <span className="text-4xl">🛍️</span>
                        )}
                      </div>

                      {/* PRODUCT DETAILS */}

                      <div className="flex-1">
                        <div className="flex justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                              {product.retailer_name}
                            </p>

                            <h3 className="mt-1 font-bold text-slate-900 leading-tight">
                              {product.name}
                            </h3>
                          </div>

                          <button
                            onClick={() => removeItem(item.id)}
                            aria-label={`Remove ${product.name}`}
                            className="h-fit text-slate-400 hover:text-red-500 transition-colors"
                          >
                            ✕
                          </button>
                        </div>

                        {/* QUANTITY AND PRICE */}

                        <div className="mt-4 flex items-center justify-between">
                          <div className="flex items-center rounded-lg border border-slate-200">
                            <button
                              onClick={() =>
                                updateQuantity(item.id, item.quantity, -1)
                              }
                              className="px-3 py-1.5 text-lg hover:bg-slate-50"
                            >
                              −
                            </button>

                            <span className="min-w-8 text-center text-sm font-bold">
                              {item.quantity}
                            </span>

                            <button
                              onClick={() =>
                                updateQuantity(item.id, item.quantity, 1)
                              }
                              className="px-3 py-1.5 text-lg hover:bg-slate-50"
                            >
                              +
                            </button>
                          </div>

                          <p className="text-lg font-extrabold text-slate-900">
                            {formatPrice(price * item.quantity)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <Link
                to="/discover"
                className="inline-flex items-center gap-2 text-sm font-bold text-kart hover:underline"
              >
                + Add more products
              </Link>
            </section>

            {/* BASKET SUMMARY */}

            <aside className="h-fit space-y-5">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900">
                  Basket comparison
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Total cost at each retailer
                </p>

                <div className="mt-6 space-y-4">
                  {retailerTotals.map((retailer) => {
                    const isCheapest =
                      retailer.name === cheapestRetailer?.name;

                    return (
                      <div
                        key={retailer.name}
                        className={`flex items-center justify-between rounded-xl p-3 ${
                          isCheapest
                            ? "bg-slate-100 ring-1 ring-slate-300"
                            : "bg-slate-50"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-800">
                            {retailer.name}
                          </p>

                          {isCheapest && (
                            <p className="mt-1 text-[10px] font-extrabold text-kart">
                              CHEAPEST BASKET
                            </p>
                          )}
                        </div>

                        <p className="text-sm font-extrabold text-slate-900">
                          {formatPrice(retailer.total)}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="my-6 border-t border-slate-100" />

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Best basket total
                  </span>

                  <span className="text-xl font-extrabold text-slate-950">
                    {formatPrice(cheapestRetailer?.total ?? 0)}
                  </span>
                </div>

                {savings > 0 && (
                  <div className="mt-5 rounded-xl bg-emerald-50 p-4">
                    <p className="text-xs font-semibold text-slate-600">
                      Potential savings
                    </p>

                    <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                      {formatPrice(savings)}
                    </p>

                    <p className="mt-1 text-[10px] text-slate-500">
                      Difference between the cheapest and most expensive
                      single-retailer basket.
                    </p>
                  </div>
                )}
              </div>

              {/* PRICE INFORMATION */}

              <div className="rounded-2xl border border-slate-100 bg-white p-5">
                <h3 className="font-bold text-slate-900">
                  Price information
                </h3>

                <p className="mt-2 text-xs leading-6 text-slate-500">
                  Prices are fetched live from the retailers. Actual prices
                  may change. Always check the latest verification date
                  before making a decision.
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
