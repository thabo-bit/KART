import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import KartLogo from "../assets/Kart.png";

const API_BASE_URL = import.meta.env.VITE_KART_API_BASE_URL || "http://localhost:8000";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      // 1. Fetch CSRF token from our new endpoint
      const csrfRes = await fetch(`${API_BASE_URL}/api/csrf/`, {
        credentials: "include",
      });
      const csrfData = await csrfRes.json();
      const csrfToken = csrfData.csrfToken;

      // 2. Send login request to our new custom endpoint (/api/login/ instead of /api-auth/login/)
      const res = await fetch(`${API_BASE_URL}/api/login/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify({ email: email, password: password }),
        credentials: "include", 
      });

      const data = await res.json();

      if (res.ok) {
        // Extract the name part from the email for the UI
        const displayName = email.split("@")[0];
        
        // Save user state to localStorage
        localStorage.setItem("kart_user", JSON.stringify({ 
          email: email,
          name: displayName 
        }));
        
        navigate("/");
        window.location.reload(); // Reload to update the Navbar
      } else {
        setError(data.error || "Invalid email or password.");
      }
    } catch (err) {
      setError("Something went wrong. Please try again.");
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-white font-sans text-slate-800">

      {/* Left Section */}
      <div className="hidden md:flex flex-col justify-between bg-[#EFFFFF] px-[9%] py-11">
        <div>
          <img src={KartLogo} alt="KART Logo" className="h-16 w-auto object-contain" />
        </div>

        <div className="max-w-[480px]">
          <span className="text-xs font-extrabold tracking-[2px] text-[#159999]">
            SMARTER SHOPPING STARTS HERE
          </span>

          <h1 className="mt-5 text-5xl font-extrabold leading-tight text-slate-950 lg:text-6xl">
            Every rand counts.
            <br />
            <span className="text-[#159999]">Shop smarter.</span>
          </h1>

          <p className="mt-6 max-w-[410px] text-base leading-8 text-slate-500">
            Compare grocery prices across retailers,
            discover better deals and make your money
            go further.
          </p>

          <div className="mt-9 grid gap-5 text-sm font-semibold text-slate-700">
            <div>✓ Compare prices across stores</div>
            <div>✓ Find the best grocery deals</div>
            <div>✓ Make smarter shopping decisions</div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          © 2026 KART. Making shopping smarter.
        </p>
      </div>

      {/* Right Section */}
      <div className="flex items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-[420px]">

          {/* Mobile Logo */}
          <div className="mb-14 md:hidden">
            <img src={KartLogo} alt="KART Logo" className="h-14 w-auto object-contain" />
          </div>

          <span className="text-xs font-extrabold tracking-[2px] text-[#159999]">
            WELCOME BACK
          </span>

          <h2 className="mt-3 text-3xl font-bold text-slate-950">
            Sign in to KART
          </h2>

          <p className="mb-9 mt-2 text-sm text-slate-500">
            Enter your details to access your account.
          </p>

          {error && (
            <div className="mb-5 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-600">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col">

            {/* Email */}
            <label className="mb-2 text-sm font-bold text-slate-700">
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="mb-6 w-full rounded-lg border border-slate-200 px-4 py-4 text-sm outline-none transition focus:border-[#34CCCC] focus:ring-4 focus:ring-[#34CCCC]/20"
            />

            {/* Password heading */}
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-bold text-slate-700">Password</label>
              <a href="#" className="text-xs font-bold text-[#159999] hover:underline">
                Forgot password?
              </a>
            </div>

            {/* Password */}
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="mb-6 w-full rounded-lg border border-slate-200 px-4 py-4 pr-16 text-sm outline-none transition focus:border-[#34CCCC] focus:ring-4 focus:ring-[#34CCCC]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-4 text-xs font-bold text-[#159999] hover:underline"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {/* Remember Me */}
            <label className="mb-6 flex items-center gap-2 text-sm text-slate-500">
              <input type="checkbox" className="h-4 w-4 accent-[#34CCCC]" />
              Remember me
            </label>

            {/* Sign In Button */}
            <button
              type="submit"
              className="rounded-lg bg-[#34CCCC] py-4 text-sm font-bold text-slate-950 transition hover:-translate-y-0.5 hover:bg-[#25B8B8] hover:shadow-lg hover:shadow-[#34CCCC]/20"
            >
              Sign in →
            </button>

          </form>

          {/* Register Link */}
          <div className="mt-7 text-center text-sm text-slate-500">
            Don't have an account?
            <Link to="/register" className="ml-1 font-bold text-[#159999] hover:underline">
              Create an account
            </Link>
          </div>

          <p className="mt-14 text-center text-xs text-slate-400">
            Your shopping journey starts here.
          </p>

        </div>
      </div>
    </div>
  );
}