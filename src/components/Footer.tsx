import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Phone, Mail, MapPin, CheckCircle, ExternalLink } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
          {/* Column 1: Brand & Trust */}
          <div className="space-y-4 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-lg">
                🇳P
              </div>
              <span className="font-bold text-xl text-white">Import in Nepal</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Your trusted cross-border partner for shopping from India&apos;s leading e-commerce platforms with direct doorstep delivery across all 7 provinces of Nepal.
            </p>
          </div>
          {/* Column 2: Supported Indian Stores */}
          <div>
            <h4 className="font-bold text-white text-sm uppercase tracking-wider mb-4">Supported Marketplaces</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="https://www.amazon.in" target="_blank" rel="noopener noreferrer" className="hover:text-white transition flex items-center gap-1.5">
                  Amazon India <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </li>
              <li>
                <a href="https://www.flipkart.com" target="_blank" rel="noopener noreferrer" className="hover:text-white transition flex items-center gap-1.5">
                  Flipkart <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </li>
              <li>
                <a href="https://www.myntra.com" target="_blank" rel="noopener noreferrer" className="hover:text-white transition flex items-center gap-1.5">
                  Myntra Fashion <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </li>
              <li>
                <a href="https://www.meesho.com" target="_blank" rel="noopener noreferrer" className="hover:text-white transition flex items-center gap-1.5">
                  Meesho Wholesale <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </li>
              <li>
                <a href="https://www.ajio.com" target="_blank" rel="noopener noreferrer" className="hover:text-white transition flex items-center gap-1.5">
                  Ajio Trends <ExternalLink className="w-3 h-3 text-slate-500" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Quick Links & Safety */}
          <div>
            <h4 className="font-bold text-white text-sm uppercase tracking-wider mb-4">Customer Resources</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/track" className="hover:text-white transition">Track My Order</Link>
              </li>
              <li>
                <Link href="/#calculator" className="hover:text-white transition">NPR Cost Estimator</Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-white transition">Import Process Explained</Link>
              </li>
              <li>
                <Link href="/#restricted" className="hover:text-white transition">Restricted & Prohibited Goods</Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition">Customer Portal</Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Kathmandu Hub */}
          <div>
            <h4 className="font-bold text-white text-sm uppercase tracking-wider mb-4">Support & Hub Address</h4>
            <div className="space-y-3 text-sm text-slate-400">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                <span>Janakpur</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-blue-400 flex-shrink-0" />
                <span>+977-9820061630</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-blue-400 flex-shrink-0" />
                <span>importinnepal5@gmail.com</span>
              </div>
              <div className="pt-2">
                <span className="text-xs font-semibold text-slate-300 block mb-1.5">Accepted Payment Methods:</span>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  <span className="bg-emerald-900/60 px-2.5 py-1 rounded-md border border-emerald-600/40 text-emerald-300">eSewa QR</span>
                  <span className="bg-blue-900/60 px-2.5 py-1 rounded-md border border-blue-600/40 text-blue-300">Bank Payment</span>
                  <span className="bg-amber-900/60 px-2.5 py-1 rounded-md border border-amber-600/40 text-amber-300">Doorstep COD</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Disclaimer & Bottom Bar */}
        <div className="pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} Import in Nepal All rights reserved.
          </p>
          <p className="text-center md:text-right max-w-xl text-[11px] text-slate-500">
            Disclaimer: Import in Nepal is an independent procurement and cross-border concierge logistics agency. Brand logos such as Amazon, Flipkart, Meesho, Myntra and other websites are trademarks of their respective proprietors.
          </p>
        </div>
      </div>
    </footer>
  );
}
