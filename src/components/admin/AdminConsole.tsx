import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  CalendarClock,
  Cog,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  BillingSettings,
  Customer,
  Followup,
  Inquiry,
  Machine,
  PublicCompanySettings,
  Quotation,
} from '../../types/models';
import {
  buildWhatsAppUrl,
  formatDisplayDate,
  formatINR,
  formatINRCompact,
  formatTimestamp,
  todayISO,
} from '../../lib/format';
import {
  downloadCsv,
  exportFullBusinessReportExcel,
  exportQuotationsExcel,
  generateQuotationPdf,
} from '../../lib/exports';
import {
  deleteQuotation,
  fetchAdminInquiries,
  fetchAdminMachines,
  fetchBillingSettings,
  fetchCustomers,
  fetchFollowups,
  fetchQuotations,
  saveAdminInquiry,
} from '../../lib/firestoreService';
import { InquiriesTab } from './InquiriesTab';
import { CustomersTab } from './CustomersTab';
import { CatalogueTab } from './CatalogueTab';
import { FollowupsTab } from './FollowupsTab';
import { ReportsTab, SettingsTab } from './ReportsSettingsTabs';
import { QuotationBuilder, type QuotationDraftSeed } from './QuotationBuilder';
import {
  DEMO_BILLING,
  DEMO_CUSTOMERS,
  DEMO_FOLLOWUPS,
  DEMO_INQUIRIES,
  DEMO_MACHINES,
  DEMO_QUOTATIONS,
} from '../../lib/demoData';

type AdminTab =
  | 'dashboard'
  | 'inquiries'
  | 'customers'
  | 'quotations'
  | 'catalogue'
  | 'followups'
  | 'reports'
  | 'settings';

interface AdminConsoleProps {
  userEmail: string;
  company: PublicCompanySettings;
  demoMode?: boolean;
  onRefreshPublic: () => Promise<void>;
  onViewPublicSite: () => void;
  onSignOut: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inquiries', label: 'Inquiries', icon: Inbox },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'quotations', label: 'Quotations', icon: FileText },
  { id: 'catalogue', label: 'Catalogue & Prices', icon: Cog },
  { id: 'followups', label: 'Follow-ups', icon: CalendarClock },
  { id: 'reports', label: 'Sales Reports', icon: BarChart3 },
  { id: 'settings', label: 'Company Settings', icon: Settings },
];

const QUOTE_STATUS_COLOR: Record<string, string> = {
  draft: 'text-slate-600 font-medium',
  sent: 'text-sky-700 font-semibold',
  negotiation: 'text-amber-700 font-semibold',
  approved: 'text-emerald-700 font-semibold',
  converted: 'text-emerald-800 font-bold',
  rejected: 'text-red-700 font-medium',
};

export function AdminConsole({
  userEmail,
  company,
  demoMode = false,
  onRefreshPublic,
  onViewPublicSite,
  onSignOut,
  onNotify,
}: AdminConsoleProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [billing, setBilling] = useState<BillingSettings>({
    bankName: '',
    accountHolder: company.companyName,
  });

  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderSeed, setBuilderSeed] = useState<QuotationDraftSeed | null>(null);

  const loadAll = useCallback(async (isInitial = false) => {
    if (demoMode) {
      setInquiries(DEMO_INQUIRIES);
      setCustomers(DEMO_CUSTOMERS);
      setQuotations(DEMO_QUOTATIONS);
      setMachines(DEMO_MACHINES);
      setFollowups(DEMO_FOLLOWUPS);
      setBilling(DEMO_BILLING);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    try {
      const [inqRes, custRes, quoteRes, machRes, fuRes, billRes] = await Promise.all([
        fetchAdminInquiries(),
        fetchCustomers(),
        fetchQuotations(),
        fetchAdminMachines(),
        fetchFollowups(),
        fetchBillingSettings(),
      ]);
      setInquiries(inqRes);
      setCustomers(custRes);
      setQuotations(quoteRes);
      setMachines(machRes);
      setFollowups(fuRes);
      setBilling(billRes);
    } catch (err) {
      console.error(err);
      onNotify('error', 'Failed to load admin records from Firestore.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [demoMode, onNotify]);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  const metrics = useMemo(() => {
    const today = todayISO();
    const openInq = inquiries.filter((i) => i.status === 'new' || i.status === 'contacted').length;
    const totalQuoted = quotations.reduce((s, q) => s + (q.grandTotal || 0), 0);
    const approvedTotal = quotations
      .filter((q) => q.status === 'approved' || q.status === 'converted')
      .reduce((s, q) => s + (q.grandTotal || 0), 0);
    const dueFollowups = followups.filter((f) => f.status === 'pending' && f.scheduledDate <= today).length;
    return { openInq, totalQuoted, approvedTotal, dueFollowups };
  }, [inquiries, quotations, followups]);

  const statusChartData = useMemo(() => {
    const statuses = ['new', 'contacted', 'quoted', 'converted', 'closed'] as const;
    return statuses.map((s) => ({
      name: s.charAt(0).toUpperCase() + s.slice(1),
      count: inquiries.filter((i) => i.status === s).length,
    }));
  }, [inquiries]);

  function openQuoteFromInquiry(inq: Inquiry) {
    setBuilderSeed({
      customerId: inq.customerId,
      customerName: inq.customerName,
      companyName: inq.companyName,
      businessType: inq.businessType,
      customerPhone: inq.phone,
      customerEmail: inq.email,
      customerCity: inq.city,
      customerState: inq.state,
      customerGst: inq.gstNumber,
      inquiryId: inq.id,
      machineId: inq.machineId,
      machineName: inq.machineName,
      quantity: inq.estimatedQuantity,
    });
    setTab('quotations');
    setBuilderOpen(true);
  }

  function openQuoteFromCustomer(c: Customer) {
    setBuilderSeed({
      customerId: c.id,
      customerName: c.contactPerson,
      companyName: c.companyName,
      businessType: c.businessType,
      customerPhone: c.phone,
      customerEmail: c.email,
      customerAddress: c.address,
      customerCity: c.city,
      customerState: c.state,
      customerGst: c.gstNumber,
    });
    setTab('quotations');
    setBuilderOpen(true);
  }

  function openNewQuote() {
    setBuilderSeed(null);
    setTab('quotations');
    setBuilderOpen(true);
  }

  function openEditQuote(q: Quotation) {
    setBuilderSeed({ existing: q });
    setTab('quotations');
    setBuilderOpen(true);
  }

  async function handleQuoteSaved(quoteId: string, linkedInquiryId?: string) {
    if (linkedInquiryId) {
      const inq = inquiries.find((i) => i.id === linkedInquiryId);
      if (inq) {
        try {
          const { id, createdAt: _c, updatedAt: _u, ...rest } = inq;
          await saveAdminInquiry({ ...rest, status: 'quoted', quotationId: quoteId }, id);
        } catch (err) {
          console.warn('Could not mark linked inquiry quoted:', err);
        }
      }
    }
    setBuilderOpen(false);
    setBuilderSeed(null);
    await loadAll(false);
  }

  async function handleDeleteQuote(q: Quotation) {
    if (!window.confirm(`Delete quotation ${q.quoteNumber} (${q.companyName})?`)) return;
    try {
      await deleteQuotation(q.id);
      onNotify('success', `Quotation ${q.quoteNumber} deleted.`);
      await loadAll(false);
    } catch {
      onNotify('error', 'Failed to delete quotation.');
    }
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === tab)?.label || 'Dashboard';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center border-b border-slate-200 shrink-0">
        <span className="text-base font-bold tracking-tight text-slate-900 font-[var(--font-display)] truncate">
          {company.companyName}
        </span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setBuilderOpen(false);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer text-left ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
              {id === 'inquiries' && metrics.openInq > 0 && (
                <span className={`ml-auto text-xs font-mono tabular-nums ${active ? 'text-sky-300' : 'text-sky-700 font-semibold'}`}>
                  {metrics.openInq}
                </span>
              )}
              {id === 'followups' && metrics.dueFollowups > 0 && (
                <span className={`ml-auto text-xs font-mono tabular-nums ${active ? 'text-amber-300' : 'text-amber-700 font-semibold'}`}>
                  {metrics.dueFollowups}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1.5 shrink-0">
        <div className="px-3 py-1.5 text-[11px] text-slate-500 truncate">{userEmail}</div>
        <button
          type="button"
          onClick={onViewPublicSite}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          View Public Website
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-64 max-w-[80vw] bg-white h-full shadow-xl z-10">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-4 right-3 p-1.5 text-slate-500"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              Admin <span className="mx-1.5">/</span>
              <span className="font-semibold text-slate-900">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadAll(false)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={openNewQuote}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Quotation
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {demoMode && (
            <div className="mb-5 px-4 py-3 bg-sky-50 border border-sky-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900">
              <span>
                <strong>Interactive Demo Mode:</strong> Viewing clearly labeled sample data locally.
                Charts, filters, GST calculator, PDF downloads, Excel/CSV exports, and WhatsApp sharing work live — saving changes requires Google Admin Login.
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="font-semibold text-sky-800 underline hover:text-sky-950 cursor-pointer whitespace-nowrap"
              >
                Exit Demo
              </button>
            </div>
          )}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : tab === 'dashboard' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Business Overview</h1>
                  <p className="text-xs text-slate-500">Live Firestore metrics for {company.companyName}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exportFullBusinessReportExcel({
                      company,
                      inquiries,
                      customers,
                      quotations,
                      machines,
                      followups,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Export Full Excel
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-1">Open Inquiries</div>
                  <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums font-mono">{metrics.openInq}</div>
                  <div className="text-xs text-slate-500 mt-1">{inquiries.length} total leads</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-1">Quoted Pipeline</div>
                  <div className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums font-mono">{formatINRCompact(metrics.totalQuoted)}</div>
                  <div className="text-xs text-slate-500 mt-1">{quotations.length} quotations</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-1">Approved / Won</div>
                  <div className="text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums font-mono">{formatINRCompact(metrics.approvedTotal)}</div>
                  <div className="text-xs text-slate-500 mt-1">{customers.length} customers</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-1">Due Follow-ups</div>
                  <div className="text-2xl sm:text-3xl font-bold text-amber-700 tabular-nums font-mono">{metrics.dueFollowups}</div>
                  <div className="text-xs text-slate-500 mt-1">{machines.length} catalogue models</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-slate-900 mb-4">Inquiry Funnel</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statusChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#0284C7" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-slate-900">Recent Inquiries</h3>
                    <button type="button" onClick={() => setTab('inquiries')} className="text-xs font-medium text-[#0284C7] hover:underline cursor-pointer">
                      View all
                    </button>
                  </div>
                  {inquiries.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center py-8">
                      No inquiries yet. Submit a test inquiry on the public website to test the full workflow.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {inquiries.slice(0, 5).map((inq) => (
                        <div key={inq.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">{inq.companyName}</div>
                            <div className="text-xs text-slate-500 truncate">{inq.machineName} · {formatTimestamp(inq.createdAt)}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openQuoteFromInquiry(inq)}
                            className="px-2.5 py-1 text-xs font-semibold text-slate-800 border border-slate-200 rounded-md hover:bg-slate-50 shrink-0 cursor-pointer"
                          >
                            Quote
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : tab === 'inquiries' ? (
            <InquiriesTab
              inquiries={inquiries}
              machines={machines}
              onRefresh={() => loadAll(false)}
              onDraftQuotation={openQuoteFromInquiry}
              onNotify={onNotify}
            />
          ) : tab === 'customers' ? (
            <CustomersTab
              customers={customers}
              onRefresh={() => loadAll(false)}
              onNewQuotationForCustomer={openQuoteFromCustomer}
              onNotify={onNotify}
            />
          ) : tab === 'quotations' ? (
            builderOpen ? (
              <QuotationBuilder
                seed={builderSeed}
                machines={machines}
                customers={customers}
                company={company}
                billing={billing}
                existingQuotesCount={quotations.length}
                onSaved={handleQuoteSaved}
                onCancel={() => {
                  setBuilderOpen(false);
                  setBuilderSeed(null);
                }}
                onNotify={onNotify}
              />
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Quotations</h2>
                    <p className="text-xs text-slate-500">{quotations.length} GST quotation documents stored in Firestore</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportQuotationsExcel(quotations)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `Kedar_Quotations_${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Quote No.', 'Date', 'Company', 'Phone', 'Supply', 'Taxable', 'Tax', 'Grand Total', 'Status'],
                          quotations.map((q) => [q.quoteNumber, q.quoteDate, q.companyName, q.customerPhone, q.supplyType, q.taxableAmount, q.totalTax, q.grandTotal, q.status])
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      CSV
                    </button>
                    <button
                      type="button"
                      onClick={openNewQuote}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Quotation
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  {quotations.length === 0 ? (
                    <div className="p-10 text-center">
                      <p className="text-sm font-medium text-slate-700 mb-1">No quotations created yet</p>
                      <p className="text-xs text-slate-500 mb-4">Draft a quotation from an inquiry or start a fresh GST quote.</p>
                      <button type="button" onClick={openNewQuote} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer">
                        Create First Quotation
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                          <tr>
                            <th className="py-3 px-4">Quote No. / Date</th>
                            <th className="py-3 px-4">Company / Contact</th>
                            <th className="py-3 px-4">Supply</th>
                            <th className="py-3 px-4 text-right">Grand Total</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {quotations.map((q) => (
                            <tr key={q.id} className="hover:bg-slate-50">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-mono text-xs font-semibold text-slate-900">{q.quoteNumber}</div>
                                <div className="text-[11px] text-slate-500 tabular-nums">{formatDisplayDate(q.quoteDate)}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-900">{q.companyName}</div>
                                <div className="text-xs text-slate-500">{q.customerName} · {q.customerPhone}</div>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                                {q.placeOfSupply} · {q.supplyType === 'intra' ? 'CGST+SGST' : 'IGST'}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                {formatINR(q.grandTotal)}
                              </td>
                              <td className="py-3 px-4 text-xs capitalize whitespace-nowrap">
                                <span className={QUOTE_STATUS_COLOR[q.status] || 'text-slate-600'}>
                                  {q.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      generateQuotationPdf(q, company, billing);
                                      onNotify('success', `PDF downloaded for ${q.quoteNumber}.`);
                                    }}
                                    title="Download PDF"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                                  >
                                    <Download className="w-3 h-3" />
                                    PDF
                                  </button>
                                  <a
                                    href={buildWhatsAppUrl(
                                      q.customerPhone,
                                      `Hello ${q.customerName} (${q.companyName}), your quotation ${q.quoteNumber} from ${company.companyName} for ${formatINR(q.grandTotal)} (incl. GST) is ready. Contact ${company.phonePrimary} for questions.`
                                    )}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="p-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                                    title="Share on WhatsApp"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                  <button type="button" onClick={() => openEditQuote(q)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer" title="Edit">
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" onClick={() => handleDeleteQuote(q)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer" title="Delete">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )
          ) : tab === 'catalogue' ? (
            <CatalogueTab
              machines={machines}
              onRefresh={async () => {
                await loadAll(false);
                await onRefreshPublic();
              }}
              onNotify={onNotify}
            />
          ) : tab === 'followups' ? (
            <FollowupsTab
              followups={followups}
              customers={customers}
              onRefresh={() => loadAll(false)}
              onNotify={onNotify}
            />
          ) : tab === 'reports' ? (
            <ReportsTab
              company={company}
              inquiries={inquiries}
              customers={customers}
              quotations={quotations}
              machines={machines}
              followups={followups}
              onNotify={onNotify}
            />
          ) : (
            <SettingsTab
              company={company}
              billing={billing}
              onSaved={async () => {
                await loadAll(false);
                await onRefreshPublic();
              }}
              onNotify={onNotify}
            />
          )}
        </main>
      </div>
    </div>
  );
}
