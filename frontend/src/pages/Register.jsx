
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import KartLogo from "../assets/Kart.png";

const API_BASE_URL =
  import.meta.env.VITE_KART_API_BASE_URL || "http://localhost:8000";

export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      // 1. Retrieve CSRF token
      const csrfRes = await fetch(`${API_BASE_URL}/api/csrf/`, {
        credentials: "include",
      });

      if (!csrfRes.ok) {
        throw new Error("Could not retrieve security token.");
      }

      const csrfData = await csrfRes.json();
      const csrfToken = csrfData.csrfToken;

      if (!csrfToken) {
        throw new Error("CSRF token is missing.");
      }

      // 2. Register user
      const res = await fetch(`${API_BASE_URL}/api/register/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password: password,
        }),
        credentials: "include",
      });

      const data = await res.json();

      if (!res.ok) {
        setError(
          data.error ||
          data.detail ||
          "Registration failed. Please try again."
        );
        return;
      }

      // 3. Save user information for frontend display
      localStorage.setItem(
        "kart_user",
        JSON.stringify({
          email: email.trim().toLowerCase(),
          name: fullName.trim(),
        })
      );

      // 4. Navigate to homepage
      navigate("/", { replace: true });
    } catch (err) {
      console.error("Registration error:", err);
      setError(err.message || "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-white font-sans text-slate-800">

      {/* Left Section */}
      <div className="hidden md:flex flex-col justify-between bg-[#EFFFFF] px-[9%] py-11">
        <div>
          <img
            src={KartLogo}
            alt="KART Logo"
            className="h-16 w-auto object-contain"
          />
        </div>

        <div className="max-w-[480px]">
          <span className="text-xs font-extrabold tracking-[2px] text-[#159999]">
            WELCOME TO KART
          </span>

          <h1 className="mt-5 text-5xl font-extrabold leading-tight text-slate-950 lg:text-6xl">
            Shop smarter.
            <br />
            <span className="text-[#159999]">Save more.</span>
          </h1>

          <p className="mt-6 max-w-[410px] text-base leading-8 text-slate-500">
            Create your KART account and start comparing
            grocery prices across retailers. Make informed
            shopping decisions and get more value for your money.
          </p>

          <div className="mt-9 grid gap-5 text-sm font-semibold text-slate-700">
            <div>✓ Compare grocery prices</div>
            <div>✓ Discover better deals</div>
            <div>✓ Keep track of your favourite products</div>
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
          <div className="mb-10 md:hidden">
            <img
              src={KartLogo}
              alt="KART Logo"
              className="h-14 w-auto object-contain"
            />
          </div>

          <span className="text-xs font-extrabold tracking-[2px] text-[#159999]">
            GET STARTED
          </span>

          <h2 className="mt-3 text-3xl font-bold text-slate-950">
            Create your account
          </h2>

          <p className="mb-8 mt-2 text-sm text-slate-500">
            Join KART and start shopping smarter.
          </p>

          {error && (
            <div className="mb-5 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-600">
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="flex flex-col">

            {/* Full Name */}
            <label className="mb-2 text-sm font-bold text-slate-700">
              Full name
            </label>

            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
              required
              className="mb-5 w-full rounded-lg border border-slate-200 px-4 py-3.5 text-sm outline-none transition focus:border-[#34CCCC] focus:ring-4 focus:ring-[#34CCCC]/20"
            />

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
              className="mb-5 w-full rounded-lg border border-slate-200 px-4 py-3.5 text-sm outline-none transition focus:border-[#34CCCC] focus:ring-4 focus:ring-[#34CCCC]/20"
            />

            {/* Password */}
            <label className="mb-2 text-sm font-bold text-slate-700">
              Password
            </label>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                required
                minLength={8}
                className="mb-5 w-full rounded-lg border border-slate-200 px-4 py-3.5 pr-16 text-sm outline-none transition focus:border-[#34CCCC] focus:ring-4 focus:ring-[#34CCCC]/20"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-3.5 text-xs font-bold text-[#159999] hover:underline"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {/* Confirm Password */}
            <label className="mb-2 text-sm font-bold text-slate-700">
              Confirm password
            </label>

            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                required
                minLength={8}
                className="mb-5 w-full rounded-lg border border-slate-200 px-4 py-3.5 pr-16 text-sm outline-none transition focus:border-[#34CCCC] focus:ring-4 focus:ring-[#34CCCC]/20"
              />

              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-4 top-3.5 text-xs font-bold text-[#159999] hover:underline"
              >
                {showConfirmPassword ? "Hide" : "Show"}
              </button>
            </div>

            {/* Terms */}
            <label className="mb-6 flex items-start gap-2 text-xs leading-5 text-slate-500">
              <input
                type="checkbox"
                required
                className="mt-1 h-4 w-4 accent-[#34CCCC]"
              />
              <span>
                I agree to the{" "}
                <a
                  href="#"
                  className="font-bold text-[#159999] hover:underline"
                >
                  Terms of Service
                </a>{" "}
                and{" "}
                <a
                  href="#"
                  className="font-bold text-[#159999] hover:underline"
                >
                  Privacy Policy
                </a>.
              </span>
            </label>

            {/* Create Account */}
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-[#34CCCC] py-4 text-sm font-bold text-slate-950 transition hover:-translate-y-0.5 hover:bg-[#25B8B8] hover:shadow-lg hover:shadow-[#34CCCC]/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Creating account..." : "Create account →"}
            </button>

          </form>

          {/* Login Link */}
          <div className="mt-7 text-center text-sm text-slate-500">
            Already have an account?
            <Link
              to="/login"
              className="ml-1 font-bold text-[#159999] hover:underline"
            >
              Sign in
            </Link>
          </div>

          <p className="mt-10 text-center text-xs text-slate-400">
            Your shopping journey starts here.
          </p>

        </div>
      </div>
    </div>
  );
}
