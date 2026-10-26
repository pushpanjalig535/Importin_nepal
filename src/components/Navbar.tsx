'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  ShoppingBag,
  Search,
  HelpCircle,
  User,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ArrowRight,
  Package,
  ChevronDown,
  CheckCircle2,
  FileText,
  MapPin,
  ExternalLink
} from 'lucide-react';
import { useCartStore } from '@/lib/cart-store';

interface AuthUser {
  id: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  role: string;
  isPhoneVerified?: boolean;
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [exchangeRate, setExchangeRate] = useState<number>(1.62);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const cartItems = useCartStore((state) => state.items);
  const cartCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);

  const checkAuth = async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.authenticated && data.user) {
          setUser(data.user);
          return;
        }
      }
      setUser(null);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    checkAuth();

    // Fetch exchange rate
    fetch('/api/admin/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data?.activeExchangeRate) {
          setExchangeRate(data.activeExchangeRate);
        }
      })
      .catch(() => {});

    // Listen for custom auth events triggered by login/register/logout
    const handleAuthChange = () => {
      checkAuth();
    };

    window.addEventListener('auth-change', handleAuthChange);
    return () => {
      window.removeEventListener('auth-change', handleAuthChange);
    };
  }, [pathname]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    setUser(null);
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    window.dispatchEvent(new Event('auth-change'));
    router.push('/');
    router.refresh();
  };

  const getInitials = (name: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const isStaff = user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT');

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      {/* Top Banner with Today's Live Exchange Rate */}
      <div className="bg-slate-900 text-slate-200 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-medium text-white">Live Official Peg:</span>
            <span>
              ₹1.00 INR = <strong className="text-emerald-400 font-bold">NPR {exchangeRate.toFixed(2)}</strong>
            </span>
            <span className="text-slate-400 text-[11px] hidden sm:inline">
              (All customs & transit calculated transparently)
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="hidden md:inline">Kathmandu Hub Delivery: 5–8 Days</span>
            <Link href="/track" className="hover:text-white underline flex items-center gap-1">
              <Package className="w-3.5 h-3.5" /> Track Parcel
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-nepal-blue to-blue-700 flex items-center justify-center text-white font-black text-xl shadow-md shadow-blue-900/20 group-hover:scale-105 transition-transform">
            🇳🇵
          </div>
          <div>
            <div className="font-extrabold text-lg text-slate-900 leading-tight flex items-center gap-1.5">
              <span>Import in</span>
              <span className="text-nepal-red">Nepal</span>
            </div>
            <p className="text-[10px] text-slate-500 font-medium">Cross-Border E-Commerce</p>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600">
          <Link href="/#import-box" className="hover:text-blue-600 transition flex items-center gap-1.5">
            <Search className="w-4 h-4 text-blue-500" /> Import Product Link
          </Link>
          <Link href="/#stores" className="hover:text-blue-600 transition">
            Indian Stores
          </Link>
          <Link href="/#calculator" className="hover:text-blue-600 transition">
            Price Calculator
          </Link>
          <Link href="/#how-it-works" className="hover:text-blue-600 transition flex items-center gap-1">
            <HelpCircle className="w-4 h-4 text-slate-400" /> How It Works
          </Link>
          <Link href="/track" className="hover:text-blue-600 transition">
            Track Order
          </Link>
        </nav>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          {/* Cart Pill */}
          <Link
            href="/cart"
            className="relative flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 transition font-medium text-sm"
          >
            <ShoppingBag className="w-4 h-4 text-slate-700" />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="bg-nepal-red text-white text-[11px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {cartCount}
              </span>
            )}
          </Link>

          {/* User Auth Section */}
          {user ? (
            <div className="relative" ref={userMenuRef}>
              <div className="flex items-center gap-2">
                {isStaff && (
                  <Link
                    href="/admin"
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition"
                  >
                    <ShieldCheck className="w-4 h-4" /> Admin Center
                  </Link>
                )}

                {/* Profile Trigger Button */}
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-blue-700 transition border border-slate-200 text-slate-800 font-medium text-sm"
                  aria-expanded={userMenuOpen}
                >
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                    {getInitials(user.fullName)}
                  </div>
                  <span className="max-w-[110px] truncate hidden sm:inline">
                    {user.fullName || 'My Account'}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Profile Dropdown Menu */}
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  {/* Account Header */}
                  <div className="px-4 py-3 border-b border-slate-100">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-slate-900 text-sm truncate">{user.fullName}</p>
                      {user.isPhoneVerified && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                        </span>
                      )}
                    </div>
                    {user.phone && (
                      <p className="text-xs text-slate-500 font-mono mt-0.5">{user.phone}</p>
                    )}
                    {user.email && (
                      <p className="text-xs text-slate-500 truncate mt-0.5">{user.email}</p>
                    )}
                  </div>

                  {/* Links */}
                  <div className="py-1 text-sm font-medium text-slate-700">
                    <Link
                      href="/dashboard"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50 hover:text-blue-600 transition"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      <span>My Dashboard</span>
                    </Link>
                    <Link
                      href="/dashboard#orders"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50 hover:text-blue-600 transition"
                    >
                      <Package className="w-4 h-4 text-slate-400" />
                      <span>My Orders</span>
                    </Link>
                    <Link
                      href="/track"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50 hover:text-blue-600 transition"
                    >
                      <Search className="w-4 h-4 text-slate-400" />
                      <span>Track Order</span>
                    </Link>

                    {isStaff && (
                      <>
                        <div className="border-t border-slate-100 my-1" />
                        <Link
                          href="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center justify-between px-4 py-2 hover:bg-amber-50 text-amber-800 transition font-semibold"
                        >
                          <span className="flex items-center gap-2.5">
                            <ShieldCheck className="w-4 h-4 text-amber-600" />
                            <span>Admin Portal</span>
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-amber-500" />
                        </Link>
                      </>
                    )}
                  </div>

                  {/* Logout Button */}
                  <div className="border-t border-slate-100 pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition font-medium"
                    >
                      <LogOut className="w-4 h-4 text-red-500" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-2 text-sm font-semibold text-slate-700 hover:text-blue-600 transition"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-sm transition"
              >
                Register <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-3">
          <Link
            href="/#import-box"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700 hover:text-blue-600"
          >
            Import Product Link
          </Link>
          <Link
            href="/#stores"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700 hover:text-blue-600"
          >
            Indian Stores (Amazon, Flipkart, Meesho)
          </Link>
          <Link
            href="/#calculator"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700 hover:text-blue-600"
          >
            Price Estimator
          </Link>
          <Link
            href="/track"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-sm font-medium text-slate-700 hover:text-blue-600"
          >
            Track Order
          </Link>

          {user ? (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="bg-slate-50 p-3 rounded-xl mb-2">
                <p className="font-bold text-slate-900 text-sm">{user.fullName}</p>
                {user.phone && <p className="text-xs text-slate-500 font-mono">{user.phone}</p>}
                {user.email && <p className="text-xs text-slate-500 truncate">{user.email}</p>}
              </div>

              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-sm font-semibold text-blue-600"
              >
                Customer Dashboard & Orders
              </Link>
              {isStaff && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 text-sm font-bold text-amber-600"
                >
                  Admin Command Center
                </Link>
              )}
              <button
                onClick={() => {
                  handleLogout();
                }}
                className="block w-full text-left py-2 text-sm font-medium text-red-600"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 rounded-xl border border-slate-300 font-semibold text-sm text-slate-700"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm"
              >
                Create Free Account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
