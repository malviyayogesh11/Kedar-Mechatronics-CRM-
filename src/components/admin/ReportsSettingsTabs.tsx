import { useMemo, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, Save } from 'lucide-react';
import {
  INDIAN_STATES,
  type BillingSettings,
  type Customer,
  type Followup,
  type Inquiry,
  type Machine,
  type PublicCompanySettings,
  type Quotation,
} from '../../types/models';
import { formatINR, formatINRCompact, formatTimestamp } from '../../lib/format';
import {
  downloadCsv,
  exportCustomersExcel,
  exportFullBusinessReportExcel,
  exportInquiriesExcel,
  exportQuotationsExcel,
} from '../../lib/exports';
import { saveBillingSettings, savePublicSettings } from '../../lib/firestoreService';

/* ==================== REPORTS TAB ==================== */

interface ReportsTabProps {
  company: PublicCompanySettings;
  inquiries: Inquiry[];
  customers: Customer[];
  quotations: Quotation[];
  machines: Machine[];
  followups: Followup[];
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function ReportsTab({
  company,
  inquiries,
  customers,
  quotations,
  machines,
  followups,
  onNotify,
}: ReportsTabProps) {
  const [exporting, setExporting] = useState(false);

  const byBusinessType = useMemo(() => {
    const map = new Map<string, number>();
    inquiries.forEach((i) => map.set(i.businessType, (map.get(i.businessType) || 0) + 1));
    return Array.from(map.entries())
      .map(([name, count]) => ({ name: name.length > 20 ? `${name.slice(0, 18)}…` : name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [inquiries]);

  const quoteByStatus = useMemo(() => {
    const statuses = ['draft', 'sent', 'negotiation', 'approved', 'converted', 'rejected'] as const;
    return statuses.map((st) => ({
      status: st.charAt(0).toUpperCase() + st.slice(1),
      value: Math.round(
        quotations.filter((q) => q.status === st).reduce((s, q) => s + (q.grandTotal || 0), 0)
      ),
      count: quotations.filter((q) => q.status === st).length,
    }));
  }, [quotations]);

  const gstTotals = useMemo(() => {
    return quotations.reduce(
      (acc, q) => ({
        taxable: acc.taxable + (q.taxableAmount || 0),
        cgst: acc.cgst + (q.cgstAmount || 0),
        sgst: acc.sgst + (q.sgstAmount || 0),
        igst: acc.igst + (q.igstAmount || 0),
        grand: acc.grand + (q.grandTotal || 0),
      }),
      { taxable: 0, cgst: 0, sgst: 0, igst: 0, grand: 0 }
    );
  }, [quotations]);

  async function handleFullExcel() {
    setExporting(true);
    try {
      await exportFullBusinessReportExcel({
        company,
        inquiries,
        customers,
        quotations,
        machines,
        followups,
      });
      onNotify('success', 'Full 6-sheet Excel report downloaded.');
    } catch {
      onNotify('error', 'Failed to export Excel report.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Sales Reports &amp; Exports</h2>
          <p className="text-xs text-slate-500">Live analytics &amp; zero-cost ExcelJS / CSV exports from Firestore</p>
        </div>
        <button
          type="button"
          disabled={exporting}
          onClick={handleFullExcel}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          {exporting ? 'Generating...' : 'Download Full Excel Report (.xlsx)'}
        </button>
      </div>

      {/* GST Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Taxable Value', formatINRCompact(gstTotals.taxable)],
          ['CGST Total', formatINR(gstTotals.cgst)],
          ['SGST Total', formatINR(gstTotals.sgst)],
          ['IGST Total', formatINR(gstTotals.igst)],
          ['Gross Quoted', formatINRCompact(gstTotals.grand)],
        ].map(([label, val]) => (
          <div key={label} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 mb-1">{label}</div>
            <div className="text-lg font-bold text-slate-900 font-mono tabular-nums">{val}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Quoted Value by Status (INR)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quoteByStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tickFormatter={(v) => `${Math.round(v / 100000)}L`} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip formatter={(value) => formatINR(Number(value) || 0)} />
                <Bar dataKey="value" fill="#0F172A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Inquiries by Business Type</h3>
          {byBusinessType.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-500">
              No inquiry data available yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byBusinessType} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0284C7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Download Center */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Export Individual Registers</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">Quotations ({quotations.length})</div>
              <div className="text-xs text-slate-500">Headers + line items register</div>
            </div>
            <div className="flex gap-2 mt-auto">
              <button type="button" onClick={() => exportQuotationsExcel(quotations)} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer">
                <FileSpreadsheet className="w-3.5 h-3.5" /> XLSX
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `Kedar_Quotations_${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Quote No.', 'Date', 'Company', 'Phone', 'Supply', 'Taxable', 'CGST', 'SGST', 'IGST', 'Grand Total', 'Status'],
                    quotations.map((q) => [q.quoteNumber, q.quoteDate, q.companyName, q.customerPhone, q.supplyType, q.taxableAmount, q.cgstAmount, q.sgstAmount, q.igstAmount, q.grandTotal, q.status])
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">Inquiries ({inquiries.length})</div>
              <div className="text-xs text-slate-500">All website &amp; manual leads</div>
            </div>
            <div className="flex gap-2 mt-auto">
              <button type="button" onClick={() => exportInquiriesExcel(inquiries)} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer">
                <FileSpreadsheet className="w-3.5 h-3.5" /> XLSX
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `Kedar_Inquiries_${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Ref', 'Date', 'Company', 'Contact', 'Business Type', 'Phone', 'City', 'State', 'Machine', 'Status'],
                    inquiries.map((i) => [i.refNo, formatTimestamp(i.createdAt), i.companyName, i.customerName, i.businessType, i.phone, i.city, i.state, i.machineName, i.status])
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-900">Customers ({customers.length})</div>
              <div className="text-xs text-slate-500">Directory with GSTIN &amp; city</div>
            </div>
            <div className="flex gap-2 mt-auto">
              <button type="button" onClick={() => exportCustomersExcel(customers)} className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer">
                <FileSpreadsheet className="w-3.5 h-3.5" /> XLSX
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `Kedar_Customers_${new Date().toISOString().slice(0, 10)}.csv`,
                    ['Company', 'Contact', 'Business Type', 'Phone', 'Email', 'GSTIN', 'City', 'State'],
                    customers.map((c) => [c.companyName, c.contactPerson, c.businessType, c.phone, c.email, c.gstNumber, c.city, c.state])
                  )
                }
                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== SETTINGS TAB ==================== */

interface SettingsTabProps {
  company: PublicCompanySettings;
  billing: BillingSettings;
  onSaved: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function SettingsTab({ company, billing, onSaved, onNotify }: SettingsTabProps) {
  const [pub, setPub] = useState<PublicCompanySettings>(company);
  const [bill, setBill] = useState<BillingSettings>(billing);
  const [savingPub, setSavingPub] = useState(false);
  const [savingBill, setSavingBill] = useState(false);

  async function handleSavePublic(e: FormEvent) {
    e.preventDefault();
    setSavingPub(true);
    try {
      await savePublicSettings(pub);
      onNotify('success', 'Company profile & quotation defaults saved.');
      await onSaved();
    } catch {
      onNotify('error', 'Failed to save company settings.');
    } finally {
      setSavingPub(false);
    }
  }

  async function handleSaveBilling(e: FormEvent) {
    e.preventDefault();
    setSavingBill(true);
    try {
      await saveBillingSettings(bill);
      onNotify('success', 'Private bank & UPI details saved (admin-only).');
      await onSaved();
    } catch {
      onNotify('error', 'Failed to save billing details.');
    } finally {
      setSavingBill(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Company &amp; Quotation Settings</h2>
        <p className="text-xs text-slate-500">
          Public company info appears on the website and PDFs. Bank details are strictly admin-only.
        </p>
      </div>

      <form onSubmit={handleSavePublic} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">Public Business Profile (kedarcnc.in)</h3>
          <button type="submit" disabled={savingPub} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer">
            <Save className="w-3.5 h-3.5" />
            {savingPub ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Company Name</label>
            <input required value={pub.companyName} onChange={(e) => setPub({ ...pub, companyName: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Proprietor / Signatory</label>
            <input value={pub.ownerName || ''} onChange={(e) => setPub({ ...pub, ownerName: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">GSTIN</label>
            <input required value={pub.gstNumber} onChange={(e) => setPub({ ...pub, gstNumber: e.target.value.toUpperCase() })} className="w-full px-3 py-2 font-mono uppercase border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Official Email</label>
            <input required type="email" value={pub.email} onChange={(e) => setPub({ ...pub, email: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Primary Phone</label>
            <input required value={pub.phonePrimary} onChange={(e) => setPub({ ...pub, phonePrimary: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">WhatsApp Number (with 91)</label>
            <input value={pub.whatsappNumber || ''} onChange={(e) => setPub({ ...pub, whatsappNumber: e.target.value })} className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Address Line 1 (Primary Factory/Office)</label>
            <input value={pub.addressLine1 || ''} onChange={(e) => setPub({ ...pub, addressLine1: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Address Line 2 (Unit 2 / Additional)</label>
            <input value={pub.addressLine2 || ''} onChange={(e) => setPub({ ...pub, addressLine2: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
            <input required value={pub.city} onChange={(e) => setPub({ ...pub, city: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">State</label>
              <select
                value={pub.state}
                onChange={(e) => {
                  const found = INDIAN_STATES.find((s) => s.name === e.target.value);
                  setPub({ ...pub, state: e.target.value, stateCode: found?.code || '24' });
                }}
                className="w-full px-2 py-2 bg-white border border-slate-200 rounded-lg"
              >
                {INDIAN_STATES.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Pincode</label>
              <input value={pub.pincode || ''} onChange={(e) => setPub({ ...pub, pincode: e.target.value })} className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Quote Prefix</label>
              <input required value={pub.quotePrefix} onChange={(e) => setPub({ ...pub, quotePrefix: e.target.value.toUpperCase() })} className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Default GST %</label>
              <input type="number" min={0} max={28} value={pub.defaultGstRate} onChange={(e) => setPub({ ...pub, defaultGstRate: Number(e.target.value) })} className="w-full px-3 py-2 tabular-nums border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Validity (Days)</label>
              <input type="number" min={1} max={365} value={pub.defaultValidityDays || 15} onChange={(e) => setPub({ ...pub, defaultValidityDays: Number(e.target.value) })} className="w-full px-3 py-2 tabular-nums border border-slate-200 rounded-lg" />
            </div>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Default Payment Terms</label>
          <textarea rows={2} value={pub.paymentTerms || ''} onChange={(e) => setPub({ ...pub, paymentTerms: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Default Delivery Terms</label>
          <textarea rows={2} value={pub.deliveryTerms || ''} onChange={(e) => setPub({ ...pub, deliveryTerms: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg" />
        </div>
      </form>

      <form onSubmit={handleSaveBilling} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Private Bank &amp; UPI Details (Admin Only)</h3>
            <p className="text-[11px] text-slate-500">Printed on generated jsPDF quotations; never exposed publicly</p>
          </div>
          <button type="submit" disabled={savingBill} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer">
            <Save className="w-3.5 h-3.5" />
            {savingBill ? 'Saving...' : 'Save Bank Details'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Account Holder</label>
            <input required value={bill.accountHolder} onChange={(e) => setBill({ ...bill, accountHolder: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Bank Name</label>
            <input required value={bill.bankName} onChange={(e) => setBill({ ...bill, bankName: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Account Number</label>
            <input value={bill.accountNumber || ''} onChange={(e) => setBill({ ...bill, accountNumber: e.target.value })} className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">IFSC Code</label>
            <input value={bill.ifscCode || ''} onChange={(e) => setBill({ ...bill, ifscCode: e.target.value.toUpperCase() })} className="w-full px-3 py-2 font-mono uppercase border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Branch Name</label>
            <input value={bill.branchName || ''} onChange={(e) => setBill({ ...bill, branchName: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">UPI ID (Optional)</label>
            <input value={bill.upiId || ''} onChange={(e) => setBill({ ...bill, upiId: e.target.value })} placeholder="name@bank" className="w-full px-3 py-2 font-mono border border-slate-200 rounded-lg" />
          </div>
        </div>
      </form>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-xs text-slate-600 space-y-1.5">
        <div className="font-semibold text-slate-900">Zero-Budget Open-Source Stack Summary</div>
        <p>Database &amp; Login: Firebase Firestore free tier + Google Auth · PDF Engine: jsPDF (client-side) · Excel Export: ExcelJS (client-side) · CSV: native UTF-8 · Sharing: WhatsApp click-to-chat (`wa.me`) · Attachments: free external share links (Google Drive/Dropbox) to avoid paid Firebase Storage.</p>
      </div>
    </div>
  );
}
