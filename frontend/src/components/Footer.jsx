import { Link } from "react-router-dom";
import kartLogo from "../assets/Kart.png";

const STORES = [
  "Shoprite",
  "SPAR",
  "Takealot",
  "Woolworths",
  "Game",
  "Makro",
  "Food Lover's Market",
  "Clicks",
];

export default function Footer() {
  return (
    <footer className="mt-14 sm:mt-20 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-10">
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src={kartLogo}
                alt="KART logo"
                className="h-14 sm:h-16 w-auto object-contain"
              />
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Know All Retailer Things. Compare prices, spot verified discounts, and optimise your
              shopping basket across leading South African retailers.
            </p>
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Navigation
            </h3>
            <ul className="space-y-2 text-sm font-medium">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/discover" className="hover:text-white transition-colors">
                  Discover
                </Link>
              </li>
              <li>
                <Link to="/compare" className="hover:text-white transition-colors">
                  Compare
                </Link>
              </li>
              <li>
                <Link to="/deals" className="hover:text-white transition-colors">
                  Deals
                </Link>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Supported Stores
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {STORES.map((store) => (
                <Link
                  key={store}
                  to={`/discover?q=${encodeURIComponent(store)}`}
                  className="rounded-lg bg-white/5 hover:bg-kart/25 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  {store}
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Contact &amp; Address
            </h3>
            <div className="space-y-2 text-sm text-slate-400">
              <p className="leading-relaxed">
                Birbeck Avenue, Kimberley
                <br />
                Northern Cape, South Africa
              </p>
              <p>
                <a
                  href="mailto:support@kart-retail.co.za"
                  className="hover:text-white transition-colors"
                >
                  support@kart-retail.co.za
                </a>
              </p>
              <p>
                <a
                  href="tel:+27530000140"
                  className="hover:text-white transition-colors"
                >
                  +27 53 000 0140
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>&copy; {new Date().getFullYear()} KART · Know All Retailer Things. All rights reserved.</p>
          <p>Prices displayed in South African Rand (ZAR)</p>
        </div>
      </div>
    </footer>
  );
}