import { useNavigate } from "react-router-dom";

export default function SearchSuggestions({ items }) {
  const navigate = useNavigate();

  if (!items?.length) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden text-sm">
      {items.map((s, i) => (
        <button
          key={s.query}
          onClick={() => {
            // Navigate to the compare page
            navigate(`/compare?q=${encodeURIComponent(s.query)}`);
          }}
          className={`w-full text-left flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 cursor-pointer
                     ${i < items.length - 1 ? "border-b border-slate-100" : ""}`}
        >
          <span className="truncate">{s.label}</span>
          {s.price_from != null && (
            <span className="text-slate-400 text-xs whitespace-nowrap ml-3">
              from R{s.price_from}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}