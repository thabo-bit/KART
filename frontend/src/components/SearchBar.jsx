import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import SearchSuggestions from "./SearchSuggestions";

export default function SearchBar() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef(null);
  const abort = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    abort.current?.abort();
    
    // Don't search if the query is too short
    if (q.trim().length < 2) {
      setItems([]);
      setOpen(false);
      return;
    }
    
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const controller = new AbortController();
      abort.current = controller;
      try {
        const data = await api.searchSuggest(q, { signal: controller.signal });
        setItems(data);
        setOpen(true);
      } catch (e) {
        if (e.name !== "AbortError") console.error(e);
      }
    }, 300); // 300ms debounce
    
    return () => clearTimeout(timer.current);
  }, [q]);

  function submit(e) {
    e.preventDefault();
    if (!q.trim()) return;
    
    // Close the dropdown
    setOpen(false);
    
    // Navigate to the Discover page with the search query
    navigate(`/discover?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <div className="relative w-full">
      <form onSubmit={submit} role="search" className="relative">
        <label htmlFor="kart-search" className="sr-only">Search products</label>
        <input
          id="kart-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => { if (items.length > 0) setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          placeholder="Search products, brands or model numbers…"
          autoComplete="off"
          className="w-full rounded-full border border-slate-300 bg-slate-50 pl-4 pr-11 py-2.5 text-sm
                     focus:outline-none focus:ring-2 focus:ring-kart focus:border-kart"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 grid place-items-center
                     rounded-full bg-kart text-white hover:bg-kart-dark"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" strokeWidth="2" className="h-4 w-4">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </button>
      </form>

      {/* Dropdown */}
      {open && items.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50">
          <SearchSuggestions items={items} />
        </div>
      )}
    </div>
  );
}