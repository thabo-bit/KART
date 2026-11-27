const BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";

async function get(path, { signal } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method: "GET",
    // Removed credentials: "include" to fix CORS error
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${res.statusText}`);
  return res.json();
}

export const api = {
  homeSummary: (opts) => get("/home/summary/", opts),
  searchSuggest: (q, opts) =>
    get(`/search/suggest/?q=${encodeURIComponent(q)}`, opts),
};