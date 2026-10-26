'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Package,
  MapPin,
  User,
  ArrowRight,
  Plus,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Phone,
  KeyRound,
  RotateCcw,
  Sparkles,
  ExternalLink,
  History,
  Megaphone,
  Calendar
} from 'lucide-react';
import { SUPPORTED_COUNTRIES } from '@/lib/phone';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Phone Verification Modal State
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyCountry, setVerifyCountry] = useState('+977');
  const [verifyPhone, setVerifyPhone] = useState('');
  const [verifyStep, setVerifyStep] = useState<'input-phone' | 'input-otp'>('input-phone');
  const [verifyOtp, setVerifyOtp] = useState('');
  const [verifyCooldown, setVerifyCooldown] = useState(0);
  const [verifyError, setVerifyError] = useState('');
  const [verifyMessage, setVerifyMessage] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyNormalizedPhone, setVerifyNormalizedPhone] = useState('');
  const [debugOtp, setDebugOtp] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!meRes.ok) throw new Error('Unauthenticated');
      const meData = await meRes.json();
      setUser(meData.user);

      if (meData.user?.phone && !verifyPhone) {
        setVerifyPhone(meData.user.phone.replace(/^\+977/, ''));
      }

      const ordersRes = await fetch('/api/orders', { cache: 'no-store' });
      const ordersData = await ordersRes.json();
      if (ordersData.orders) setOrders(ordersData.orders);

      const annRes = await fetch('/api/announcements', { cache: 'no-store' });
      const annData = await annRes.json();
      if (annData.announcements) setAnnouncements(annData.announcements);
    } catch {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [router]);

  // Cooldown timer ticker
  useEffect(() => {
    if (verifyCooldown <= 0) return;
    const interval = setInterval(() => {
      setVerifyCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [verifyCooldown]);

  const handleSendVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setVerifyError('');
    setVerifyMessage('');
    setVerifyLoading(true);

    const fullPhone = verifyPhone.startsWith('+')
      ? verifyPhone
      : `${verifyCountry}${verifyPhone.replace(/^0+/, '')}`;

    try {
      const res = await fetch('/api/auth/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: fullPhone }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to send OTP');
      }

      setVerifyNormalizedPhone(data.e164);
      setVerifyCooldown(data.cooldownSeconds || 60);
      setVerifyMessage(data.message || 'OTP sent successfully');
      setVerifyStep('input-otp');
      if (data.debugOtp) {
        setDebugOtp(data.debugOtp);
      }
    } catch (err: any) {
      setVerifyError(err.message);
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleConfirmVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError('');
    setVerifyLoading(true);

    try {
      const res = await fetch('/api/auth/phone/link-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: verifyNormalizedPhone,
          otp: verifyOtp.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Verification failed');
      }

      setVerifyMessage(
        `Phone verified! ${data.linkedOrders?.linkedCount || 0} historical order(s) successfully linked.`
      );
      setShowVerifyModal(false);
      setVerifyStep('input-phone');
      setVerifyOtp('');

      // Refresh dashboard data and trigger navbar update
      await fetchDashboardData();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('auth-change'));
      }
    } catch (err: any) {
      setVerifyError(err.message);
    } finally {
      setVerifyLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-slate-500 text-sm">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        Loading your account dashboard...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-nepal-blue to-blue-800 rounded-3xl p-6 sm:p-8 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs text-blue-300 font-semibold uppercase tracking-wider">
              Customer Portal
            </span>
            {user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN' ? (
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                Staff Administrator
              </span>
            ) : null}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black">Welcome, {user?.fullName}!</h1>
          <p className="text-xs text-slate-200 flex flex-wrap items-center gap-3">
            {user?.phone ? (
              <span className="font-mono bg-white/10 px-2.5 py-0.5 rounded-lg flex items-center gap-1.5">
                📞 {user.phone}
                {user.isPhoneVerified ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 inline" />
                ) : (
                  <span className="text-amber-300 text-[10px]">(Unverified)</span>
                )}
              </span>
            ) : null}
            {user?.email && <span>✉️ {user.email}</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!user?.isPhoneVerified && (
            <button
              onClick={() => {
                setShowVerifyModal(true);
                setVerifyError('');
                setVerifyMessage('');
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md flex items-center gap-1.5 transition"
            >
              <Phone className="w-4 h-4" /> Verify Phone & Sync Past Orders
            </button>
          )}
          <Link
            href="/#import-box"
            className="px-5 py-2.5 rounded-xl bg-nepal-red hover:bg-red-700 text-white font-bold text-xs shadow-md flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" /> Import New Product
          </Link>
        </div>
      </div>

      {/* Phone Verification Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-8 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 font-bold flex items-center justify-center">
                  📱
                </div>
                <h3 className="font-extrabold text-base text-slate-900">Verify Phone Number</h3>
              </div>
              <button
                onClick={() => setShowVerifyModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Verifying your phone number securely links all historical orders from our Excel order registry to your account.
            </p>

            {verifyError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                <span>{verifyError}</span>
              </div>
            )}

            {verifyMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{verifyMessage}</span>
              </div>
            )}

            {verifyStep === 'input-phone' ? (
              <form onSubmit={handleSendVerifyOtp} className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="block text-slate-700 mb-1">Mobile Number</label>
                  <div className="flex gap-2">
                    <div className="w-32 flex-shrink-0">
                      <select
                        value={verifyCountry}
                        onChange={(e) => setVerifyCountry(e.target.value)}
                        className="w-full px-2.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      >
                        {SUPPORTED_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="relative flex-1">
                      <input
                        type="tel"
                        required
                        value={verifyPhone}
                        onChange={(e) => setVerifyPhone(e.target.value)}
                        placeholder="98XXXXXXXX"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-500"
                        autoFocus
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowVerifyModal(false)}
                    className="px-4 py-2.5 text-xs text-slate-600 font-semibold hover:text-slate-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={verifyLoading || !verifyPhone.trim()}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
                  >
                    {verifyLoading ? 'Sending...' : 'Send SMS OTP'} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleConfirmVerifyOtp} className="space-y-4 text-xs font-semibold">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-800 text-xs">{verifyNormalizedPhone}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyStep('input-phone');
                      setVerifyOtp('');
                    }}
                    className="text-xs text-blue-600 font-bold hover:underline"
                  >
                    Edit Number
                  </button>
                </div>

                {debugOtp && (
                  <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs">
                    <span className="font-bold flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-600" /> Dev Sandbox OTP:
                    </span>
                    <p className="text-base font-mono font-black text-amber-950 mt-0.5">{debugOtp}</p>
                    <button
                      type="button"
                      onClick={() => setVerifyOtp(debugOtp)}
                      className="text-[11px] font-bold text-amber-700 underline"
                    >
                      Use Sandbox Code
                    </button>
                  </div>
                )}

                <div>
                  <label className="block text-slate-700 mb-1">Enter 6-Digit Code</label>
                  <div className="relative flex items-center">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5" />
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={verifyOtp}
                      onChange={(e) => setVerifyOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="• • • • • •"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-lg font-mono tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  {verifyCooldown > 0 ? (
                    <span className="text-slate-500">
                      Resend in <strong className="text-slate-700 font-mono">{verifyCooldown}s</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSendVerifyOtp()}
                      disabled={verifyLoading}
                      className="text-blue-600 font-bold hover:underline flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Resend Code
                    </button>
                  )}
                  <span className="text-slate-400 text-[11px]">Valid for 5 mins</span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowVerifyModal(false)}
                    className="px-4 py-2.5 text-xs text-slate-600 font-semibold hover:text-slate-900"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={verifyLoading || verifyOtp.length < 6}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
                  >
                    {verifyLoading ? 'Verifying...' : 'Confirm & Sync Orders'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Announcements Section */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm" id="announcements">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-blue-600" /> Announcements & Updates
          </h3>
          <span className="text-xs text-slate-400">
            {announcements.length > 0 ? `${announcements.length} announcement${announcements.length > 1 ? 's' : ''}` : ''}
          </span>
        </div>

        {announcements.length === 0 ? (
          <div className="py-6 text-center text-slate-500 text-xs">
            No announcements at the moment.
          </div>
        ) : (
          <div className="space-y-3">
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 transition hover:border-blue-200"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h4 className="font-bold text-sm text-slate-900">{ann.title}</h4>
                  <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1 font-mono">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    {new Date(ann.publishedAt).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{ann.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Orders List */}
        <div className="lg:col-span-8 space-y-4" id="orders">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-lg text-slate-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-blue-600" /> Your Orders ({orders.length})
            </h3>
            <span className="text-xs text-slate-500">
              Showing all registered & verified historical orders
            </span>
          </div>

          {orders.length === 0 ? (
            <div className="p-8 bg-white rounded-3xl border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-xl">
                📦
              </div>
              <p className="text-slate-600 font-semibold text-sm">No orders found on this account.</p>
              <p className="text-slate-400 text-xs max-w-md mx-auto">
                If you previously ordered through WhatsApp or phone, click{' '}
                <strong className="text-slate-700">"Verify Phone & Sync Past Orders"</strong> above to
                link your records immediately.
              </p>
              <Link
                href="/#import-box"
                className="inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
              >
                Import a Product from Amazon/Flipkart
              </Link>
            </div>
          ) : (
            orders.map((order) => {
              const isHistorical = order.source === 'EXCEL_IMPORT';
              return (
                <div
                  key={order.id}
                  className="p-5 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3 hover:border-blue-300 transition"
                >
                  <div className="flex flex-wrap justify-between items-center gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-slate-900 font-mono">
                        {order.orderNumber}
                      </span>
                      {isHistorical && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                          <History className="w-3 h-3 text-amber-600" /> Historical Order
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">
                        {new Date(order.createdAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 uppercase tracking-wide">
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="text-xs space-y-1.5">
                      <p className="font-semibold text-slate-800">
                        {order.items?.length || 1} item{(order.items?.length || 1) > 1 ? 's' : ''}:{' '}
                        <span className="text-slate-600 font-normal">
                          {order.items?.[0]?.productTitle || 'Product from Indian Store'}
                          {(order.items?.length || 0) > 1 ? ` and ${order.items.length - 1} more` : ''}
                        </span>
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-slate-600 text-[11px]">
                        <span>
                          Total: <strong className="text-slate-900 font-bold">NPR {order.grandTotalNpr?.toLocaleString()}</strong>
                        </span>
                        <span>
                          Advance Paid: <strong className="text-emerald-700 font-bold">NPR {order.advancePaidNpr?.toLocaleString()}</strong>
                        </span>
                        <span>
                          COD Due: <strong className="text-amber-800 font-bold">NPR {order.codRemainingNpr?.toLocaleString()}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/track?orderId=${order.orderNumber}`}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition"
                      >
                        Track Status
                      </Link>
                      <Link
                        href={`/orders/${order.orderNumber}`}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm transition whitespace-nowrap"
                      >
                        Details <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Address Book & Profile */}
        <div className="lg:col-span-4 space-y-6">
          {/* Account Profile Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm" id="profile">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <User className="w-4 h-4 text-blue-600" /> Account Security & Profile
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Registered Name</span>
                <span className="font-bold text-slate-800">{user?.fullName || 'Customer'}</span>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px]">Phone Number</span>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="font-mono font-semibold text-slate-800">
                    {user?.phone || 'Not provided'}
                  </span>
                  {user?.isPhoneVerified ? (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        setShowVerifyModal(true);
                        setVerifyError('');
                      }}
                      className="text-[11px] text-blue-600 font-bold hover:underline"
                    >
                      Verify Now
                    </button>
                  )}
                </div>
              </div>

              {user?.email && (
                <div>
                  <span className="text-slate-400 block text-[11px]">Email Address</span>
                  <span className="text-slate-800">{user.email}</span>
                </div>
              )}
            </div>
          </div>

          {/* Delivery Address Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <MapPin className="w-4 h-4 text-blue-600" /> Default Delivery Address
            </h3>

            {user?.addresses && user.addresses.length > 0 ? (
              <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <strong className="text-slate-900 block font-bold">{user.addresses[0].recipientName}</strong>
                <p>{user.addresses[0].streetAddress}</p>
                <p>
                  {user.addresses[0].municipalityWard}, {user.addresses[0].district}
                </p>
                <p>{user.addresses[0].province} Province, Nepal</p>
                <p className="text-[11px] text-slate-500 pt-1 font-mono">📞 {user.addresses[0].phone}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No address saved yet. Your shipping address is automatically saved during your first checkout.
              </p>
            )}
          </div>

          {/* Assistance Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3 text-xs shadow-sm">
            <h3 className="font-bold text-sm text-slate-900 pb-2 border-b border-slate-100">
              Need Help with Your Order?
            </h3>
            <p className="text-slate-500">
              Our support team is active 7 days a week for transit updates, custom clearing, and advance payment verification.
            </p>
            <div className="pt-1 space-y-2 font-medium text-slate-700">
              <p className="flex items-center gap-2">💬 Live Chat: Bottom right corner</p>
              <p className="flex items-center gap-2">📱 WhatsApp / Direct: +977-9820061630</p>
              <p className="flex items-center gap-2">✉️ Email: importinnepal5@gmail.com</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
