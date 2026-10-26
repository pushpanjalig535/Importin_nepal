'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Package, ArrowRight, ShieldCheck, Truck } from 'lucide-react';

export default function TrackPage() {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim()) return;
    router.push(`/orders/${orderNumber.trim().toUpperCase()}`);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-20 space-y-10">
      <div className="text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto shadow-sm">
          <Truck className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900">Track Your Shipment</h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Enter your Import in Nepal Order ID to check live fulfillment, customs clearance, and courier dispatch.
        </p>
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xl space-y-6">
        <form onSubmit={handleSearch} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Order ID / Number
            </label>
            <div className="relative flex items-center">
              <Package className="w-5 h-5 text-slate-400 absolute left-4" />
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. ION-2026-00101"
                className="w-full pl-12 pr-4 py-3.5 rounded-xl border border-slate-300 text-slate-900 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2"
          >
            Track Order Status <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500 gap-2">
          <span>Tip: Check your email or SMS receipt for your ION number.</span>
          <span className="font-semibold text-slate-700">Sample: <code>ION-2026-00101</code></span>
        </div>
      </div>
    </div>
  );
}
