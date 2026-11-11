'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  Settings,
  Package,
  CreditCard,
  DollarSign,
  AlertTriangle,
  ExternalLink,
  Edit,
  Save,
  Search,
  Filter,
  Truck,
  Users,
  UploadCloud,
  Bell,
  FileSpreadsheet,
  Eye,
  CheckCheck,
  MapPin,
  Calendar,
  Sparkles,
  History,
  Phone,
  Mail,
  RefreshCw,
  Plus,
  Trash2,
  Megaphone
} from 'lucide-react';

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'VERIFY' | 'ORDERS' | 'CUSTOMERS' | 'ANNOUNCEMENTS' | 'SHEETS' | 'IMPORT' | 'SETTINGS'>('VERIFY');
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Orders State
  const [orders, setOrders] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Customers State
  const [customers, setCustomers] = useState<any[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);

  // Notifications State
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);

  // Settings State
  const [settings, setSettings] = useState<any>(null);
  const [newExchangeRate, setNewExchangeRate] = useState('');
  const [rateNotes, setRateNotes] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Google Sheets State
  const [sheetsStatus, setSheetsStatus] = useState<any>(null);
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsSyncing, setSheetsSyncing] = useState(false);
  const [sheetsSyncResult, setSheetsSyncResult] = useState<any>(null);

  // Order Details & Fulfillment Modal
  const [viewingOrder, setViewingOrder] = useState<any>(null);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [updateStatus, setUpdateStatus] = useState('');
  const [merchantOrderId, setMerchantOrderId] = useState('');
  const [courierName, setCourierName] = useState('Nepal Can Move');
  const [courierTracking, setCourierTracking] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  // Full Order Editing State
  const [editingOrder, setEditingOrder] = useState<any>(null);
  const [savingOrderEdit, setSavingOrderEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    recipientName: '',
    phone: '',
    alternatePhone: '',
    province: 'Bagmati',
    district: '',
    municipalityWard: '',
    landmark: '',
    streetAddress: '',
    grandTotalNpr: 0,
    advancePaidNpr: 0,
    codRemainingNpr: 0,
    indianMerchantCostInr: 0,
    indianMerchantOrderId: '',
    nepalCourierName: 'Nepal Can Move',
    nepalCourierTrackingCode: '',
    nepalCourierTrackingUrl: '',
    status: 'PENDING_PAYMENT_PROOF',
    paymentStatus: 'UNPAID',
    customerNotes: '',
    internalNotes: '',
    cancellationReason: '',
  });

  // Manual Order Creation State
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [savingNewOrder, setSavingNewOrder] = useState(false);
  const [newOrderForm, setNewOrderForm] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    productTitle: '',
    platformName: 'Flipkart',
    productUrl: '',
    unitPriceInr: '',
    quantity: 1,
    weightKg: 0.5,
    recipientName: '',
    phone: '',
    province: 'Bagmati',
    district: '',
    municipalityWard: '',
    streetAddress: '',
    landmark: '',
    advancePaidNpr: 0,
    status: 'PENDING_PAYMENT_PROOF',
    paymentStatus: 'UNPAID',
    customerNotes: '',
    internalNotes: '',
  });

  // Excel Import State
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Announcements State
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [creatingAnnouncement, setCreatingAnnouncement] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<any>(null);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    content: '',
    isPublished: true,
  });

  const fetchOrders = () => {
    fetch('/api/orders')
      .then((res) => res.json())
      .then((data) => {
        if (data.orders) setOrders(data.orders);
      })
      .catch(() => {});
  };

  const fetchCustomers = () => {
    setCustomersLoading(true);
    fetch('/api/admin/customers')
      .then((res) => res.json())
      .then((data) => {
        if (data.customers) setCustomers(data.customers);
      })
      .catch(() => {})
      .finally(() => setCustomersLoading(false));
  };

  const fetchNotifications = () => {
    fetch('/api/admin/notifications')
      .then((res) => res.json())
      .then((data) => {
        if (data.notifications) {
          setNotifications(data.notifications);
          setUnreadNotificationsCount(data.unreadCount || 0);
        }
      })
      .catch(() => {});
  };

  const fetchSettings = () => {
    fetch('/api/admin/settings')
      .then((res) => res.json())
      .then((data) => {
        setSettings(data);
        if (data.activeExchangeRate) {
          setNewExchangeRate(String(data.activeExchangeRate));
        }
      })
      .catch(() => {});
  };

  const fetchAnnouncements = () => {
    fetch('/api/admin/announcements')
      .then((res) => res.json())
      .then((data) => {
        if (data.announcements) setAnnouncements(data.announcements);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) throw new Error('Unauthenticated');
        return res.json();
      })
      .then((data) => {
        if (!['SUPER_ADMIN', 'ADMIN', 'SUPPORT'].includes(data.user.role)) {
          router.push('/dashboard');
          return;
        }
        setUser(data.user);
        fetchOrders();
        fetchCustomers();
        fetchNotifications();
        fetchSettings();
        fetchAnnouncements();
        setLoading(false);
      })
      .catch(() => {
        router.push('/login');
      });
  }, [router]);

  const handleMarkNotificationsRead = async () => {
    try {
      await fetch('/api/admin/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      });
      fetchNotifications();
    } catch {}
  };

  // Handle Payment Verification Approval / Rejection
  const handleVerifyAction = async (orderId: string, proofId: string, action: 'APPROVE' | 'REJECT') => {
    let reason = '';
    let verifiedAmount = undefined;

    if (action === 'REJECT') {
      const promptReason = prompt('Please enter the reason for rejecting this payment proof:');
      if (!promptReason) return;
      reason = promptReason;
    } else {
      const confirmApprove = confirm(
        'FRAUD VERIFICATION CHECK:\nHave you checked your eSewa / Bank statement and confirmed the funds have actually cleared?'
      );
      if (!confirmApprove) return;
    }

    try {
      const res = await fetch('/api/admin/verify-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          proofId,
          action,
          reason,
          verifiedAmountNpr: verifiedAmount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      alert(data.message);
      fetchOrders();
      fetchNotifications();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenEditOrder = (o: any) => {
    setEditingOrder(o);
    const addr = o.deliveryAddress || {};
    setEditForm({
      recipientName: addr.recipientName || o.customer?.fullName || '',
      phone: addr.phone || o.customer?.phone || '',
      alternatePhone: addr.alternatePhone || '',
      province: addr.province && addr.province !== 'Not provided' ? addr.province : 'Bagmati',
      district: addr.district && addr.district !== 'Not provided' ? addr.district : '',
      municipalityWard: addr.municipalityWard && addr.municipalityWard !== 'Not provided' ? addr.municipalityWard : '',
      landmark: addr.landmark || '',
      streetAddress: addr.streetAddress && !addr.streetAddress.includes('Customer Pickup') ? addr.streetAddress : '',
      grandTotalNpr: o.grandTotalNpr || 0,
      advancePaidNpr: o.advancePaidNpr || 0,
      codRemainingNpr: o.codRemainingNpr || 0,
      indianMerchantCostInr: o.indianMerchantCostInr || 0,
      indianMerchantOrderId: o.indianMerchantOrderId || '',
      nepalCourierName: o.nepalCourierName || 'Nepal Can Move',
      nepalCourierTrackingCode: o.nepalCourierTrackingCode || '',
      nepalCourierTrackingUrl: o.nepalCourierTrackingUrl || '',
      status: o.status || 'PENDING_PAYMENT_PROOF',
      paymentStatus: o.paymentStatus || 'UNPAID',
      customerNotes: o.customerNotes || '',
      internalNotes: o.internalNotes || '',
      cancellationReason: o.cancellationReason || '',
    });
  };

  const handleSaveOrderEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingOrderEdit(true);

    try {
      const res = await fetch(`/api/admin/orders/${editingOrder.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deliveryAddress: {
            recipientName: editForm.recipientName,
            phone: editForm.phone,
            alternatePhone: editForm.alternatePhone,
            province: editForm.province,
            district: editForm.district,
            municipalityWard: editForm.municipalityWard,
            landmark: editForm.landmark,
            streetAddress: editForm.streetAddress,
          },
          grandTotalNpr: Number(editForm.grandTotalNpr),
          advancePaidNpr: Number(editForm.advancePaidNpr),
          codRemainingNpr: Number(editForm.codRemainingNpr),
          indianMerchantCostInr: Number(editForm.indianMerchantCostInr),
          indianMerchantOrderId: editForm.indianMerchantOrderId,
          nepalCourierName: editForm.nepalCourierName,
          nepalCourierTrackingCode: editForm.nepalCourierTrackingCode,
          nepalCourierTrackingUrl: editForm.nepalCourierTrackingUrl,
          status: editForm.status,
          paymentStatus: editForm.paymentStatus,
          customerNotes: editForm.customerNotes,
          internalNotes: editForm.internalNotes,
          cancellationReason: editForm.cancellationReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update order');

      alert('Order updated successfully!');
      setEditingOrder(null);
      if (viewingOrder && viewingOrder.id === editingOrder.id) {
        setViewingOrder(data.order);
      }
      fetchOrders();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingOrderEdit(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrderForm.customerPhone && !newOrderForm.customerEmail) {
      alert('Please provide customer phone number or email.');
      return;
    }
    if (!newOrderForm.productTitle.trim() || !newOrderForm.unitPriceInr) {
      alert('Please specify product title and price in INR.');
      return;
    }

    setSavingNewOrder(true);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: newOrderForm.customerName.trim(),
          customerPhone: newOrderForm.customerPhone.trim(),
          customerEmail: newOrderForm.customerEmail.trim(),
          items: [
            {
              platformName: newOrderForm.platformName,
              productTitle: newOrderForm.productTitle.trim(),
              productUrl: newOrderForm.productUrl.trim(),
              unitPriceInr: Number(newOrderForm.unitPriceInr),
              quantity: Number(newOrderForm.quantity || 1),
              weightKg: Number(newOrderForm.weightKg || 0.5),
            },
          ],
          shippingAddress: newOrderForm.streetAddress.trim()
            ? {
                recipientName: newOrderForm.recipientName.trim() || newOrderForm.customerName.trim(),
                phone: newOrderForm.phone.trim() || newOrderForm.customerPhone.trim(),
                province: newOrderForm.province,
                district: newOrderForm.district.trim(),
                municipalityWard: newOrderForm.municipalityWard.trim(),
                streetAddress: newOrderForm.streetAddress.trim(),
                landmark: newOrderForm.landmark.trim(),
              }
            : null,
          advancePaidNpr: Number(newOrderForm.advancePaidNpr || 0),
          status: newOrderForm.status,
          paymentStatus: Number(newOrderForm.advancePaidNpr) > 0 ? 'ADVANCE_PAID' : 'UNPAID',
          customerNotes: newOrderForm.customerNotes.trim(),
          internalNotes: newOrderForm.internalNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create order');

      alert(`Order ${data.order?.orderNumber} created successfully!`);
      setCreatingOrder(false);
      // Reset form
      setNewOrderForm({
        customerName: '',
        customerPhone: '',
        customerEmail: '',
        productTitle: '',
        platformName: 'Flipkart',
        productUrl: '',
        unitPriceInr: '',
        quantity: 1,
        weightKg: 0.5,
        recipientName: '',
        phone: '',
        province: 'Bagmati',
        district: '',
        municipalityWard: '',
        streetAddress: '',
        landmark: '',
        advancePaidNpr: 0,
        status: 'PENDING_PAYMENT_PROOF',
        paymentStatus: 'UNPAID',
        customerNotes: '',
        internalNotes: '',
      });
      fetchOrders();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingNewOrder(false);
    }
  };

  // Handle Order Status & Logistics Update
  const handleSaveOrderStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrder = selectedOrder || viewingOrder;
    if (!targetOrder) return;

    try {
      const res = await fetch(`/api/admin/orders/${targetOrder.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: updateStatus || targetOrder.status,
          indianMerchantOrderId: merchantOrderId,
          nepalCourierName: courierName,
          nepalCourierTrackingCode: courierTracking,
          customerNote: customerNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update order');
      alert('Order status and fulfillment details updated!');
      setSelectedOrder(null);
      if (viewingOrder) {
        setViewingOrder({
          ...viewingOrder,
          status: updateStatus || viewingOrder.status,
          indianMerchantOrderId: merchantOrderId,
          nepalCourierName: courierName,
          nepalCourierTrackingCode: courierTracking,
        });
      }
      fetchOrders();
      fetchNotifications();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const fetchSheetsStatus = async () => {
    setSheetsLoading(true);
    try {
      const res = await fetch('/api/admin/google-sheets');
      const data = await res.json();
      setSheetsStatus(data);
    } catch {
      setSheetsStatus({ isConfigured: false, message: 'Failed to fetch status' });
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleSyncToSheets = async () => {
    if (!confirm('Are you sure you want to trigger a full database synchronization to Google Sheets? This will append all current customers, orders, and payment records.')) {
      return;
    }
    setSheetsSyncing(true);
    setSheetsSyncResult(null);
    try {
      const res = await fetch('/api/admin/google-sheets', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      setSheetsSyncResult({ success: true, message: data.message });
      fetchSheetsStatus();
    } catch (err: any) {
      setSheetsSyncResult({ success: false, error: err.message });
    } finally {
      setSheetsSyncing(false);
    }
  };

  // Handle Excel Upload
  const handleExcelImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;

    setImporting(true);
    setImportError(null);
    setImportResult(null);

    const formData = new FormData();
    formData.append('file', importFile);

    try {
      const res = await fetch('/api/admin/import-excel', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to process Excel workbook');
      }

      setImportResult(data);
      fetchOrders();
      fetchCustomers();
      fetchNotifications();
    } catch (err: any) {
      setImportError(err.message);
    } finally {
      setImporting(false);
    }
  };

  // Handle Exchange Rate & Settings Save
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchangeRate: newExchangeRate,
          exchangeRateNotes: rateNotes,
          businessSetting: settings.businessSetting,
          priceRanges: settings.priceRanges,
          deliveryRates: settings.deliveryRates,
          platforms: settings.platforms,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');
      alert('Settings updated successfully!');
      fetchSettings();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementForm.title.trim() || !announcementForm.content.trim()) {
      alert('Please provide announcement title and content.');
      return;
    }

    setSavingAnnouncement(true);
    try {
      const res = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(announcementForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create announcement');

      alert('Announcement published successfully!');
      setCreatingAnnouncement(false);
      setAnnouncementForm({ title: '', content: '', isPublished: true });
      fetchAnnouncements();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleEditAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnnouncement) return;

    setSavingAnnouncement(true);
    try {
      const res = await fetch(`/api/admin/announcements/${editingAnnouncement.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editingAnnouncement.title,
          content: editingAnnouncement.content,
          isPublished: editingAnnouncement.isPublished,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update announcement');

      alert('Announcement updated successfully!');
      setEditingAnnouncement(null);
      fetchAnnouncements();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm('Are you sure you want to delete this announcement? This action cannot be undone.')) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/announcements/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete announcement');

      alert('Announcement deleted successfully!');
      fetchAnnouncements();
    } catch (err: any) {
      alert(err.message);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-slate-500 text-sm">
        <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        Loading Admin Operations Control Center...
      </div>
    );
  }

  const pendingVerificationOrders = orders.filter(
    (o) =>
      o.status === 'PAYMENT_UNDER_VERIFICATION' ||
      (o.paymentProofs && o.paymentProofs.some((p: any) => p.status === 'PENDING'))
  );

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
    const matchesSearch =
      !searchTerm ||
      o.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customer?.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customer?.phone?.includes(searchTerm);
    return matchesStatus && matchesSearch;
  });

  const filteredCustomers = customers.filter((c) => {
    if (!customerSearchTerm) return true;
    const term = customerSearchTerm.toLowerCase();
    return (
      c.fullName?.toLowerCase().includes(term) ||
      c.phone?.includes(term) ||
      c.email?.toLowerCase().includes(term) ||
      c.addresses?.some((a: any) => a.district?.toLowerCase().includes(term) || a.city?.toLowerCase().includes(term))
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Admin Title Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-amber-600" />
            <h1 className="text-2xl font-black text-slate-900">Admin Operations Command Center</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Logged in as <strong>{user?.fullName}</strong> ({user?.role}) • Admin Contact: <strong className="font-mono text-slate-800">9820061630</strong>
          </p>
        </div>

        {/* Action Buttons & Notification Bell */}
        <div className="flex items-center gap-3">
          {/* Notification Bell */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotificationsDropdown(!showNotificationsDropdown);
                if (!showNotificationsDropdown && unreadNotificationsCount > 0) {
                  handleMarkNotificationsRead();
                }
              }}
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 relative transition"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-nepal-red text-white text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center animate-pulse">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Notifications Dropdown */}
            {showNotificationsDropdown && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h4 className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-blue-600" /> Admin Alerts ({notifications.length})
                  </h4>
                  {unreadNotificationsCount > 0 && (
                    <button
                      onClick={handleMarkNotificationsRead}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-center text-slate-400 text-xs">No alerts yet.</p>
                  ) : (
                    notifications.slice(0, 15).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl transition ${
                          !n.isRead ? 'bg-blue-50/60 font-semibold' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-slate-900">{n.title}</span>
                          <span className="text-[10px] text-slate-400 whitespace-nowrap font-normal">
                            {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-slate-600 text-[11px] mt-0.5">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 1-Click Excel Export Button */}
          <a
            href="/api/admin/export"
            download
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow flex items-center gap-2 transition"
          >
            <Download className="w-4 h-4" /> Export Orders (.xlsx)
          </a>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 space-x-1 sm:space-x-2 text-xs font-bold overflow-x-auto">
        <button
          onClick={() => setActiveTab('VERIFY')}
          className={`pb-3 px-3 sm:px-4 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'VERIFY'
              ? 'border-amber-600 text-amber-700 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Payment Proof Verification</span>
          {pendingVerificationOrders.length > 0 && (
            <span className="bg-amber-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
              {pendingVerificationOrders.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('ORDERS')}
          className={`pb-3 px-3 sm:px-4 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'ORDERS'
              ? 'border-blue-600 text-blue-700 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>All Orders ({orders.length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('CUSTOMERS');
            fetchCustomers();
          }}
          className={`pb-3 px-3 sm:px-4 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'CUSTOMERS'
              ? 'border-indigo-600 text-indigo-700 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Customers Directory ({customers.length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('ANNOUNCEMENTS');
            fetchAnnouncements();
          }}
          className={`pb-3 px-3 sm:px-4 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'ANNOUNCEMENTS'
              ? 'border-rose-600 text-rose-700 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>Announcements ({announcements.length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('SHEETS');
            fetchSheetsStatus();
          }}
          className={`pb-3 px-3 sm:px-4 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'SHEETS'
              ? 'border-emerald-600 text-emerald-700 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          <span>Google Sheets DB</span>
        </button>

        <button
          onClick={() => setActiveTab('IMPORT')}
          className={`pb-3 px-3 sm:px-4 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'IMPORT'
              ? 'border-teal-600 text-teal-700 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <UploadCloud className="w-4 h-4" />
          <span>Import Excel Workbook</span>
        </button>

        <button
          onClick={() => setActiveTab('SETTINGS')}
          className={`pb-3 px-3 sm:px-4 border-b-2 transition flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'SETTINGS'
              ? 'border-purple-600 text-purple-700 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Pricing & Rate Rules</span>
        </button>
      </div>

      {/* TAB 1: Payment Verification Gate (Anti-Fraud Screen) */}
      {activeTab === 'VERIFY' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="block text-sm">SECURITY PRINCIPLE: NEVER TRUST SCREENSHOTS</strong>
              <span>
                An uploaded screenshot is purely a claim. You must verify that the transaction reference (UTR) and exact amount match your actual eSewa Merchant statement or Bank mobile banking portal before clicking &ldquo;Approve&rdquo;.
              </span>
            </div>
          </div>

          {pendingVerificationOrders.length === 0 ? (
            <div className="p-12 bg-white rounded-3xl border border-slate-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="font-bold text-base text-slate-900">All Payments Verified</h3>
              <p className="text-xs text-slate-500">There are no pending payment proofs waiting for verification.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingVerificationOrders.map((order) => {
                const proof = order.paymentProofs && order.paymentProofs[0];
                return (
                  <div
                    key={order.id}
                    className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
                  >
                    <div className="md:col-span-4 space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm text-slate-900 font-mono">{order.orderNumber}</span>
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {order.status}
                        </span>
                      </div>
                      <p className="font-semibold text-slate-800">
                        {order.customer?.fullName} (📞 {order.customer?.phone})
                      </p>
                      <div className="text-slate-500 space-y-0.5">
                        <p>Total Landed: <strong>NPR {order.grandTotalNpr.toLocaleString()}</strong></p>
                        <p>Advance Required: <strong>NPR {order.advanceRequiredNpr.toLocaleString()}</strong></p>
                      </div>
                    </div>

                    <div className="md:col-span-5 space-y-2 text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-blue-900 uppercase">{proof?.paymentMethod || 'PAYMENT'}</span>
                        <span className="font-mono font-bold text-slate-900">
                          Claimed: NPR {proof?.submittedAmountNpr?.toLocaleString() || order.advanceRequiredNpr.toLocaleString()}
                        </span>
                      </div>
                      <p className="font-mono text-slate-700">
                        UTR / Ref ID: <strong>{proof?.transactionReference || 'Not provided'}</strong>
                      </p>
                      {proof?.customerRemarks && (
                        <p className="text-slate-500 italic">Remark: &ldquo;{proof.customerRemarks}&rdquo;</p>
                      )}
                      {proof?.slipImageUrl && (
                        <a
                          href={proof.slipImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline text-[11px] pt-1"
                        >
                          View Uploaded Slip Image <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <div className="md:col-span-3 flex sm:flex-col gap-2">
                      <button
                        onClick={() => handleVerifyAction(order.id, proof?.id, 'APPROVE')}
                        className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow flex items-center justify-center gap-1.5 transition"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Confirm & Approve
                      </button>
                      <button
                        onClick={() => handleVerifyAction(order.id, proof?.id, 'REJECT')}
                        className="flex-1 py-2 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition"
                      >
                        <XCircle className="w-4 h-4" /> Reject Slip
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}



      {/* TAB 2: Order Fulfillment & Logistics Manager */}
      {activeTab === 'ORDERS' && (
        <div className="space-y-6">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search Order ID, Customer, Phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-slate-500" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING_PAYMENT_PROOF">Pending Payment Proof</option>
                <option value="PAYMENT_UNDER_VERIFICATION">Payment Under Verification</option>
                <option value="PAYMENT_VERIFIED">Payment Verified</option>
                <option value="ORDERED_IN_INDIA">Ordered in India</option>
                <option value="RECEIVED_INDIAN_WAREHOUSE">Received Indian Warehouse</option>
                <option value="IN_TRANSIT_TO_BORDER">In Transit to Border</option>
                <option value="CUSTOMS_CLEARING">Customs Clearing</option>
                <option value="RECEIVED_KATHMANDU_HUB">Received Kathmandu Hub</option>
                <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <button
                type="button"
                onClick={() => setCreatingOrder(true)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition whitespace-nowrap"
              >
                <Plus className="w-4 h-4" /> Create Manual Order
              </button>
            </div>
          </div>

          {/* Orders Table */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="p-4">Order ID & Date</th>
                    <th className="p-4">Customer</th>
                    <th className="p-4">Total (NPR)</th>
                    <th className="p-4">Advance Paid</th>
                    <th className="p-4">Remaining COD</th>
                    <th className="p-4">Fulfillment Status</th>
                    <th className="p-4">Logistics / Tracking</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((o) => {
                    const isHistorical = o.source === 'EXCEL_IMPORT';
                    return (
                      <tr key={o.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-4 font-mono font-bold text-slate-900">
                          <div className="flex items-center gap-1.5">
                            <span className="text-blue-600 font-mono">{o.orderNumber}</span>
                            {isHistorical && (
                              <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1 rounded">
                                HIST
                              </span>
                            )}
                          </div>
                          <span className="block text-[10px] text-slate-400 font-sans">
                            {new Date(o.createdAt).toLocaleDateString()}
                          </span>
                        </td>
                        <td className="p-4">
                          <strong className="text-slate-900 block">{o.customer?.fullName}</strong>
                          <span className="text-[11px] text-slate-500 font-mono">{o.customer?.phone}</span>
                        </td>
                        <td className="p-4 font-mono font-bold text-slate-900">
                          NPR {o.grandTotalNpr.toLocaleString()}
                        </td>
                        <td className="p-4 font-mono text-emerald-700 font-semibold">
                          NPR {o.advancePaidNpr.toLocaleString()}
                        </td>
                        <td className="p-4 font-mono text-amber-800 font-semibold">
                          NPR {o.codRemainingNpr.toLocaleString()}
                        </td>
                        <td className="p-4">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 uppercase">
                            {o.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="p-4 text-[11px]">
                          {o.nepalCourierTrackingCode ? (
                            <div>
                              <span className="font-semibold text-slate-800 block">{o.nepalCourierName}</span>
                              <span className="font-mono text-slate-500">{o.nepalCourierTrackingCode}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Not Dispatched</span>
                          )}
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setViewingOrder(o);
                                setUpdateStatus(o.status);
                                setMerchantOrderId(o.indianMerchantOrderId || '');
                                setCourierName(o.nepalCourierName || 'Nepal Can Move');
                                setCourierTracking(o.nepalCourierTrackingCode || '');
                                setCustomerNote('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold text-[11px] flex items-center gap-1"
                              title="Inspect Full Details"
                            >
                              <Eye className="w-3.5 h-3.5" /> Details
                            </button>
                            <button
                              onClick={() => {
                                setSelectedOrder(o);
                                setUpdateStatus(o.status);
                                setMerchantOrderId(o.indianMerchantOrderId || '');
                                setCourierName(o.nepalCourierName || 'Nepal Can Move');
                                setCourierTracking(o.nepalCourierTrackingCode || '');
                                setCustomerNote('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-[11px] flex items-center gap-1"
                              title="Update Status"
                            >
                              <Edit className="w-3.5 h-3.5" /> Status
                            </button>
                            <button
                              onClick={() => handleOpenEditOrder(o)}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] flex items-center gap-1"
                              title="Full Edit Order"
                            >
                              <Edit className="w-3.5 h-3.5" /> Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}



      {/* TAB 3: Customers Directory */}
      {activeTab === 'CUSTOMERS' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search customers by name, phone, district..."
                value={customerSearchTerm}
                onChange={(e) => setCustomerSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
              />
            </div>
            <button
              onClick={fetchCustomers}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh List
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="p-4">Customer Name & Status</th>
                    <th className="p-4">Phone / Contact</th>
                    <th className="p-4">Primary Delivery Locality</th>
                    <th className="p-4">Total Orders</th>
                    <th className="p-4">Lifetime Spend (NPR)</th>
                    <th className="p-4">Outstanding COD</th>
                    <th className="p-4 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((c) => {
                    const primaryAddress = c.addresses?.[0];
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-4">
                          <strong className="text-slate-900 font-bold text-sm block">{c.fullName}</strong>
                          <div className="flex items-center gap-1 mt-0.5">
                            {c.isPhoneVerified ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Phone Verified
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">Unverified Phone</span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 font-mono">
                          <div className="text-slate-800 font-semibold">{c.phone || '—'}</div>
                          {c.email && <div className="text-[11px] text-slate-400 font-sans">{c.email}</div>}
                        </td>
                        <td className="p-4 text-[11px]">
                          {primaryAddress ? (
                            <div>
                              <span className="font-semibold text-slate-800 block">
                                {primaryAddress.district}, {primaryAddress.province}
                              </span>
                              <span className="text-slate-500">
                                {primaryAddress.municipalityWard || primaryAddress.streetAddress}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">No saved address</span>
                          )}
                        </td>
                        <td className="p-4 font-mono font-bold text-slate-900">
                          {c.totalOrdersCount}
                        </td>
                        <td className="p-4 font-mono font-bold text-emerald-800">
                          NPR {c.lifetimeSpendNpr?.toLocaleString() || 0}
                        </td>
                        <td className="p-4 font-mono font-bold text-amber-800">
                          NPR {c.totalCodBalanceNpr?.toLocaleString() || 0}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => setSelectedCustomer(c)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> View Profile
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}



      {/* TAB: Announcements Management */}
      {activeTab === 'ANNOUNCEMENTS' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-rose-600" /> Customer Announcements
              </h3>
              <p className="text-xs text-slate-500">
                Broadcast official updates, transit advisories, and notices to all customer accounts.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchAnnouncements}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnnouncementForm({ title: '', content: '', isPublished: true });
                  setCreatingAnnouncement(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition whitespace-nowrap"
              >
                <Plus className="w-4 h-4" /> New Announcement
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-900 font-bold uppercase text-[11px]">
                  <tr>
                    <th className="p-4">Title & Content</th>
                    <th className="p-4">Publication Date</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Created By</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {announcements.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        No announcements created yet. Click &quot;New Announcement&quot; to publish your first update.
                      </td>
                    </tr>
                  ) : (
                    announcements.map((ann) => (
                      <tr key={ann.id} className="hover:bg-slate-50/80 transition">
                        <td className="p-4 max-w-md">
                          <strong className="text-slate-900 font-bold text-sm block">{ann.title}</strong>
                          <p className="text-slate-500 text-xs mt-0.5 line-clamp-2">{ann.content}</p>
                        </td>
                        <td className="p-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                          {new Date(ann.publishedAt || ann.createdAt).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="p-4">
                          {ann.isPublished ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Published
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                              Draft (Admin Only)
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-xs text-slate-600">
                          {ann.author?.fullName || 'Administrator'}
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingAnnouncement(ann)}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-[11px] flex items-center gap-1"
                            >
                              <Edit className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAnnouncement(ann.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-[11px] flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}



      {/* TAB 4: Import Excel Workbook */}
      {activeTab === 'IMPORT' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <FileSpreadsheet className="w-6 h-6 text-teal-600" />
              <div>
                <h3 className="font-extrabold text-base text-slate-900">Import Historical Order Tracker (.xlsx)</h3>
                <p className="text-xs text-slate-500">
                  Upload your existing or updated Excel workbook to synchronize past customer orders and payments.
                </p>
              </div>
            </div>

            {/* Upload Area */}
            <form onSubmit={handleExcelImport} className="space-y-4">
              <div className="border-2 border-dashed border-teal-300 rounded-2xl p-8 text-center bg-teal-50/30 hover:bg-teal-50/60 transition">
                <UploadCloud className="w-10 h-10 text-teal-600 mx-auto mb-2" />
                <p className="font-bold text-sm text-slate-800">Select or Drag your Excel (.xlsx) file</p>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Compatible with Import in Nepal Order Tracker standard format
                </p>
                <input
                  type="file"
                  accept=".xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="block mx-auto text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-teal-600 file:text-white hover:file:bg-teal-700 cursor-pointer"
                />
                {importFile && (
                  <p className="mt-3 text-xs font-mono font-bold text-teal-800">
                    Selected: {importFile.name} ({(importFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              {importError && (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-slate-500">
                  Duplicates are safely detected and skipped without duplicating records.
                </span>
                <button
                  type="submit"
                  disabled={importing || !importFile}
                  className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs shadow transition flex items-center gap-2"
                >
                  {importing ? 'Processing & Migrating...' : 'Start Secure Import'} <CheckCheck className="w-4 h-4" />
                </button>
              </div>
            </form>

            {/* Migration Result Report */}
            {importResult && (
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-4 animate-in fade-in">
                <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Excel Migration Execution Summary
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Total Rows</span>
                    <span className="text-xl font-black text-slate-900 font-mono">
                      {importResult.summary?.totalRows || 0}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-emerald-200 bg-emerald-50/30">
                    <span className="text-emerald-700 text-[10px] uppercase font-bold block">Imported</span>
                    <span className="text-xl font-black text-emerald-700 font-mono">
                      {importResult.summary?.imported || 0}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-amber-200 bg-amber-50/30">
                    <span className="text-amber-700 text-[10px] uppercase font-bold block">Skipped (Dupes)</span>
                    <span className="text-xl font-black text-amber-700 font-mono">
                      {importResult.summary?.skippedDuplicates || 0}
                    </span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-rose-200 bg-rose-50/30">
                    <span className="text-rose-700 text-[10px] uppercase font-bold block">Failed</span>
                    <span className="text-xl font-black text-rose-700 font-mono">
                      {importResult.summary?.failed || 0}
                    </span>
                  </div>
                </div>

                {/* Details Breakdown */}
                {importResult.records && (
                  <div className="max-h-60 overflow-y-auto bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                    {importResult.records.map((r: any, idx: number) => (
                      <div key={idx} className="p-2.5 flex items-center justify-between text-[11px]">
                        <span className="font-mono text-slate-700">
                          Row {r.row}: <strong>{r.orderNumber}</strong> ({r.customerName})
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                            r.action === 'IMPORTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.action === 'SKIPPED_DUPLICATE'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {r.action}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}



      {/* TAB 4.5: Google Sheets Database Command Center */}
      {activeTab === 'SHEETS' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                Google Sheets Central Business Database
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Automated bidirectional business storage: Customers, Orders, Individual Order Items, Payments, and Tracking.
              </p>
            </div>
            <button
              onClick={fetchSheetsStatus}
              disabled={sheetsLoading}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${sheetsLoading ? 'animate-spin' : ''}`} /> Check Status
            </button>
          </div>

          {/* Connection Status Card */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700">API Connection Status:</span>
              <span
                className={`font-black px-2.5 py-1 rounded-full text-[11px] ${
                  sheetsStatus?.connectionTest === 'CONNECTED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : sheetsStatus?.isConfigured
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {sheetsStatus?.connectionTest || (sheetsStatus?.isConfigured ? 'READY TO CONNECT' : 'NOT CONFIGURED')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Google Sheet ID</span>
                <span className="font-mono text-slate-800 font-bold">{sheetsStatus?.spreadsheetId || 'Not set'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">Service Account</span>
                <span className="font-mono text-slate-800 font-bold truncate block">{sheetsStatus?.clientEmail || 'Not set'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase font-bold">WhatsApp Business No.</span>
                <span className="font-mono text-slate-800 font-bold">{sheetsStatus?.whatsappNumber || '+977-9820061630'}</span>
              </div>
            </div>

            {sheetsStatus?.message && (
              <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200">
                {sheetsStatus.message}
              </p>
            )}
          </div>

          {/* Tabs Specification Guide */}
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">Database Tabs & Schema</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <strong className="text-slate-900 block font-bold">1. Customers</strong>
                <p className="text-[11px] text-slate-500 mt-1">Customer_ID, Full_Name, Email, Phone, Created_Date</p>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <strong className="text-slate-900 block font-bold">2. Orders</strong>
                <p className="text-[11px] text-slate-500 mt-1">Order_ID, Customer details, Amounts (INR/NPR), Statuses, WhatsApp_Status</p>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <strong className="text-slate-900 block font-bold">3. Order_Items</strong>
                <p className="text-[11px] text-slate-500 mt-1">Individual row per product with complete original Product_URL</p>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <strong className="text-slate-900 block font-bold">4. Payments</strong>
                <p className="text-[11px] text-slate-500 mt-1">Payment_ID, Order_ID, UTR, Amount, Verification status</p>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <strong className="text-slate-900 block font-bold">5. Delivery_Tracking</strong>
                <p className="text-[11px] text-slate-500 mt-1">Tracking_ID, Order_ID, Current_Stage, Timestamp, Remarks</p>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <strong className="text-slate-900 block font-bold">6. Settings</strong>
                <p className="text-[11px] text-slate-500 mt-1">Minimum_Order, Exchange Rate, Support Phone, Weight limits</p>
              </div>
            </div>
          </div>

          {/* Manual Database Sync Trigger */}
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <strong className="text-emerald-900 text-sm block font-extrabold">Full Database Synchronization</strong>
              <p className="text-xs text-emerald-800 mt-0.5">
                Backfill all existing customers, historical orders, and payment records into Google Sheets with 1-click.
              </p>
            </div>
            <button
              onClick={handleSyncToSheets}
              disabled={sheetsSyncing}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow transition flex items-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${sheetsSyncing ? 'animate-spin' : ''}`} />
              {sheetsSyncing ? 'Synchronizing...' : 'Sync All Records to Sheets'}
            </button>
          </div>

          {sheetsSyncResult && (
            <div
              className={`p-4 rounded-xl text-xs font-semibold ${
                sheetsSyncResult.success
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-rose-100 text-rose-800 border border-rose-300'
              }`}
            >
              {sheetsSyncResult.message || sheetsSyncResult.error}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: System Pricing & Settings Command Center */}
      {activeTab === 'SETTINGS' && settings && (
        <form onSubmit={handleSaveSettings} className="space-y-8">
          {/* Section A: Live INR to NPR Exchange Rate */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <DollarSign className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-base text-slate-900">INR to NPR Exchange Rate</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">Current Active Rate (₹1.00 INR = NPR)</label>
                <input
                  type="number"
                  step="0.001"
                  required
                  value={newExchangeRate}
                  onChange={(e) => setNewExchangeRate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm font-mono font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-700 mb-1">Audit Notes / Reason</label>
                <input
                  type="text"
                  placeholder="e.g. NRB fix + 1.25% buffer"
                  value={rateNotes}
                  onChange={(e) => setRateNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Section B: eSewa & Bank Transfer Details */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <CreditCard className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-base text-slate-900">Payment Accounts (eSewa & Bank Transfer)</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">eSewa Merchant / Mobile ID</label>
                <input
                  type="text"
                  value={settings.businessSetting.esewaId}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      businessSetting: { ...settings.businessSetting, esewaId: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-700 mb-1">eSewa QR Image Path</label>
                <input
                  type="text"
                  value={settings.businessSetting.esewaQrImageUrl}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      businessSetting: { ...settings.businessSetting, esewaQrImageUrl: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-700 mb-1">Bank Name</label>
                <input
                  type="text"
                  value={settings.businessSetting.bankName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      businessSetting: { ...settings.businessSetting, bankName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-700 mb-1">Bank Account Number</label>
                <input
                  type="text"
                  value={settings.businessSetting.bankAccountNumber}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      businessSetting: { ...settings.businessSetting, bankAccountNumber: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section C: Price Range Tiers (Customs & Service Charge %) */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-base text-slate-900 pb-3 border-b border-slate-100">
              Tiered Price Ranges (Customs & Service Charge %)
            </h3>

            <div className="space-y-3">
              {settings.priceRanges.map((tier: any, idx: number) => (
                <div
                  key={tier.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-semibold items-center"
                >
                  <div>
                    <span className="text-slate-500 block text-[10px]">Price Bracket (INR)</span>
                    <span className="text-slate-900 font-bold font-mono">
                      ₹{tier.minPriceInr} — ₹{tier.maxPriceInr}
                    </span>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Customs Duty (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={tier.customsDutyPercent}
                      onChange={(e) => {
                        const updated = [...settings.priceRanges];
                        updated[idx].customsDutyPercent = parseFloat(e.target.value);
                        setSettings({ ...settings, priceRanges: updated });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Service Fee (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={tier.serviceChargePercent}
                      onChange={(e) => {
                        const updated = [...settings.priceRanges];
                        updated[idx].serviceChargePercent = parseFloat(e.target.value);
                        setSettings({ ...settings, priceRanges: updated });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 italic">
                    {tier.notes || 'Default Range Tier'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section D: Weight-Based Delivery Pricing Rules */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Truck className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-base text-slate-900">Weight-Based Delivery Pricing & Limits</h3>
            </div>

            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 space-y-1.5">
              <p className="font-bold">Active Delivery Pricing Policy:</p>
              <ul className="list-disc list-inside space-y-1 text-blue-800">
                <li><strong>Up to 2 kg:</strong> NPR 200 total delivery charge</li>
                <li><strong>Above 2 kg and up to 5 kg:</strong> NPR 500 total delivery charge</li>
                <li><strong>Above 5 kg and up to 10 kg:</strong> Admin-configured rate below (flagged if unconfigured)</li>
                <li><strong>Maximum accepted weight:</strong> 10 kg (orders exceeding 10 kg are strictly rejected)</li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Delivery Rate Configuration (Above 5 kg to 10 kg Range):
              </h4>
              {settings.deliveryRates && settings.deliveryRates.map((rate: any, idx: number) => (
                <div
                  key={rate.id || idx}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-semibold items-center"
                >
                  <div>
                    <span className="text-slate-500 block text-[10px]">Tier / Region</span>
                    <span className="text-slate-900 font-bold font-mono">
                      {rate.region}
                    </span>
                    <span className="text-[10px] text-slate-400 block">Base: {rate.baseWeightKg} kg</span>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Base Rate (NPR)</label>
                    <input
                      type="number"
                      value={rate.baseRateNpr}
                      onChange={(e) => {
                        const updated = [...settings.deliveryRates];
                        updated[idx].baseRateNpr = parseFloat(e.target.value) || 0;
                        setSettings({ ...settings, deliveryRates: updated });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Additional / kg (NPR)</label>
                    <input
                      type="number"
                      value={rate.additionalPerKgNpr}
                      onChange={(e) => {
                        const updated = [...settings.deliveryRates];
                        updated[idx].additionalPerKgNpr = parseFloat(e.target.value) || 0;
                        setSettings({ ...settings, deliveryRates: updated });
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-slate-700 text-xs">Active</label>
                    <input
                      type="checkbox"
                      checked={rate.isActive}
                      onChange={(e) => {
                        const updated = [...settings.deliveryRates];
                        updated[idx].isActive = e.target.checked;
                        setSettings({ ...settings, deliveryRates: updated });
                      }}
                      className="rounded text-blue-600"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="w-full py-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition"
          >
            <Save className="w-4 h-4" /> {savingSettings ? 'Saving Settings...' : 'Save All Business Configuration'}
          </button>
        </form>
      )}

      {/* INDIVIDUAL ORDER DETAILS INSPECTION MODAL */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 my-8">
            <div className="flex justify-between items-start pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-black text-slate-900 font-mono">{viewingOrder.orderNumber}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 uppercase">
                    {viewingOrder.status.replace(/_/g, ' ')}
                  </span>
                  {viewingOrder.source === 'EXCEL_IMPORT' && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                      Excel Imported
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Ordered on {new Date(viewingOrder.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenEditOrder(viewingOrder)}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition"
                >
                  <Edit className="w-3.5 h-3.5" /> Edit Order
                </button>
                <button
                  type="button"
                  onClick={() => setViewingOrder(null)}
                  className="text-slate-400 hover:text-slate-600 font-bold p-1 text-lg"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Customer Details */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 text-[10px] font-bold block">CUSTOMER</span>
                <strong className="text-slate-900 text-sm">{viewingOrder.customer?.fullName}</strong>
                <p className="font-mono text-slate-600 mt-0.5">📞 {viewingOrder.customer?.phone || 'No phone recorded'}</p>
                {viewingOrder.customer?.email && <p className="text-slate-500">{viewingOrder.customer.email}</p>}
              </div>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-slate-400 text-[10px] font-bold block">SHIPPING DESTINATION</span>
                  <button
                    type="button"
                    onClick={() => handleOpenEditOrder(viewingOrder)}
                    className="text-[11px] text-blue-600 font-bold hover:underline flex items-center gap-1"
                  >
                    <Edit className="w-3 h-3" /> Edit Address
                  </button>
                </div>
                {viewingOrder.deliveryAddress && viewingOrder.deliveryAddress.isRecorded ? (
                  <div>
                    <p className="text-slate-800 font-medium">
                      {viewingOrder.deliveryAddress.formatted || viewingOrder.deliveryAddress.streetAddress}
                    </p>
                    <p className="text-slate-500 text-[11px] mt-0.5">
                      Recipient: <strong>{viewingOrder.deliveryAddress.recipientName}</strong> (📞 {viewingOrder.deliveryAddress.phone})
                    </p>
                  </div>
                ) : (
                  <div className="p-2 bg-amber-50 rounded-lg border border-amber-200 text-amber-800 text-[11px]">
                    Customer Pickup / Delivery address not recorded.
                  </div>
                )}
              </div>
            </div>

            {/* Items Ordered */}
            <div className="space-y-2">
              <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider">Ordered Product Items</h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                {viewingOrder.items?.map((item: any) => (
                  <div key={item.id} className="p-3.5 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{item.productTitle}</p>
                      {item.variant && <p className="text-slate-500 text-[11px]">Variant: {item.variant}</p>}
                      {item.productUrl && (
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline text-[11px] mt-1 font-semibold"
                        >
                          View on Merchant Website <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <div className="text-right font-mono flex-shrink-0">
                      <p className="font-bold text-slate-900">₹{item.priceInr} INR</p>
                      <p className="text-slate-400 text-[10px]">Qty: {item.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Financial Breakdown */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
              <h4 className="font-bold text-slate-900 pb-1 border-b border-slate-200 text-xs">Financial Calculation</h4>
              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <span>Exchange Rate Used:</span>
                <span className="text-right font-mono font-bold text-slate-800">
                  ₹1 = NPR {viewingOrder.exchangeRateUsed?.toFixed(2) || '1.62'}
                </span>
                <span>Grand Total:</span>
                <span className="text-right font-mono font-bold text-slate-900">
                  NPR {viewingOrder.grandTotalNpr?.toLocaleString()}
                </span>
                <span>Advance Paid:</span>
                <span className="text-right font-mono font-bold text-emerald-700">
                  NPR {viewingOrder.advancePaidNpr?.toLocaleString()}
                </span>
                <span>Remaining COD Balance:</span>
                <span className="text-right font-mono font-bold text-amber-800">
                  NPR {viewingOrder.codRemainingNpr?.toLocaleString()}
                </span>
                {viewingOrder.profitNpr !== null && viewingOrder.profitNpr !== undefined && (
                  <>
                    <span>Estimated Gross Profit:</span>
                    <span className="text-right font-mono font-bold text-indigo-700">
                      NPR {viewingOrder.profitNpr?.toLocaleString()}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Logistics Status Update Inside Modal */}
            <form onSubmit={handleSaveOrderStatus} className="space-y-3 text-xs font-semibold pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1">Fulfillment Status</label>
                  <select
                    value={updateStatus}
                    onChange={(e) => setUpdateStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs bg-white"
                  >
                    <option value="PAYMENT_VERIFIED">Payment Verified (Queued to Buy)</option>
                    <option value="ORDERED_IN_INDIA">Ordered from Merchant in India</option>
                    <option value="RECEIVED_INDIAN_WAREHOUSE">Received at Indian Warehouse</option>
                    <option value="IN_TRANSIT_TO_BORDER">In Transit to Nepal Border</option>
                    <option value="CUSTOMS_CLEARING">Customs Clearance Passed</option>
                    <option value="RECEIVED_KATHMANDU_HUB">Received at Kathmandu Hub</option>
                    <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                    <option value="DELIVERED">Delivered (COD Collected)</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1">Indian Merchant Order ID</label>
                  <input
                    type="text"
                    value={merchantOrderId}
                    onChange={(e) => setMerchantOrderId(e.target.value)}
                    placeholder="e.g. 24736944"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1">Nepal Courier Partner</label>
                  <select
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs bg-white"
                  >
                    <option value="Nepal Can Move">Nepal Can Move</option>
                    <option value="Pathao Express">Pathao Express</option>
                    <option value="Speed Cargo Nepal">Speed Cargo Nepal</option>
                    <option value="Delhivery International">Delhivery International</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1">Tracking Code</label>
                  <input
                    type="text"
                    value={courierTracking}
                    onChange={(e) => setCourierTracking(e.target.value)}
                    placeholder="e.g. NCM-KTM-99214"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setViewingOrder(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition shadow"
                >
                  Save Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* INDIVIDUAL CUSTOMER PROFILE PANEL MODAL */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 my-8">
            <div className="flex justify-between items-start pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black text-slate-900">{selectedCustomer.fullName}</h3>
                  {selectedCustomer.isPhoneVerified && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Phone Verified
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 font-mono mt-0.5">📞 {selectedCustomer.phone}</p>
                {selectedCustomer.email && (
                  <p className="text-xs text-slate-400">{selectedCustomer.email}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 text-lg"
              >
                ✕
              </button>
            </div>

            {/* Financial Summary Cards */}
            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Orders Placed</span>
                <span className="text-lg font-black text-slate-900 font-mono">
                  {selectedCustomer.totalOrdersCount}
                </span>
              </div>
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                <span className="text-emerald-700 text-[10px] uppercase font-bold block">Lifetime Spend</span>
                <span className="text-lg font-black text-emerald-800 font-mono">
                  NPR {selectedCustomer.lifetimeSpendNpr?.toLocaleString() || 0}
                </span>
              </div>
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200">
                <span className="text-amber-700 text-[10px] uppercase font-bold block">Pending COD</span>
                <span className="text-lg font-black text-amber-800 font-mono">
                  NPR {selectedCustomer.totalCodBalanceNpr?.toLocaleString() || 0}
                </span>
              </div>
            </div>

            {/* Order History */}
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider">
                Customer Order History ({selectedCustomer.orders?.length || 0})
              </h4>
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white text-xs">
                {selectedCustomer.orders?.length === 0 ? (
                  <p className="p-4 text-center text-slate-400">No orders recorded for this customer.</p>
                ) : (
                  selectedCustomer.orders?.map((ord: any) => (
                    <div key={ord.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition">
                      <div>
                        <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900">
                          <span>{ord.orderNumber}</span>
                          {ord.source === 'EXCEL_IMPORT' && (
                            <span className="text-[9px] bg-amber-100 text-amber-800 px-1 rounded font-sans">
                              HIST
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(ord.createdAt).toLocaleDateString()} • {ord.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-right font-mono">
                        <span className="font-bold text-slate-900 block">NPR {ord.grandTotalNpr?.toLocaleString()}</span>
                        <span className="text-[10px] text-emerald-700">Adv: NPR {ord.advancePaidNpr?.toLocaleString()}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Delivery Addresses */}
            <div className="space-y-2">
              <h4 className="font-bold text-xs text-slate-700 uppercase tracking-wider">Saved Shipping Addresses</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {selectedCustomer.addresses?.length === 0 ? (
                  <p className="text-slate-400 text-xs italic col-span-2">No addresses on file.</p>
                ) : (
                  selectedCustomer.addresses?.map((addr: any) => (
                    <div key={addr.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                      <strong className="text-slate-900 block font-semibold">{addr.recipientName}</strong>
                      <p className="text-slate-600 mt-0.5">{addr.streetAddress}</p>
                      <p className="text-slate-600">{addr.municipalityWard}, {addr.district}</p>
                      <p className="text-slate-600">{addr.province} Province</p>
                      <p className="font-mono text-slate-500 text-[11px] mt-1">📞 {addr.phone}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white font-bold text-xs shadow transition"
              >
                Close Customer Profile
              </button>
            </div>
          </div>
        </div>
      )}



      {/* QUICK STATUS UPDATE MODAL (TABLE SHORTCUT) */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-start pb-2 border-b border-slate-100">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Update Order {selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-slate-500">Customer: {selectedOrder.customer?.fullName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveOrderStatus} className="space-y-3 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">Fulfillment Status</label>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs bg-white"
                >
                  <option value="PAYMENT_VERIFIED">Payment Verified (Queued to Buy)</option>
                  <option value="ORDERED_IN_INDIA">Ordered from Merchant in India</option>
                  <option value="RECEIVED_INDIAN_WAREHOUSE">Received at Indian Border Warehouse</option>
                  <option value="IN_TRANSIT_TO_BORDER">In Transit to Nepal Border Customs</option>
                  <option value="CUSTOMS_CLEARING">Customs Clearance Passed</option>
                  <option value="RECEIVED_KATHMANDU_HUB">Received at Kathmandu Hub</option>
                  <option value="OUT_FOR_DELIVERY">Out for Delivery (Rider Dispatched)</option>
                  <option value="DELIVERED">Delivered (COD Collected)</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Indian Merchant Order ID</label>
                <input
                  type="text"
                  placeholder="e.g. AMZN-404-98124 / Flipkart #OD98123"
                  value={merchantOrderId}
                  onChange={(e) => setMerchantOrderId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1">Nepal Courier Name</label>
                  <select
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs bg-white"
                  >
                    <option value="Nepal Can Move">Nepal Can Move</option>
                    <option value="Pathao Express">Pathao Express</option>
                    <option value="Speed Cargo Nepal">Speed Cargo Nepal</option>
                    <option value="Delhivery International">Delhivery Hub</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1">Nepal Courier Tracking #</label>
                  <input
                    type="text"
                    placeholder="e.g. NCM-KTM-99214"
                    value={courierTracking}
                    onChange={(e) => setCourierTracking(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Customer-Visible Timeline Update Note</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Package cleared Birgunj customs and is on cargo truck to Kathmandu Hub."
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition shadow"
                >
                  Save Status Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* FULL ORDER EDITING MODAL */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Edit className="w-5 h-5 text-blue-600" /> Edit Order: {editingOrder.orderNumber}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Update customer contact, delivery destination, pricing amounts, or courier tracking.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveOrderEdit} className="space-y-6 text-xs font-semibold">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Shipping Destination */}
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
                  <h4 className="font-bold text-slate-900 flex items-center gap-1.5 pb-2 border-b border-slate-200 text-sm">
                    <MapPin className="w-4 h-4 text-blue-600" /> Nepal Delivery Address
                  </h4>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 mb-1">Recipient Name</label>
                      <input
                        type="text"
                        value={editForm.recipientName}
                        onChange={(e) => setEditForm({ ...editForm, recipientName: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">Primary Phone</label>
                      <input
                        type="text"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 mb-1">Province</label>
                      <select
                        value={editForm.province}
                        onChange={(e) => setEditForm({ ...editForm, province: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 bg-white"
                      >
                        {['Bagmati', 'Gandaki', 'Koshi', 'Madhesh', 'Lumbini', 'Karnali', 'Sudurpashchim'].map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">District</label>
                      <input
                        type="text"
                        value={editForm.district}
                        onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1">Municipality & Ward</label>
                    <input
                      type="text"
                      value={editForm.municipalityWard}
                      onChange={(e) => setEditForm({ ...editForm, municipalityWard: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1">Street Address / Tole</label>
                    <input
                      type="text"
                      value={editForm.streetAddress}
                      onChange={(e) => setEditForm({ ...editForm, streetAddress: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 mb-1">Landmark (Optional)</label>
                      <input
                        type="text"
                        value={editForm.landmark}
                        onChange={(e) => setEditForm({ ...editForm, landmark: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">Alternate Phone</label>
                      <input
                        type="text"
                        value={editForm.alternatePhone}
                        onChange={(e) => setEditForm({ ...editForm, alternatePhone: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Financials & Status */}
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
                  <h4 className="font-bold text-slate-900 flex items-center gap-1.5 pb-2 border-b border-slate-200 text-sm">
                    <DollarSign className="w-4 h-4 text-emerald-600" /> Financials & Status
                  </h4>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-slate-700 mb-1">Grand Total (NPR)</label>
                      <input
                        type="number"
                        value={editForm.grandTotalNpr}
                        onChange={(e) => {
                          const g = Number(e.target.value);
                          setEditForm({
                            ...editForm,
                            grandTotalNpr: g,
                            codRemainingNpr: Math.max(0, g - editForm.advancePaidNpr),
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">Advance Paid (NPR)</label>
                      <input
                        type="number"
                        value={editForm.advancePaidNpr}
                        onChange={(e) => {
                          const a = Number(e.target.value);
                          setEditForm({
                            ...editForm,
                            advancePaidNpr: a,
                            codRemainingNpr: Math.max(0, editForm.grandTotalNpr - a),
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">COD Due (NPR)</label>
                      <input
                        type="number"
                        value={editForm.codRemainingNpr}
                        onChange={(e) => setEditForm({ ...editForm, codRemainingNpr: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 mb-1">Fulfillment Status</label>
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 bg-white"
                      >
                        <option value="PENDING_PAYMENT_PROOF">Pending Payment Proof</option>
                        <option value="PAYMENT_UNDER_VERIFICATION">Payment Under Verification</option>
                        <option value="PAYMENT_VERIFIED">Payment Verified</option>
                        <option value="ORDERED_IN_INDIA">Ordered in India</option>
                        <option value="RECEIVED_INDIAN_WAREHOUSE">Received Indian Warehouse</option>
                        <option value="IN_TRANSIT_TO_BORDER">In Transit to Border</option>
                        <option value="CUSTOMS_CLEARING">Customs Clearing</option>
                        <option value="RECEIVED_KATHMANDU_HUB">Received Kathmandu Hub</option>
                        <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                        <option value="DELIVERED">Delivered</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">Payment Status</label>
                      <select
                        value={editForm.paymentStatus}
                        onChange={(e) => setEditForm({ ...editForm, paymentStatus: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 bg-white"
                      >
                        <option value="UNPAID">Unpaid</option>
                        <option value="ADVANCE_PAID">Advance Paid</option>
                        <option value="FULLY_PAID">Fully Paid</option>
                        <option value="REFUNDED">Refunded</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 mb-1">Indian Merchant Cost (INR)</label>
                      <input
                        type="number"
                        value={editForm.indianMerchantCostInr}
                        onChange={(e) => setEditForm({ ...editForm, indianMerchantCostInr: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">Merchant Order Ref ID</label>
                      <input
                        type="text"
                        value={editForm.indianMerchantOrderId}
                        onChange={(e) => setEditForm({ ...editForm, indianMerchantOrderId: e.target.value })}
                        placeholder="e.g. OD98124819"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 mb-1">Nepal Courier Name</label>
                      <input
                        type="text"
                        value={editForm.nepalCourierName}
                        onChange={(e) => setEditForm({ ...editForm, nepalCourierName: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-700 mb-1">Courier Tracking Code</label>
                      <input
                        type="text"
                        value={editForm.nepalCourierTrackingCode}
                        onChange={(e) => setEditForm({ ...editForm, nepalCourierTrackingCode: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {editForm.status === 'CANCELLED' && (
                <div>
                  <label className="block text-rose-700 mb-1">Cancellation Reason</label>
                  <input
                    type="text"
                    required
                    value={editForm.cancellationReason}
                    onChange={(e) => setEditForm({ ...editForm, cancellationReason: e.target.value })}
                    placeholder="Provide clear reason for cancellation (e.g. Merchant out of stock, customer requested refund)..."
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 text-rose-900"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1">Customer Notes</label>
                  <textarea
                    rows={2}
                    value={editForm.customerNotes}
                    onChange={(e) => setEditForm({ ...editForm, customerNotes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1">Internal Admin Notes</label>
                  <textarea
                    rows={2}
                    value={editForm.internalNotes}
                    onChange={(e) => setEditForm({ ...editForm, internalNotes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOrderEdit}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold transition shadow flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> {savingOrderEdit ? 'Saving Changes...' : 'Save Order Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* CREATE MANUAL ORDER MODAL */}
      {creatingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-blue-600" /> Create Manual Order
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Place an order on behalf of a customer (walk-in, WhatsApp, phone booking).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatingOrder(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-5 text-xs font-semibold">
              {/* Customer Info */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Customer Details</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1">Customer Full Name *</label>
                    <input
                      type="text"
                      required
                      value={newOrderForm.customerName}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, customerName: e.target.value })}
                      placeholder="e.g. Ramesh Shrestha"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Customer Phone *</label>
                    <input
                      type="tel"
                      required
                      value={newOrderForm.customerPhone}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, customerPhone: e.target.value })}
                      placeholder="+977-98XXXXXXXX"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      value={newOrderForm.customerEmail}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, customerEmail: e.target.value })}
                      placeholder="customer@gmail.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Product Info */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Product Information</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1">Indian Merchant Platform</label>
                    <select
                      value={newOrderForm.platformName}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, platformName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 bg-white"
                    >
                      <option value="Flipkart">Flipkart</option>
                      <option value="Amazon India">Amazon India</option>
                      <option value="Meesho">Meesho</option>
                      <option value="Myntra">Myntra</option>
                      <option value="Other">Other Merchant</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 mb-1">Product Title *</label>
                    <input
                      type="text"
                      required
                      value={newOrderForm.productTitle}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, productTitle: e.target.value })}
                      placeholder="e.g. Puma Running Shoes Black"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1">Unit Price INR (₹) *</label>
                    <input
                      type="number"
                      required
                      value={newOrderForm.unitPriceInr}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, unitPriceInr: e.target.value })}
                      placeholder="1500"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Quantity</label>
                    <input
                      type="number"
                      min="1"
                      value={newOrderForm.quantity}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, quantity: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Est. Weight (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={newOrderForm.weightKg}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, weightKg: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1">Merchant Product URL (Optional)</label>
                  <input
                    type="url"
                    value={newOrderForm.productUrl}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, productUrl: e.target.value })}
                    placeholder="https://www.flipkart.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
              </div>

              {/* Delivery Address */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Nepal Delivery Address (Optional if pickup)</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1">Province</label>
                    <select
                      value={newOrderForm.province}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, province: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 bg-white"
                    >
                      {['Bagmati', 'Gandaki', 'Koshi', 'Madhesh', 'Lumbini', 'Karnali', 'Sudurpashchim'].map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">District</label>
                    <input
                      type="text"
                      value={newOrderForm.district}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, district: e.target.value })}
                      placeholder="e.g. Kathmandu"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1">Municipality & Ward</label>
                    <input
                      type="text"
                      value={newOrderForm.municipalityWard}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, municipalityWard: e.target.value })}
                      placeholder="e.g. Ward 4"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1">Street Address</label>
                    <input
                      type="text"
                      value={newOrderForm.streetAddress}
                      onChange={(e) => setNewOrderForm({ ...newOrderForm, streetAddress: e.target.value })}
                      placeholder="e.g. Chappal Karkhana Marg"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Initial Payment & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 mb-1">Advance Amount Received (NPR)</label>
                  <input
                    type="number"
                    value={newOrderForm.advancePaidNpr}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, advancePaidNpr: Number(e.target.value) })}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1">Initial Status</label>
                  <select
                    value={newOrderForm.status}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 bg-white"
                  >
                    <option value="PENDING_PAYMENT_PROOF">Pending Payment Proof</option>
                    <option value="PAYMENT_VERIFIED">Payment Verified (Advance Received)</option>
                    <option value="ORDERED_IN_INDIA">Ordered in India</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreatingOrder(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNewOrder}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold transition shadow flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> {savingNewOrder ? 'Creating Order...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE ANNOUNCEMENT MODAL */}
      {creatingAnnouncement && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 my-8">
            <div className="flex justify-between items-start pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-rose-600" /> New Customer Announcement
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  This announcement will be displayed immediately to all customers in their Customer Portal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatingAnnouncement(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="space-y-4 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">Announcement Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Festival Delivery Schedule & Border Clearance Update"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Announcement Content *</label>
                <textarea
                  rows={5}
                  required
                  placeholder="Provide the complete message for customers..."
                  value={announcementForm.content}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, content: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="create-publish"
                  checked={announcementForm.isPublished}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, isPublished: e.target.checked })}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <label htmlFor="create-publish" className="text-slate-700 cursor-pointer">
                  Publish immediately (Visible in Customer Portal)
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreatingAnnouncement(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAnnouncement}
                  className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold transition shadow flex items-center gap-1.5"
                >
                  <Megaphone className="w-4 h-4" /> {savingAnnouncement ? 'Publishing...' : 'Publish Announcement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT ANNOUNCEMENT MODAL */}
      {editingAnnouncement && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 my-8">
            <div className="flex justify-between items-start pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Edit className="w-5 h-5 text-blue-600" /> Edit Announcement
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Update content or toggle publication status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAnnouncement(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditAnnouncement} className="space-y-4 text-xs font-semibold">
              <div>
                <label className="block text-slate-700 mb-1">Announcement Title *</label>
                <input
                  type="text"
                  required
                  value={editingAnnouncement.title}
                  onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1">Announcement Content *</label>
                <textarea
                  rows={5}
                  required
                  value={editingAnnouncement.content}
                  onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, content: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="edit-publish"
                  checked={editingAnnouncement.isPublished}
                  onChange={(e) => setEditingAnnouncement({ ...editingAnnouncement, isPublished: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="edit-publish" className="text-slate-700 cursor-pointer">
                  Published (Visible in Customer Portal)
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingAnnouncement(null)}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAnnouncement}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold transition shadow flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" /> {savingAnnouncement ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
