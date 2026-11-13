'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Truck,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Calculator,
  Plus,
  HelpCircle,
  Clock,
  Layers,
  ChevronRight,
  Info
} from 'lucide-react';
import { useCartStore } from '@/lib/cart-store';

interface ScrapeResult {
  success: boolean;
  platform: string;
  url: string;
  title: string;
  priceInr: number;
  imageUrl: string;
  brand?: string;
  requiresManualInput?: boolean;
  isRestricted?: boolean;
  restrictedReason?: string;
  warning?: string;
  message?: string;
}

interface QuoteResult {
  priceInr: number;
  totalInr: number;
  exchangeRate: number;
  baseNpr: number;
  customsDutyPercent: number;
  customsFeeNpr: number;
  serviceChargePercent: number;
  serviceFeeNpr: number;
  weightKg: number;
  internationalFreightNpr: number;
  nepalDeliveryNpr: number;
  deliveryChargeNpr?: number;
  grandTotalNpr: number;
  advanceRequiredNpr: number;
  codRemainingNpr: number;
  isBelowMinimum: boolean;
  minimumOrderValueNpr: number;
  isOversized?: boolean;
  isWeightMissing?: boolean;
  requiresAdminDeliveryConfig?: boolean;
  errorMessage?: string;
}

export default function HomePage() {
  const router = useRouter();
  const addItemToCart = useCartStore((state) => state.addItem);

  // Link Importer State
  const [importUrl, setImportUrl] = useState('');
  const [loadingScrape, setLoadingScrape] = useState(false);
  const [scrapedData, setScrapedData] = useState<ScrapeResult | null>(null);
  const [quote, setQuote] = useState<QuoteResult | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    title: '',
    priceInr: '',
    platform: 'Flipkart',
    imageUrl: '',
    weightKg: '',
    variantNotes: '',
  });

  // Interactive Live Calculator State
  const [calcInr, setCalcInr] = useState<number>(2500);
  const [calcWeight, setCalcWeight] = useState<number>(0.8);
  const [calcRegion, setCalcRegion] = useState<'KATHMANDU_VALLEY' | 'OUTSIDE_VALLEY'>('KATHMANDU_VALLEY');
  const [calcResult, setCalcResult] = useState<QuoteResult | null>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  // Dynamic Settings
  const [exchangeRate, setExchangeRate] = useState<number>(1.62);
  const [platforms, setPlatforms] = useState<any[]>([
    { name: 'Amazon India', domain: 'amazon.in', url: 'https://www.amazon.in' },
    { name: 'Flipkart', domain: 'flipkart.com', url: 'https://www.flipkart.com' },
    { name: 'Meesho', domain: 'meesho.com', url: 'https://www.meesho.com' },
    { name: 'Myntra', domain: 'myntra.com', url: 'https://www.myntra.com' },
    { name: 'Ajio', domain: 'ajio.com', url: 'https://www.ajio.com' },
    { name: 'Nykaa', domain: 'nykaa.com', url: 'https://www.nykaa.com' },
  ]);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data.activeExchangeRate) setExchangeRate(data.activeExchangeRate);
        if (data.platforms && data.platforms.length > 0) {
          setPlatforms(
            data.platforms.map((p: any) => ({
              name: p.name,
              domain: p.domain,
              url: `https://${p.domain}`,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  // Update live calculator whenever inputs change
  useEffect(() => {
    setCalcLoading(true);
    const timer = setTimeout(() => {
      fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          priceInr: calcInr,
          weightKg: calcWeight,
          region: calcRegion,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          setCalcResult(data);
          setCalcLoading(false);
        })
        .catch(() => setCalcLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [calcInr, calcWeight, calcRegion]);

  // Handle URL Scrape / Import
  const extractUrlsFromText = (text: string): string[] => {
    const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi) || [];
    return matches.map((u) => u.replace(/[.,;:!?)]+$/, ''));
  };

  const handleImportLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUrl.trim() || loadingScrape) return;

    const urls = extractUrlsFromText(importUrl);
    if (urls.length === 0) {
      alert('No valid product URL found in your input. Please paste a product link (e.g., https://amazon.in/dp/...).');
      return;
    }

    // Use the first URL found
    const urlToScrape = urls[0];

    setLoadingScrape(true);
    setScrapedData(null);
    setQuote(null);

    try {
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToScrape }),
      });
      const data: ScrapeResult = await res.json();
      setScrapedData(data);

      if (data.requiresManualInput || !data.priceInr || data.priceInr <= 0) {
        // Open manual fallback modal with whatever was extracted
        setManualForm((prev) => ({
          ...prev,
          title: data.title || '',
          imageUrl: data.imageUrl || '',
          platform: data.platform || 'Amazon India',
          weightKg: prev.weightKg || '0.5',
        }));
        setShowManualModal(true);
      } else {
        // Product price and details extracted automatically: fetch NPR calculation directly
        const defaultWeight = 0.5;
        const qRes = await fetch('/api/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ priceInr: data.priceInr, weightKg: defaultWeight }),
        });
        const qData = await qRes.json();
        setQuote(qData);
        setManualForm((prev) => ({
          ...prev,
          title: data.title || '',
          priceInr: String(data.priceInr),
          imageUrl: data.imageUrl || '',
          platform: data.platform || 'Amazon India',
          weightKg: String(defaultWeight),
        }));
      }
    } catch (err) {
      setShowManualModal(true);
    } finally {
      setLoadingScrape(false);
    }
  };

  // Add Scraped Product to Cart
  const handleAddToCart = (buyNow: boolean = false) => {
    if (!scrapedData && !quote) return;
    addItemToCart({
      platformName: scrapedData?.platform || 'Indian Merchant',
      productTitle: scrapedData?.title || 'Imported Product',
      productUrl: scrapedData?.url || importUrl,
      productImageUrl: scrapedData?.imageUrl || '/uploads/sample-product.jpg',
      unitPriceInr: scrapedData?.priceInr || 0,
      quantity: 1,
      weightKg: quote.weightKg,
    });

    if (buyNow) {
      router.push('/cart');
    } else {
      alert('Product added to your cart! You can view it by clicking Cart above.');
    }
  };

  // Submit Manual Form
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(manualForm.priceInr);
    const weightNum = parseFloat(manualForm.weightKg);

    if (!manualForm.title.trim() || isNaN(priceNum) || priceNum <= 0) {
      alert('Please enter a valid title and price in INR.');
      return;
    }

    if (isNaN(weightNum) || weightNum <= 0) {
      alert('Please enter a valid estimated weight in kg.');
      return;
    }

    if (weightNum > 10.0) {
      alert('Sorry, we currently accept orders weighing up to 10 kg only.');
      return;
    }

    const qRes = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ priceInr: priceNum, weightKg: weightNum }),
    });
    const qData = await qRes.json();

    setScrapedData({
      success: true,
      platform: manualForm.platform,
      url: importUrl || 'https://' + manualForm.platform.toLowerCase() + '.com',
      title: manualForm.title,
      priceInr: priceNum,
      imageUrl: manualForm.imageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60',
    });
    setQuote(qData);
    setShowManualModal(false);
  };

  return (
    <div className="space-y-20 pb-24">
      {/* 1. Hero Section & Link Importer */}
      <section className="relative bg-gradient-to-b from-blue-900 via-nepal-blue to-slate-900 text-white pt-16 pb-28 px-4 overflow-hidden">
        {/* Glow decoration */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-blue-500/20 blur-[130px] rounded-full pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/20 text-xs font-semibold text-blue-200">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Official Peg: ₹1.00 INR = NPR {exchangeRate.toFixed(2)} (Zero Hidden Fees)</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
            Buy From <span className="text-amber-400">Amazon India, Flipkart & Meesho</span>. Delivered to Nepal.
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Paste any Indian product link below. Get an instant, fully transparent price estimate in NPR, pay an advance with eSewa QR, and track your package to your doorstep.
          </p>

          {/* Link Import Box */}
          <div id="import-box" className="pt-4 max-w-3xl mx-auto">
            <form
              onSubmit={handleImportLink}
              className="p-2 sm:p-2.5 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-2xl flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-5 h-5 text-slate-400 absolute left-4" />
                <input
                  type="text"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  onPaste={(e) => {
                    // Auto-submit after paste if it contains a URL
                    setTimeout(() => {
                      const pasted = e.currentTarget.value;
                      if (/https?:\/\//i.test(pasted)) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }, 50);
                  }}
                  placeholder="Paste product link or message with link (e.g., 'Check this: https://amazon.in/dp/...')"
                  className="w-full pl-11 pr-4 py-3.5 bg-white rounded-xl text-slate-900 text-sm font-medium placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <button
                type="submit"
                disabled={loadingScrape}
                className="px-6 py-3.5 bg-nepal-red hover:bg-red-700 text-white font-bold text-sm rounded-xl shadow-lg shadow-red-900/40 flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                {loadingScrape ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Extracting Details...</span>
                  </>
                ) : (
                  <>
                    <span>Get NPR Quote</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400 pt-3">
              <span>Supported:</span>
              <span className="font-semibold text-slate-200">Flipkart</span>
              <span>•</span>
              <span className="font-semibold text-slate-200">Amazon.in</span>
              <span>•</span>
              <span className="font-semibold text-slate-200">Meesho</span>
              <span>•</span>
              <span className="font-semibold text-slate-200">Myntra</span>
              <span>•</span>
              <span className="font-semibold text-slate-200">Ajio</span>
              <button
                type="button"
                onClick={() => setShowManualModal(true)}
                className="ml-2 text-blue-300 hover:text-white underline font-medium"
              >
                Enter manually instead?
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Scraped Product Preview & Live Breakdown Card */}
      {scrapedData && quote && (
        <section className="max-w-4xl mx-auto px-4 -mt-20 relative z-20">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 sm:p-8 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold uppercase">
                  {scrapedData.platform}
                </span>
                <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Quote Ready
                </span>
              </div>
              <a
                href={scrapedData.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-slate-500 hover:text-blue-600 flex items-center gap-1"
              >
                View on {scrapedData.platform} <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {scrapedData.isRestricted && (
              <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>Notice: {scrapedData.restrictedReason}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6">
              {/* Product Visual */}
              <div className="md:col-span-4 flex flex-col items-center">
                <div className="w-full aspect-square rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={scrapedData.imageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60'}
                    alt={scrapedData.title}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <p className="text-xs text-slate-400 mt-2 text-center">Estimated weight: {quote.weightKg} kg</p>
              </div>

              {/* Cost & Quote Breakdown */}
              <div className="md:col-span-8 space-y-4">
                <h3 className="font-bold text-lg text-slate-900 leading-snug">{scrapedData.title}</h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">Merchant Price</span>
                    <strong className="text-sm text-slate-900">₹{(scrapedData.priceInr ?? 0).toLocaleString()} INR</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Pegged Base</span>
                    <strong className="text-sm text-slate-900">NPR {(quote.baseNpr ?? 0).toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Customs ({quote.customsDutyPercent ?? 0}%)</span>
                    <strong className="text-sm text-slate-900">NPR {(quote.customsFeeNpr ?? 0).toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Service Fee ({quote.serviceChargePercent ?? 0}%)</span>
                    <strong className="text-sm text-slate-900">NPR {(quote.serviceFeeNpr ?? 0).toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Delivery Charge</span>
                    <strong className="text-sm text-slate-900">
                      NPR {(quote.deliveryChargeNpr ?? quote.nepalDeliveryNpr ?? 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="bg-emerald-50 p-1.5 rounded-lg border border-emerald-200">
                    <span className="text-emerald-700 font-semibold block">Total Estimated</span>
                    <strong className="text-sm text-emerald-900 font-extrabold">
                      NPR {(quote.grandTotalNpr ?? 0).toLocaleString()}
                    </strong>
                  </div>
                </div>

                {quote.isOversized && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
                    <span>Sorry, we currently accept orders weighing up to 10 kg only.</span>
                  </div>
                )}

                {quote.requiresAdminDeliveryConfig && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                    <span>Delivery pricing for orders between 5 kg and 10 kg has not been configured. Please contact administration.</span>
                  </div>
                )}

                {/* Advance & COD Breakdown Box */}
                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row justify-between items-center gap-3">
                  <div>
                    <span className="text-xs text-blue-700 font-semibold block">Pay Advance Now (30%)</span>
                    <span className="text-xl font-black text-blue-950">
                      NPR {(quote.advanceRequiredNpr ?? 0).toLocaleString()}
                    </span>
                    <span className="text-[11px] text-blue-600 block">via eSewa QR or Bank Payment</span>
                  </div>
                  <div className="text-center sm:text-right">
                    <span className="text-xs text-slate-600 font-medium block">Remaining Balance (COD)</span>
                    <span className="text-base font-bold text-slate-800">
                      NPR {(quote.codRemainingNpr ?? 0).toLocaleString()}
                    </span>
                    <span className="text-[11px] text-slate-500 block">Pay at delivery in Nepal</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    disabled={quote.isOversized || quote.isWeightMissing || quote.requiresAdminDeliveryConfig}
                    onClick={() => handleAddToCart(false)}
                    className="flex-1 py-3 px-4 rounded-xl border border-slate-300 font-bold text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 flex items-center justify-center gap-2 transition"
                  >
                    <Plus className="w-4 h-4" /> Add to Cart
                  </button>
                  <button
                    disabled={quote.isOversized || quote.isWeightMissing || quote.requiresAdminDeliveryConfig}
                    onClick={() => handleAddToCart(true)}
                    className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-sm text-white disabled:opacity-50 shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition"
                  >
                    Proceed to Checkout <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. Supported Indian Shopping Platforms with 1-Click Browse Links */}
      <section id="stores" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-10">
          <span className="text-xs font-bold text-blue-600 uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
            Direct Merchant Links
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900">
            Browse Your Favorite Indian Stores
          </h2>
          <p className="text-slate-500 max-w-xl mx-auto text-sm">
            Visit any store below, find what you love, and simply copy the product link into our import bar above!
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {platforms.map((plat, idx) => (
            <a
              key={idx}
              href={plat.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group p-5 bg-white rounded-2xl border border-slate-200 hover:border-blue-400 hover:shadow-xl transition-all flex flex-col items-center text-center justify-between"
            >
              <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-xl font-bold group-hover:scale-110 transition-transform">
                🛍️
              </div>
              <div className="mt-3">
                <h4 className="font-bold text-sm text-slate-900 group-hover:text-blue-600 transition">
                  {plat.name}
                </h4>
                <p className="text-[11px] text-slate-400">{plat.domain}</p>
              </div>
              <span className="mt-4 text-[11px] font-semibold text-blue-600 flex items-center gap-1 group-hover:underline">
                Shop Store <ExternalLink className="w-3 h-3" />
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* 4. Interactive Live Price Estimator & Calculator Widget */}
      <section id="calculator" className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-br from-slate-900 to-nepal-blue rounded-3xl text-white p-6 sm:p-10 shadow-2xl relative overflow-hidden">
          <div className="max-w-xl space-y-2 mb-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-blue-200">
              <Calculator className="w-3.5 h-3.5 text-amber-300" />
              <span>Transparent Math Engine</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold">Instant NPR Price Estimator</h3>
            <p className="text-xs sm:text-sm text-slate-300">
              Adjust the sliders below to simulate the exact landed cost in Nepal for any item.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Input Controls */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span>Product Price in India</span>
                  <span className="text-amber-300 font-bold">₹{calcInr.toLocaleString()} INR</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="50000"
                  step="100"
                  value={calcInr}
                  onChange={(e) => setCalcInr(Number(e.target.value))}
                  className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>₹200</span>
                  <span>₹25,000</span>
                  <span>₹50,000</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span>Estimated Weight</span>
                  <span className="text-amber-300 font-bold">{calcWeight} kg</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="10.0"
                  step="0.2"
                  value={calcWeight}
                  onChange={(e) => setCalcWeight(Number(e.target.value))}
                  className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>0.2 kg (T-Shirt/Watch)</span>
                  <span>5 kg (Microwave/Mixer)</span>
                  <span>10 kg</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">Destination Region in Nepal</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setCalcRegion('KATHMANDU_VALLEY')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                      calcRegion === 'KATHMANDU_VALLEY'
                        ? 'bg-blue-600 border-blue-400 text-white shadow'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Kathmandu Valley (KTM / Lalitpur / Bhaktapur)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalcRegion('OUTSIDE_VALLEY')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                      calcRegion === 'OUTSIDE_VALLEY'
                        ? 'bg-blue-600 border-blue-400 text-white shadow'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Outside Valley (Pokhara, Biratnagar, Chitwan, etc.)
                  </button>
                </div>
              </div>
            </div>

            {/* Live Calculation Output Card */}
            <div className="lg:col-span-6">
              {calcLoading ? (
                <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-8 text-center text-white/70">
                  <span className="text-sm">Calculating live landed cost...</span>
                </div>
              ) : calcResult && calcResult.baseNpr !== undefined ? (
                <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-5 space-y-4">
                  <div className="flex justify-between items-center pb-3 border-b border-white/10 text-xs">
                    <span className="text-slate-300">Pegged Currency Base:</span>
                    <strong className="text-white font-mono">₹{calcResult.priceInr ?? 0} × {calcResult.exchangeRate ?? 1.62} = NPR {(calcResult.baseNpr ?? 0).toLocaleString()}</strong>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-slate-300">
                      <span>Customs Duty ({calcResult.customsDutyPercent ?? 0}% tier):</span>
                      <span className="text-white font-mono">NPR {(calcResult.customsFeeNpr ?? 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Import in Nepal Service Fee ({calcResult.serviceChargePercent ?? 0}%):</span>
                      <span className="text-white font-mono">NPR {(calcResult.serviceFeeNpr ?? 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Delivery Charge ({calcResult.weightKg ?? 0} kg):</span>
                      <span className="text-white font-mono">
                        {calcResult.requiresAdminDeliveryConfig
                          ? 'Admin Config Required'
                          : `NPR ${(calcResult.deliveryChargeNpr ?? calcResult.nepalDeliveryNpr ?? 0).toLocaleString()}`}
                      </span>
                    </div>
                  </div>

                  {calcResult.isOversized && (
                    <div className="p-3 bg-red-500/20 text-red-200 border border-red-500/40 rounded-xl text-xs font-bold">
                      Sorry, we currently accept orders weighing up to 10 kg only.
                    </div>
                  )}

                  {calcResult.requiresAdminDeliveryConfig && (
                    <div className="p-3 bg-amber-500/20 text-amber-200 border border-amber-500/40 rounded-xl text-xs font-semibold">
                      Delivery pricing for orders between 5 kg and 10 kg has not been configured.
                    </div>
                  )}

                  <div className="pt-3 border-t border-white/20 flex justify-between items-end">
                    <div>
                      <span className="text-xs text-amber-300 font-bold block">Estimated Landed NPR</span>
                      <span className="text-2xl font-black text-white">
                        NPR {(calcResult.grandTotalNpr ?? 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-emerald-400 font-semibold block">Advance Deposit (30%)</span>
                      <span className="text-lg font-bold text-emerald-300 font-mono">
                        NPR {(calcResult.advanceRequiredNpr ?? 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-300 block">Remaining COD: NPR {(calcResult.codRemainingNpr ?? 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* 5. How It Works (4 Clear Steps) */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-12">
          <span className="text-xs font-bold text-nepal-red uppercase tracking-widest bg-red-50 px-3 py-1 rounded-full border border-red-200">
            Simple 4-Step Journey
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900">
            How Import in Nepal Works
          </h2>
          <p className="text-slate-500 max-w-xl mx-auto text-sm">
            Zero hassle with Indian credit cards or border customs agents. We handle end-to-end purchasing and delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Step 1 */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm relative space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 font-black text-lg flex items-center justify-center">
              1
            </div>
            <h4 className="font-bold text-base text-slate-900">Paste Product Link</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Find any item on Amazon India, Flipkart, Meesho, or Myntra. Paste the link into our search bar for an immediate NPR quotation.
            </p>
          </div>

          {/* Step 2 */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm relative space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 font-black text-lg flex items-center justify-center">
              2
            </div>
            <h4 className="font-bold text-base text-slate-900">Pay 30% Advance</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Scan our official eSewa QR or transfer to our Nabil Bank account. Submit your reference number and slip screenshot.
            </p>
          </div>

          {/* Step 3 */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm relative space-y-3">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 font-black text-lg flex items-center justify-center">
              3
            </div>
            <h4 className="font-bold text-base text-slate-900">Procurement & Clearing</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Our accounts team verifies payment receipt, orders the item from the merchant, and completes legal Nepal border customs transit.
            </p>
          </div>

          {/* Step 4 */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-sm relative space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 font-black text-lg flex items-center justify-center">
              4
            </div>
            <h4 className="font-bold text-base text-slate-900">Doorstep Delivery + COD</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Receive your package at your address in Nepal and conveniently settle the remaining 70% balance via Cash on Delivery (COD).
            </p>
          </div>
        </div>
      </section>

      {/* 6. Prohibited & Restricted Items Guidance */}
      <section id="restricted" className="max-w-5xl mx-auto px-4">
        <div className="p-6 sm:p-8 bg-amber-50/60 rounded-3xl border border-amber-200/80">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-amber-950">Nepal Customs Compliance Notice</h3>
              <p className="text-xs text-amber-800">Please review restricted goods before placing an order.</p>
            </div>
          </div>
          <p className="text-xs text-amber-900 leading-relaxed">
            Due to Nepal Department of Customs and international aviation regulations, the following items cannot be shipped or require special commercial clearances:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-4 text-xs font-semibold text-amber-900">
            <div className="flex items-center gap-2">❌ Drones & Aircrafts (CAAN Permit needed)</div>
            <div className="flex items-center gap-2">❌ E-Cigarettes & Vapes</div>
            <div className="flex items-center gap-2">❌ Gold, Silver & Precious Bullion</div>
            <div className="flex items-center gap-2">❌ Flammable Liquids & Explosives</div>
            <div className="flex items-center gap-2">⚠️ Agricultural Seeds (Quarantine needed)</div>
            <div className="flex items-center gap-2">⚠️ Loose Lithium Ion Batteries</div>
          </div>
        </div>
      </section>

      {/* Manual Entry Fallback Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-lg text-slate-900">Manual Product Details</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Merchant security prevented automatic extraction. Enter details from your screen to calculate quote.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-4 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">Shopping Platform</label>
                <select
                  value={manualForm.platform}
                  onChange={(e) => setManualForm({ ...manualForm, platform: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm"
                >
                  <option value="Amazon India">Amazon India</option>
                  <option value="Flipkart">Flipkart</option>
                  <option value="Meesho">Meesho</option>
                  <option value="Myntra">Myntra</option>
                  <option value="Ajio">Ajio</option>
                  <option value="Nykaa">Nykaa</option>
                  <option value="Other">Other Indian Store</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Product Title / Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. boAt Rockerz 450 Bluetooth Headphones"
                  value={manualForm.title}
                  onChange={(e) => setManualForm({ ...manualForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1">Price on Indian Site (₹ INR) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    placeholder="e.g. 1499"
                    value={manualForm.priceInr}
                    onChange={(e) => setManualForm({ ...manualForm, priceInr: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1">Estimated Weight (kg) *</label>
                  <input
                    type="number"
                    required
                    min="0.1"
                    max="10.0"
                    step="0.1"
                    placeholder="e.g. 0.8"
                    value={manualForm.weightKg}
                    onChange={(e) => setManualForm({ ...manualForm, weightKg: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm font-mono"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Maximum accepted weight: 10 kg</p>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Variant Notes (Size, Color, Model)</label>
                <input
                  type="text"
                  placeholder="e.g. Size UK 9, Color Black"
                  value={manualForm.variantNotes}
                  onChange={(e) => setManualForm({ ...manualForm, variantNotes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Product Image Link (Optional)</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={manualForm.imageUrl}
                  onChange={(e) => setManualForm({ ...manualForm, imageUrl: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="flex-1 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-500/20 transition"
                >
                  Calculate NPR Quote
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
