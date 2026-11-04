'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Trash2, Plus, Minus, ArrowRight, ShoppingBag, ShieldCheck, Truck, AlertCircle } from 'lucide-react';
import { useCartStore } from '@/lib/cart-store';

export default function CartPage() {
  const router = useRouter();
  const { items, region, removeItem, updateQuantity, setRegion, clearCart } = useCartStore();

  const [quote, setQuote] = useState<any>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);

  // Re-calculate aggregated cart quote whenever items or region change
  useEffect(() => {
    if (items.length === 0) {
      setQuote(null);
      return;
    }

    const totalInr = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
    const hasMissingWeight = items.some((item) => item.weightKg === undefined || item.weightKg === null || Number(item.weightKg) <= 0);
    const totalWeight = items.reduce((sum, item) => sum + (Number(item.weightKg) || 0) * item.quantity, 0);

    if (hasMissingWeight) {
      setQuote({
        isWeightMissing: true,
        errorMessage: 'Weight is missing for some items in your cart. Please set item weight.',
      });
      return;
    }

    setLoadingQuote(true);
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
        setQuote(data);
        setLoadingQuote(false);
      })
      .catch(() => setLoadingQuote(false));
  }, [items, region]);

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto shadow-sm">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">Your Cart is Empty</h2>
        <p className="text-slate-500 text-sm max-w-md mx-auto">
          You haven&apos;t added any products yet. Paste a link from Amazon India, Flipkart, or Meesho to get started!
        </p>
        <Link
          href="/#import-box"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition"
        >
          Import a Product Link <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">Shopping Cart</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review your imported Indian items and transparent cost breakdown.
          </p>
        </div>
        <button
          onClick={clearCart}
          className="text-xs text-red-600 hover:text-red-800 font-semibold flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear Cart
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Cart Items List */}
        <div className="lg:col-span-7 space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-4 sm:p-5 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-4 items-center"
            >
              <div className="w-20 h-20 rounded-xl bg-slate-50 border border-slate-100 flex-shrink-0 flex items-center justify-center p-1.5 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.productImageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60'}
                  alt={item.productTitle}
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div className="flex-1 space-y-1 w-full text-center sm:text-left">
                <span className="text-[10px] font-bold text-blue-600 uppercase bg-blue-50 px-2 py-0.5 rounded-full">
                  {item.platformName}
                </span>
                <h3 className="font-bold text-sm text-slate-900 line-clamp-2">{item.productTitle}</h3>
                {item.variantNotes && (
                  <p className="text-xs text-slate-500 italic">{item.variantNotes}</p>
                )}
                <div className="flex items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-slate-700 pt-1">
                  <span>Unit: ₹{item.unitPriceInr.toLocaleString()} INR</span>
                  <span>Weight: {item.weightKg} kg</span>
                </div>
              </div>

              <div className="flex sm:flex-col items-center justify-between gap-3 w-full sm:w-auto">
                <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    className="p-1.5 hover:bg-slate-200 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-xs font-bold text-slate-900">{item.quantity}</span>
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    className="p-1.5 hover:bg-slate-200 text-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-right">
                  <span className="font-black text-sm text-slate-900 block font-mono">
                    ₹{(item.unitPriceInr * item.quantity).toLocaleString()}
                  </span>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-[11px] text-red-500 hover:text-red-700 underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Destination Region Picker */}
          <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
            <span className="text-xs font-bold text-slate-700 block">Select Nepal Delivery Destination</span>
            <div className="grid grid-cols-2 gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setRegion('KATHMANDU_VALLEY')}
                className={`p-3 rounded-xl border text-center transition ${
                  region === 'KATHMANDU_VALLEY'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                Kathmandu Valley
              </button>
              <button
                type="button"
                onClick={() => setRegion('OUTSIDE_VALLEY')}
                className={`p-3 rounded-xl border text-center transition ${
                  region === 'OUTSIDE_VALLEY'
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                Outside Valley Districts
              </button>
            </div>
          </div>
        </div>

        {/* Order Summary & Pricing Breakdown */}
        <div className="lg:col-span-5">
          {quote && (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5 sticky top-24">
              <h3 className="font-extrabold text-base text-slate-900 pb-3 border-b border-slate-100">
                Landed Cost Breakdown
              </h3>

              <div className="space-y-2.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Merchant Total (INR):</span>
                  <span className="font-mono font-semibold text-slate-900">₹{(quote.totalInr ?? 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pegged Base (NPR @ {quote.exchangeRate ?? 1.62}):</span>
                  <span className="font-mono font-semibold text-slate-900">NPR {(quote.baseNpr ?? 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Customs Duty ({quote.customsDutyPercent ?? 0}% tier):</span>
                  <span className="font-mono font-semibold text-slate-900">NPR {(quote.customsFeeNpr ?? 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Service Fee ({quote.serviceChargePercent ?? 0}%):</span>
                  <span className="font-mono font-semibold text-slate-900">NPR {(quote.serviceFeeNpr ?? 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Charge ({quote.weightKg ?? 0} kg):</span>
                  <span className="font-mono font-semibold text-slate-900">
                    NPR {(quote.deliveryChargeNpr ?? quote.nepalDeliveryNpr ?? 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <div className="flex justify-between items-center text-sm font-bold text-slate-900">
                  <span>Grand Total (Estimated Landed):</span>
                  <span className="text-xl font-black text-slate-950 font-mono">
                    NPR {quote.grandTotalNpr ? (quote.grandTotalNpr).toLocaleString() : '—'}
                  </span>
                </div>
              </div>

              {/* Advance & COD Highlights */}
              {quote.grandTotalNpr > 0 && (
                <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-blue-900">Advance Due Now (30%):</span>
                    <span className="font-black text-base text-blue-950 font-mono">
                      NPR {(quote.advanceRequiredNpr ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-slate-600">
                    <span>Remaining Balance (COD):</span>
                    <span className="font-bold text-slate-900 font-mono">
                      NPR {(quote.codRemainingNpr ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-700 pt-1">
                    Pay advance via eSewa QR or Bank. The remaining balance is collected at your doorstep.
                  </p>
                </div>
              )}

              {quote.isOversized && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>Sorry, we currently accept orders weighing up to 10 kg only.</span>
                </div>
              )}

              {quote.requiresAdminDeliveryConfig && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>Delivery pricing for orders between 5 kg and 10 kg is not configured. Please contact administration.</span>
                </div>
              )}

              {quote.isWeightMissing && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>{quote.errorMessage || 'Please specify weight for all items in your cart.'}</span>
                </div>
              )}

              {quote.isBelowMinimum && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                  <span>
                    Minimum order total is NPR {(quote.minimumOrderValueNpr ?? 0).toLocaleString()}. Add more items to proceed.
                  </span>
                </div>
              )}

              <button
                disabled={quote.isBelowMinimum || loadingQuote || quote.isOversized || quote.isWeightMissing || quote.requiresAdminDeliveryConfig}
                onClick={() => router.push('/checkout')}
                className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition"
              >
                Proceed to Checkout <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
