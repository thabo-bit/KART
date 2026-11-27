import { BrowserRouter, Routes, Route } from "react-router-dom";
import Nav from "./components/Nav";
import MobileNav from "./components/MobileNav";
import Home from "./pages/Home";
import Discover from "./pages/Discover";
import Compare from "./pages/Compare";
import Footer from "./components/Footer";
import Login from "./pages/login";
import Register from "./pages/Register";
import  Cart from "./pages/Cart";
import ProductDetail from "./pages/ProductDetails";
export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-full min-h-screen flex flex-col bg-[#f8fafc]">
        <Nav kartCount={0} />

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/discover" element={<Discover />} />
            <Route path="/search" element={<Discover />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/product/:id" element={<Compare />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/product/:id" element={<ProductDetail />} />
          </Routes>
        </main>

        <MobileNav />
        <Footer />
      </div>
    </BrowserRouter>
  );
}