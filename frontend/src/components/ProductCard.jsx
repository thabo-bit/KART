export default function ProductCard({ product }) {
  const href = product.url || `/product/${product.id}/`;

  return (
    <a
      href={href}
      className="min-w-0 group flex flex-col bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-3 hover:border-kart/30 hover:shadow-xl hover:shadow-kart/5 hover:-translate-y-1 active:scale-[0.99] transition-all duration-300"
    >
      {/* Image Box */}
      <div className="relative aspect-[4/3] sm:aspect-square w-full rounded-xl bg-slate-50 overflow-hidden mb-3 sm:mb-4">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="h-full w-full object-contain p-3 sm:p-4 group-hover:scale-110 transition-transform duration-500 ease-out"
            loading="lazy"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-slate-400 text-xs sm:text-sm">
            No image
          </span>
        )}

        {/* Discount Tag */}
        {product.discount ? (
          <span className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 rounded-lg bg-red-500 text-white text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 sm:py-1 shadow-sm uppercase tracking-wide">
            -{product.discount}%
          </span>
        ) : null}
      </div>

      {/* Details Box */}
      <div className="flex flex-col flex-1 min-w-0 px-0.5 sm:px-1">
        <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider sm:tracking-widest mb-1 sm:mb-1.5 flex items-center gap-1 truncate">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3 h-3 shrink-0">
            <path d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM12.75 6a.75.75 0 00-1.5 0v6c0 .414.336.75.75.75h4.5a.75.75 0 000-1.5h-3.75V6z" />
          </svg>
          <span className="truncate">{product.retailer}</span>
        </span>

        <h3 className="text-sm sm:text-[15px] font-bold text-slate-800 leading-snug line-clamp-2 mb-2.5 sm:mb-3 group-hover:text-kart transition-colors">
          {product.name}
        </h3>

        <div className="mt-auto pt-2 flex items-end justify-between gap-2 border-t border-slate-100">
          <div className="min-w-0">
            <span className="text-lg sm:text-xl font-extrabold text-slate-900 block truncate">
              R{product.price.toLocaleString()}
            </span>
            {product.previous_price ? (
              <span className="block text-[11px] font-semibold text-slate-400 line-through mt-0.5 truncate">
                R{product.previous_price.toLocaleString()}
              </span>
            ) : null}
          </div>

          <div className="h-8 w-8 shrink-0 rounded-full bg-slate-50 flex items-center justify-center group-hover:bg-kart group-hover:text-white transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </div>
        </div>
      </div>
    </a>
  );
}