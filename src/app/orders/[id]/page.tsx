'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Package,
  Clock,
  CheckCircle2,
  AlertCircle,
  Copy,
  Upload,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  Truck,
  CreditCard,
  Building,
  QrCode,
  MapPin,
  Maximize2,
  X,
  Phone,
  MessageCircle
} from 'lucide-react';

export default function OrderDetailsPage() {
  const params = useParams();
  const orderId = params.id as string;

  const [order, setOrder] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [zoomQr, setZoomQr] = useState(false);

  // Proof Upload Form
  const [paymentMethod, setPaymentMethod] = useState<'ESEWA_QR' | 'BANK_TRANSFER'>('ESEWA_QR');
  const [transactionRef, setTransactionRef] = useState('');
  const [submittedAmount, setSubmittedAmount] = useState('');
  const [customerRemarks, setCustomerRemarks] = useState('');
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [copiedField, setCopiedField] = useState('');

  const fetchOrder = () => {
    fetch(`/api/orders/${orderId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Order not found');
        return res.json();
      })
      .then((data) => {
        setOrder(data.order);
        setSubmittedAmount(String(data.order.advanceRequiredNpr));
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchOrder();

    // Fetch payment configuration (bank & eSewa details)
    fetch('/api/admin/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data.businessSetting) setConfig(data.businessSetting);
      })
      .catch(() => {});
  }, [orderId]);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(''), 2000);
  };

  const handleProofSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transactionRef.trim()) {
      alert('Please enter your transaction reference number (UTR or eSewa Ref ID).');
      return;
    }

    setUploading(true);
    setUploadSuccess(false);

    try {
      const formData = new FormData();
      formData.append('paymentMethod', paymentMethod);
      formData.append('transactionReference', transactionRef.trim());
      formData.append('submittedAmountNpr', submittedAmount || String(order.advanceRequiredNpr));
      formData.append('customerRemarks', customerRemarks);
      if (slipFile) {
        formData.append('slip', slipFile);
      }

      const res = await fetch(`/api/orders/${order.id}/proof`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit proof');

      setUploadSuccess(true);
      fetchOrder();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-slate-500 text-sm">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        Loading order details...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900">Order Not Found</h2>
        <p className="text-slate-500 text-xs">
          Could not find an order matching identifier <strong>{orderId}</strong>.
        </p>
        <Link href="/" className="inline-block px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
          Go to Home
        </Link>
      </div>
    );
  }

  const qrImageUrl = config?.esewaQrImageUrl || '/upload/qr/esewa-qr.png';

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DELIVERED':
        return <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full">DELIVERED</span>;
      case 'PAYMENT_VERIFIED':
      case 'ORDERED_IN_INDIA':
      case 'RECEIVED_INDIAN_WAREHOUSE':
      case 'IN_TRANSIT_TO_BORDER':
      case 'CUSTOMS_CLEARING':
      case 'RECEIVED_KATHMANDU_HUB':
      case 'OUT_FOR_DELIVERY':
        return <span className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-bold rounded-full">{status.replace(/_/g, ' ')}</span>;
      case 'PAYMENT_UNDER_VERIFICATION':
        return <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full">VERIFYING PAYMENT</span>;
      case 'PENDING_PAYMENT_PROOF':
        return <span className="px-3 py-1 bg-rose-100 text-rose-800 text-xs font-bold rounded-full">PAYMENT PROOF NEEDED</span>;
      default:
        return <span className="px-3 py-1 bg-slate-100 text-slate-800 text-xs font-bold rounded-full">{status}</span>;
    }
  };

  const deliveryAddr = order.deliveryAddress;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900">{order.orderNumber}</h1>
            {getStatusBadge(order.status)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Placed on {new Date(order.createdAt).toLocaleDateString()} • Customer: {order.customer?.fullName} ({order.customer?.phone || 'No phone'})
          </p>
        </div>
        <Link
          href="/dashboard"
          className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
        >
          View All Orders <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* WhatsApp Order Action Banner */}
      {order.whatsAppUrl && (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-white/20 rounded-xl">
                <MessageCircle className="w-5 h-5 text-white" />
              </span>
              <h2 className="text-lg font-black tracking-wide">Continue Order on WhatsApp</h2>
            </div>
            <p className="text-xs text-emerald-100 max-w-xl leading-relaxed">
              Send your order details and clickable product links directly to our official support line for instant verification and procurement confirmation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <a
              href={order.whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 md:flex-none px-6 py-3.5 bg-white text-emerald-800 hover:bg-emerald-50 font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg transition flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4 text-emerald-700" />
              Continue to WhatsApp
            </a>

            <button
              onClick={() => {
                const timeline = document.getElementById('fulfillment-timeline');
                if (timeline) timeline.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-5 py-3.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider rounded-2xl transition border border-white/20"
            >
              View My Order
            </button>
          </div>
        </div>
      )}

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-400 block uppercase">Grand Total (Landed)</span>
          <span className="text-lg font-black text-slate-900 font-mono">
            NPR {order.grandTotalNpr.toLocaleString()}
          </span>
        </div>
        <div className="p-4 bg-blue-50/70 rounded-2xl border border-blue-200">
          <span className="text-[11px] font-semibold text-blue-600 block uppercase">Advance Required</span>
          <span className="text-lg font-black text-blue-950 font-mono">
            NPR {order.advanceRequiredNpr.toLocaleString()}
          </span>
        </div>
        <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200">
          <span className="text-[11px] font-semibold text-emerald-600 block uppercase">Advance Paid</span>
          <span className="text-lg font-black text-emerald-900 font-mono">
            NPR {order.advancePaidNpr.toLocaleString()}
          </span>
        </div>
        <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200">
          <span className="text-[11px] font-semibold text-amber-700 block uppercase">COD Remaining</span>
          <span className="text-lg font-black text-amber-950 font-mono">
            NPR {order.codRemainingNpr.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Destination Delivery Address Section */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
          <MapPin className="w-4 h-4 text-blue-600" /> Delivery Destination in Nepal
        </h3>
        {deliveryAddr && deliveryAddr.isRecorded ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">Recipient</span>
              <strong className="text-slate-900 text-sm">{deliveryAddr.recipientName}</strong>
              <div className="flex items-center gap-1.5 text-slate-600 mt-1">
                <Phone className="w-3 h-3 text-slate-400" />
                <span className="font-mono">{deliveryAddr.phone}</span>
                {deliveryAddr.alternatePhone && (
                  <span className="font-mono text-slate-400">/ {deliveryAddr.alternatePhone}</span>
                )}
              </div>
            </div>
            <div className="md:col-span-2">
              <span className="text-slate-400 block text-[11px]">Street & Ward Address</span>
              <p className="text-slate-800 font-medium">
                {deliveryAddr.streetAddress}
                {deliveryAddr.landmark && <span className="text-slate-500"> (Landmark: {deliveryAddr.landmark})</span>}
              </p>
              <p className="text-slate-600 mt-0.5">
                {deliveryAddr.municipalityWard}, {deliveryAddr.district}, {deliveryAddr.province} Province
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Delivery address not yet specified (Historical order or self-pickup).</span>
          </div>
        )}
      </div>

      {/* Payment Action / Verification Gate Section */}
      {order.status === 'PENDING_PAYMENT_PROOF' && (
        <div className="bg-gradient-to-br from-white to-blue-50/50 rounded-3xl border-2 border-blue-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <div>
            <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold uppercase tracking-wider">
              Step 2: Advance Payment Required
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
              Pay NPR {order.advanceRequiredNpr.toLocaleString()} via eSewa or Bank Payment
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Please transfer the advance deposit using either option below, then submit your transaction reference number and receipt slip.
            </p>
          </div>

          {/* Payment Instructions Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* eSewa QR Box */}
            <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-emerald-600" />
                  <h4 className="font-bold text-sm text-slate-900">Option A: Official eSewa QR</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomQr(true)}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                >
                  <Maximize2 className="w-3.5 h-3.5" /> Zoom
                </button>
              </div>

              <div
                onClick={() => setZoomQr(true)}
                className="w-48 h-48 bg-slate-50 rounded-xl mx-auto flex items-center justify-center p-2 border border-slate-200 cursor-pointer hover:border-blue-400 transition"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrImageUrl}
                  alt="Official eSewa QR Code"
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              <div className="space-y-1 text-xs text-center">
                <span className="text-slate-500 block">eSewa ID (Mobile / Merchant):</span>
                <div className="inline-flex items-center gap-1.5 font-mono font-bold text-slate-900 bg-slate-100 px-3 py-1 rounded-lg">
                  <span>{config?.esewaId || '9801234567'}</span>
                  <button
                    onClick={() => copyToClipboard(config?.esewaId || '9801234567', 'esewa')}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                {copiedField === 'esewa' && <span className="block text-[10px] text-emerald-600 font-bold">Copied!</span>}
              </div>
            </div>

            {/* Bank Transfer Box */}
            <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-blue-600" />
                <h4 className="font-bold text-sm text-slate-900">Option B: Bank Payment</h4>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block text-[11px]">Bank Name:</span>
                  <strong className="text-slate-900">{config?.bankName || 'Nabil Bank Ltd.'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Account Name:</span>
                  <strong className="text-slate-900">{config?.bankAccountName || 'Import In Nepal Pvt. Ltd.'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Account Number:</span>
                  <div className="flex items-center gap-2">
                    <strong className="text-slate-900 font-mono text-sm">{config?.bankAccountNumber || '01201017500123'}</strong>
                    <button
                      onClick={() => copyToClipboard(config?.bankAccountNumber || '01201017500123', 'bank')}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {copiedField === 'bank' && <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>}
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Branch:</span>
                  <strong className="text-slate-900">{config?.bankBranch || 'Durbar Marg, Kathmandu'}</strong>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-start gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
                <span>Remarks hint: Write &ldquo;{order.orderNumber}&rdquo; in the transfer remarks.</span>
              </div>
            </div>
          </div>

          {/* Payment Proof Submission / WhatsApp Option */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Upload className="w-4 h-4 text-blue-600" /> Confirm Advance Payment
              </h4>
              <span className="text-xs text-slate-400">Step 2 of 2</span>
            </div>

            {/* Direct WhatsApp Receipt Submission Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200 space-y-3">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-emerald-600 text-white rounded-xl flex-shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <h5 className="font-bold text-xs text-emerald-950 uppercase tracking-wide">
                    Fastest Option: Submit Receipt Directly on WhatsApp
                  </h5>
                  <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">
                    Tap the button below to send your order summary to our WhatsApp. You can attach your payment slip screenshot directly in the chat for instant human verification!
                  </p>
                </div>
              </div>

              {order.whatsAppUrl && (
                <a
                  href={order.whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 text-white" />
                  Send Order & Attach Receipt on WhatsApp
                </a>
              )}
            </div>

            {/* Optional Website Reference Submission Form */}
            <form onSubmit={handleProofSubmit} className="pt-2 space-y-4">
              <div className="flex items-center gap-2">
                <div className="h-px bg-slate-200 flex-1" />
                <span className="text-[11px] text-slate-400 font-semibold uppercase">Or Enter Reference Below</span>
                <div className="h-px bg-slate-200 flex-1" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-semibold">
                <div>
                  <label className="block text-slate-700 mb-1">Payment Method Used</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-xs"
                  >
                    <option value="ESEWA_QR">eSewa QR</option>
                    <option value="BANK_TRANSFER">Bank Payment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1">Transaction Ref / UTR *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ESW-9812481 / UTR"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1">Amount Paid (NPR)</label>
                  <input
                    type="number"
                    required
                    value={submittedAmount}
                    onChange={(e) => setSubmittedAmount(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="text-xs font-semibold">
                <label className="block text-slate-700 mb-1">Customer Remarks (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Paid via Aarav / Phone: 98XXXXXXXX"
                  value={customerRemarks}
                  onChange={(e) => setCustomerRemarks(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={uploading}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2"
              >
                {uploading ? 'Submitting...' : 'Submit Transaction Reference'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Under Verification Banner */}
      {order.status === 'PAYMENT_UNDER_VERIFICATION' && (
        <div className="p-6 rounded-3xl bg-amber-50 border border-amber-200 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
            <Clock className="w-5 h-5 text-amber-600 animate-spin" />
            <span>Payment Proof Under Manual Verification</span>
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            We have safely received your transaction details. In accordance with our security protocols, our accounts team is confirming receipt in our bank/eSewa merchant statement. Orders are queued for procurement in India immediately upon confirmation.
          </p>
        </div>
      )}

      {/* Nepal Courier Tracking Banner */}
      {order.nepalCourierTrackingCode && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-emerald-800 uppercase block">Domestic Nepal Courier</span>
              <span className="text-sm font-extrabold text-slate-900">
                {order.nepalCourierName || 'Courier'}: {order.nepalCourierTrackingCode}
              </span>
            </div>
          </div>
          {order.nepalCourierTrackingUrl && (
            <a
              href={order.nepalCourierTrackingUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow"
            >
              Track on Courier Portal <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Tracking Timeline & Items Grid */}
      <div id="fulfillment-timeline" className="grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* Fulfillment Timeline */}
        <div className="md:col-span-6 bg-white p-6 rounded-3xl border border-slate-200 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" /> Shipment History & Updates
          </h3>

          <div className="space-y-4 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {order.statusHistory.map((h: any, idx: number) => (
              <div key={idx} className="relative pl-7 text-xs space-y-1">
                <span className="absolute left-1.5 top-1 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow-sm" />
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-900 uppercase text-[11px]">
                    {h.toStatus.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-slate-600 text-xs">{h.customerNote || 'Stage updated'}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Order Items */}
        <div className="md:col-span-6 bg-white p-6 rounded-3xl border border-slate-200 space-y-4">
          <h3 className="font-bold text-sm text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
            <Package className="w-4 h-4 text-blue-600" /> Imported Items ({order.items.length})
          </h3>

          <div className="space-y-3">
            {order.items.map((item: any) => (
              <div key={item.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex gap-3 items-center">
                <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 flex-shrink-0 flex items-center justify-center p-1 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.productImageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60'}
                    alt={item.productTitle}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="flex-1 text-xs space-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-blue-600 uppercase">{item.platformName}</span>
                    {item.productUrl && (
                      <a
                        href={item.productUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-blue-600 hover:text-blue-800 flex items-center gap-0.5 font-semibold"
                      >
                        Original Link <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                  <h4 className="font-semibold text-slate-900 line-clamp-1">{item.productTitle}</h4>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span>Qty: {item.quantity} {item.weightKg ? `(${item.weightKg} kg)` : ''}</span>
                    <span className="font-mono font-bold text-slate-800">₹{item.totalPriceInr.toLocaleString()} INR</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* QR Code Zoom Modal */}
      {zoomQr && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomQr(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 text-center shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setZoomQr(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-slate-900">Scan eSewa QR Code</h3>
            <p className="text-xs text-slate-500">Scan directly from the eSewa app on your smartphone to pay advance deposit.</p>
            <div className="w-72 h-72 mx-auto bg-slate-50 rounded-2xl p-3 border border-slate-200 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrImageUrl}
                alt="Enlarged eSewa QR Code"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="text-xs font-mono font-bold text-slate-700 bg-slate-100 py-2 px-4 rounded-xl">
              eSewa ID: {config?.esewaId || '9801234567'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
