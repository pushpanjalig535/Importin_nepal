'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Phone, User, CheckCircle2, AlertCircle, ArrowRight, ShieldCheck, Plus, Bookmark } from 'lucide-react';
import { useCartStore } from '@/lib/cart-store';

const NEPAL_PROVINCES = [
  'Bagmati',
  'Gandaki',
  'Koshi',
  'Madhesh',
  'Lumbini',
  'Karnali',
  'Sudurpashchim',
];

export default function CheckoutPage() {
  const router = useRouter();
  const { items, region, clearCart } = useCartStore();

  const [authChecking, setAuthChecking] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState<string>('NEW');
  const [saveAddressPref, setSaveAddressPref] = useState(true);
  const [checkoutQuote, setCheckoutQuote] = useState<any>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  // Stable idempotency key for this checkout session — prevents duplicate orders on double-click or network retry
  const [idempotencyKey] = useState<string>(() => `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`);

  const totalWeight = Math.round(items.reduce((sum, item) => sum + (Number(item.weightKg) || 0) * item.quantity, 0) * 100) / 100;
  const totalInr = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const hasMissingWeight = items.some((item) => item.weightKg === undefined || item.weightKg === null || Number(item.weightKg) <= 0);
  const isOversized = totalWeight > 10.0;

  useEffect(() => {
    if (items.length === 0 || hasMissingWeight) return;
    setQuoteLoading(true);
    fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        priceInr: totalInr,
        weightKg: totalWeight,
        region,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        setCheckoutQuote(data);
        setQuoteLoading(false);
      })
      .catch(() => setQuoteLoading(false));
  }, [items, totalInr, totalWeight, region, hasMissingWeight]);

  // Clean, zero-dummy shipping state
  const [shipping, setShipping] = useState({
    recipientName: '',
    phone: '',
    alternatePhone: '',
    province: 'Bagmati',
    district: '',
    municipalityWard: '',
    landmark: '',
    streetAddress: '',
    customerNotes: '',
  });

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) throw new Error('Unauthenticated');
        return res.json();
      })
      .then((data) => {
        if (data.user) {
          setCurrentUser(data.user);
          const addresses = data.user.addresses || [];

          if (addresses.length > 0) {
            const defaultAddr = addresses.find((a: any) => a.isDefault) || addresses[0];
            setSelectedAddressId(defaultAddr.id);
            setShipping({
              recipientName: defaultAddr.recipientName || data.user.fullName || '',
              phone: defaultAddr.phone || data.user.phone || '',
              alternatePhone: defaultAddr.alternatePhone || '',
              province: defaultAddr.province || 'Bagmati',
              district: defaultAddr.district || '',
              municipalityWard: defaultAddr.municipalityWard || '',
              landmark: defaultAddr.landmark || '',
              streetAddress: defaultAddr.streetAddress || '',
              customerNotes: '',
            });
          } else {
            setSelectedAddressId('NEW');
            setShipping((prev) => ({
              ...prev,
              recipientName: data.user.fullName || '',
              phone: data.user.phone || '',
            }));
          }
        }
        setAuthChecking(false);
      })
      .catch(() => {
        router.push('/login?redirect=/checkout');
      });
  }, [router]);

  const handleSelectSavedAddress = (addrId: string) => {
    setSelectedAddressId(addrId);
    if (addrId === 'NEW') {
      setShipping({
        recipientName: currentUser?.fullName || '',
        phone: currentUser?.phone || '',
        alternatePhone: '',
        province: 'Bagmati',
        district: '',
        municipalityWard: '',
        landmark: '',
        streetAddress: '',
        customerNotes: shipping.customerNotes,
      });
    } else {
      const addr = currentUser?.addresses?.find((a: any) => a.id === addrId);
      if (addr) {
        setShipping({
          recipientName: addr.recipientName || currentUser?.fullName || '',
          phone: addr.phone || currentUser?.phone || '',
          alternatePhone: addr.alternatePhone || '',
          province: addr.province || 'Bagmati',
          district: addr.district || '',
          municipalityWard: addr.municipalityWard || '',
          landmark: addr.landmark || '',
          streetAddress: addr.streetAddress || '',
          customerNotes: shipping.customerNotes,
        });
      }
    }
  };

  if (authChecking) {
    return (
      <div className="py-24 text-center text-slate-500 text-sm">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        Checking your authentication...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Your cart is empty</h2>
        <p className="text-xs text-slate-500">Add products from your favorite Indian merchants before checking out.</p>
        <Link href="/" className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">
          Return to Storefront
        </Link>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Prevent duplicate submissions — once submitted, block re-entry
    if (loadingOrder || orderSubmitted) return;

    if (isOversized) {
      setError('Sorry, we currently accept orders weighing up to 10 kg only.');
      return;
    }

    if (hasMissingWeight) {
      setError('Product weight is required for all items before placing an order.');
      return;
    }

    if (checkoutQuote?.requiresAdminDeliveryConfig) {
      setError('Delivery pricing for orders between 5 kg and 10 kg has not been configured. Please contact administrator.');
      return;
    }

    // Strict client-side verification of required fields
    if (
      !shipping.recipientName.trim() ||
      !shipping.phone.trim() ||
      !shipping.province ||
      !shipping.district.trim() ||
      !shipping.municipalityWard.trim() ||
      !shipping.streetAddress.trim()
    ) {
      setError('Please provide all mandatory delivery fields: Recipient Name, Phone, Province, District, Municipality & Ward, and Street Address.');
      return;
    }

    setLoadingOrder(true);

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          shippingAddress: {
            recipientName: shipping.recipientName.trim(),
            phone: shipping.phone.trim(),
            alternatePhone: shipping.alternatePhone.trim(),
            province: shipping.province,
            district: shipping.district.trim(),
            municipalityWard: shipping.municipalityWard.trim(),
            landmark: shipping.landmark.trim(),
            streetAddress: shipping.streetAddress.trim(),
          },
          saveAddress: selectedAddressId === 'NEW' && saveAddressPref,
          customerNotes: shipping.customerNotes.trim(),
          region,
          idempotencyKey,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to place order');
      }

      setOrderSubmitted(true); // lock against any further retries
      await clearCart();
      // Directly redirect to WhatsApp with pre-filled order details if available
      if (data.whatsAppUrl) {
        window.location.href = data.whatsAppUrl;
      } else {
        router.push(`/orders/${data.orderNumber}`);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingOrder(false);
    }
  };

  const savedAddresses = currentUser?.addresses || [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Delivery & Checkout</h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Provide your destination delivery address in Nepal to receive your parcel.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Saved Address Selection Cards (if any exist) */}
      {savedAddresses.length > 0 && (
        <div className="space-y-3">
          <label className="block text-xs font-bold text-slate-700">Choose a Saved Address:</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedAddresses.map((addr: any) => (
              <div
                key={addr.id}
                onClick={() => handleSelectSavedAddress(addr.id)}
                className={`p-4 rounded-2xl border text-xs cursor-pointer transition ${
                  selectedAddressId === addr.id
                    ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="font-bold text-slate-900">{addr.recipientName}</span>
                  {addr.isDefault && (
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded-full">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-slate-600">{addr.streetAddress}, {addr.municipalityWard}</p>
                <p className="text-slate-500 text-[11px]">{addr.district}, {addr.province} Province</p>
                <p className="text-slate-500 text-[11px] mt-1 font-mono">📞 {addr.phone}</p>
              </div>
            ))}

            <div
              onClick={() => handleSelectSavedAddress('NEW')}
              className={`p-4 rounded-2xl border text-xs cursor-pointer flex flex-col items-center justify-center gap-1 transition ${
                selectedAddressId === 'NEW'
                  ? 'border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20 text-blue-600'
                  : 'border-dashed border-slate-300 bg-white hover:border-slate-400 text-slate-600'
              }`}
            >
              <Plus className="w-5 h-5" />
              <span className="font-bold">Enter a New Address</span>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* Address Input Column */}
        <div className="md:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
            <MapPin className="w-4 h-4 text-blue-600" /> Nepal Shipping Address Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
            <div>
              <label className="block text-slate-700 mb-1">Recipient Name *</label>
              <input
                type="text"
                required
                value={shipping.recipientName}
                onChange={(e) => setShipping({ ...shipping, recipientName: e.target.value })}
                placeholder="Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-slate-700 mb-1">Primary Phone *</label>
              <input
                type="tel"
                required
                value={shipping.phone}
                onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                placeholder="+977-98XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
            <div>
              <label className="block text-slate-700 mb-1">Province *</label>
              <select
                value={shipping.province}
                onChange={(e) => setShipping({ ...shipping, province: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {NEPAL_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p} Province
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-700 mb-1">District *</label>
              <input
                type="text"
                required
                value={shipping.district}
                onChange={(e) => setShipping({ ...shipping, district: e.target.value })}
                placeholder="e.g. Kathmandu / Kaski / Morang"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="text-xs font-semibold">
            <label className="block text-slate-700 mb-1">Municipality & Ward *</label>
            <input
              type="text"
              required
              value={shipping.municipalityWard}
              onChange={(e) => setShipping({ ...shipping, municipalityWard: e.target.value })}
              placeholder="e.g. Kathmandu Metropolitan - Ward 4"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="text-xs font-semibold">
            <label className="block text-slate-700 mb-1">Street Address / Tole *</label>
            <input
              type="text"
              required
              value={shipping.streetAddress}
              onChange={(e) => setShipping({ ...shipping, streetAddress: e.target.value })}
              placeholder="e.g. Baluwatar Marg, House #24"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-semibold">
            <div>
              <label className="block text-slate-700 mb-1">Prominent Landmark (Optional)</label>
              <input
                type="text"
                value={shipping.landmark}
                onChange={(e) => setShipping({ ...shipping, landmark: e.target.value })}
                placeholder="e.g. Near Russian Embassy"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-slate-700 mb-1">Alternate Phone (Optional)</label>
              <input
                type="tel"
                value={shipping.alternatePhone}
                onChange={(e) => setShipping({ ...shipping, alternatePhone: e.target.value })}
                placeholder="e.g. 01-XXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {selectedAddressId === 'NEW' && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={saveAddressPref}
                onChange={(e) => setSaveAddressPref(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span>Save this delivery address to my address book for future orders</span>
            </label>
          )}

          <div className="text-xs font-semibold pt-2 border-t border-slate-100">
            <label className="block text-slate-700 mb-1">Notes for Courier / Dispatch</label>
            <textarea
              rows={2}
              value={shipping.customerNotes}
              onChange={(e) => setShipping({ ...shipping, customerNotes: e.target.value })}
              placeholder="Any specific delivery instructions or packaging requests..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Order Review & Place Button */}
        <div className="md:col-span-5 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 pb-3 border-b border-slate-100">
              Order Items ({items.length})
            </h3>

            <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
              {items.map((i) => (
                <div key={i.id} className="flex justify-between items-center text-xs">
                  <div className="pr-2">
                    <span className="font-semibold text-slate-800 block line-clamp-1">{i.productTitle}</span>
                    <span className="text-slate-400 text-[11px]">
                      {i.quantity}x @ ₹{i.unitPriceInr.toLocaleString()} ({i.platformName})
                    </span>
                  </div>
                  <span className="font-bold text-slate-900 font-mono">
                    ₹{(i.unitPriceInr * i.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            {/* Delivery Charge & Financial Summary */}
            {checkoutQuote && (
              <div className="space-y-2 py-3 border-y border-slate-100 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Merchant Subtotal (INR):</span>
                  <span className="font-mono font-semibold text-slate-800">₹{(checkoutQuote.totalInr ?? 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pegged Base (NPR):</span>
                  <span className="font-mono font-semibold text-slate-800">NPR {(checkoutQuote.baseNpr ?? 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Customs & Service Fee:</span>
                  <span className="font-mono font-semibold text-slate-800">
                    NPR {((checkoutQuote.customsFeeNpr || 0) + (checkoutQuote.serviceFeeNpr || 0)).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Delivery Charge ({totalWeight} kg):</span>
                  <span className="font-mono text-blue-700">
                    NPR {(checkoutQuote.deliveryChargeNpr ?? checkoutQuote.nepalDeliveryNpr ?? 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-100 font-black text-slate-900 text-sm">
                  <span>Total Landed NPR:</span>
                  <span className="font-mono text-emerald-700">
                    NPR {(checkoutQuote.grandTotalNpr ?? 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-blue-700 font-semibold">
                  <span>Advance Due Now (30%):</span>
                  <span className="font-mono">NPR {(checkoutQuote.advanceRequiredNpr ?? 0).toLocaleString()}</span>
                </div>
              </div>
            )}

            {isOversized && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>Sorry, we currently accept orders weighing up to 10 kg only.</span>
              </div>
            )}

            {checkoutQuote?.requiresAdminDeliveryConfig && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>Delivery pricing for orders between 5 kg and 10 kg is not configured. Please contact administrator.</span>
              </div>
            )}

            {hasMissingWeight && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>Product weight is missing for some items. Please set item weights before checkout.</span>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Next Step: eSewa QR / Bank Payment</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                After placing this order, you will receive your unique Order ID and payment instructions with official eSewa QR code and bank details to upload your deposit slip.
              </p>
            </div>

            <button
              type="submit"
              disabled={loadingOrder || orderSubmitted || isOversized || hasMissingWeight || checkoutQuote?.requiresAdminDeliveryConfig}
              className="w-full py-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 transition"
            >
              {loadingOrder ? 'Creating Order...' : orderSubmitted ? 'Order Placed ✓' : 'Confirm Order & View Payment QR'} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
