import { useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BUSINESS_TYPES,
  INDIAN_STATES,
  type Inquiry,
  type InquiryStatus,
  type Machine,
} from '../../types/models';
import {
  buildWhatsAppUrl,
  formatTimestamp,
  generateInquiryRef,
} from '../../lib/format';
import { downloadCsv, exportInquiriesExcel } from '../../lib/exports';
import { deleteInquiry, saveAdminInquiry, saveCustomer } from '../../lib/firestoreService';

interface InquiriesTabProps {
  inquiries: Inquiry[];
  machines: Machine[];
  onRefresh: () => Promise<void>;
  onDraftQuotation: (inq: Inquiry) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const STATUS_LABEL: Record<InquiryStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  quoted: 'Quoted',
  converted: 'Converted',
  closed: 'Closed',
};

const STATUS_COLOR: Record<InquiryStatus, string> = {
  new: 'text-sky-700 font-semibold',
  contacted: 'text-amber-700 font-semibold',
  quoted: 'text-indigo-700 font-semibold',
  converted: 'text-emerald-700 font-semibold',
  closed: 'text-slate-500 font-medium',
};

export function InquiriesTab({
  inquiries,
  machines,
  onRefresh,
  onDraftQuotation,
  onNotify,
}: InquiriesTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [selected, setSelected] = useState<Inquiry | null>(null);
  const [adding, setAdding] = useState(false);

  // Manual inquiry form
  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Gujarat');
  const [machineName, setMachineName] = useState(machines[0]?.name || 'Kedar 4×8 ft Wood CNC Router');
  const [requirementDetails, setRequirementDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (!q) return true;
      return (
        i.companyName.toLowerCase().includes(q) ||
        i.customerName.toLowerCase().includes(q) ||
        i.refNo.toLowerCase().includes(q) ||
        i.phone.toLowerCase().includes(q) ||
        i.city.toLowerCase().includes(q) ||
        i.machineName.toLowerCase().includes(q)
      );
    });
  }, [inquiries, search, statusFilter]);

  async function handleStatusChange(inq: Inquiry, next: InquiryStatus) {
    try {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = inq;
      await saveAdminInquiry({ ...rest, status: next }, id);
      onNotify('success', `${inq.refNo} marked as ${STATUS_LABEL[next]}.`);
      await onRefresh();
      if (selected?.id === id) setSelected({ ...inq, status: next });
    } catch {
      onNotify('error', 'Failed to update inquiry status.');
    }
  }

  async function handleConvertToCustomer(inq: Inquiry) {
    try {
      const st = INDIAN_STATES.find((s) => s.name === inq.state);
      const custId = await saveCustomer({
        companyName: inq.companyName,
        contactPerson: inq.customerName,
        businessType: inq.businessType,
        phone: inq.phone,
        whatsapp: inq.phone,
        email: inq.email,
        gstNumber: inq.gstNumber,
        city: inq.city,
        state: inq.state,
        stateCode: st?.code,
        notes: inq.requirementDetails,
        sourceInquiryId: inq.id,
        totalInquiries: 1,
        totalQuotations: 0,
      });
      const { id, createdAt: _c, updatedAt: _u, ...rest } = inq;
      await saveAdminInquiry({ ...rest, customerId: custId, status: inq.status === 'new' ? 'contacted' : inq.status }, id);
      onNotify('success', `Customer record created for ${inq.companyName}.`);
      await onRefresh();
      setSelected({ ...inq, customerId: custId });
    } catch {
      onNotify('error', 'Could not create customer record.');
    }
  }

  async function handleDelete(inq: Inquiry) {
    if (!window.confirm(`Delete inquiry ${inq.refNo} (${inq.companyName})?`)) return;
    try {
      await deleteInquiry(inq.id);
      onNotify('success', `Inquiry ${inq.refNo} deleted.`);
      if (selected?.id === inq.id) setSelected(null);
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to delete inquiry.');
    }
  }

  async function handleManualAdd(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const matched = machines.find((m) => `${m.name} (${m.modelCode})` === machineName || m.name === machineName);
      await saveAdminInquiry({
        refNo: generateInquiryRef(),
        customerName: customerName.trim(),
        companyName: companyName.trim(),
        businessType,
        phone: phone.trim(),
        email: email.trim() || undefined,
        city: city.trim(),
        state: stateName,
        machineId: matched?.id,
        machineName,
        estimatedQuantity: 1,
        requirementDetails: requirementDetails.trim() || 'Logged by admin.',
        source: 'admin_entry',
        status: 'new',
      });
      onNotify('success', 'Inquiry logged successfully.');
      setAdding(false);
      setCustomerName('');
      setCompanyName('');
      setPhone('');
      setEmail('');
      setCity('');
      setRequirementDetails('');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to log inquiry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customer Inquiries</h2>
          <p className="text-xs text-slate-500">
            {inquiries.length} total records · Private admin-only collection
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportInquiriesExcel(filtered)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `Kedar_Inquiries_${new Date().toISOString().slice(0, 10)}.csv`,
                ['Ref', 'Date', 'Company', 'Contact', 'Business Type', 'Phone', 'City', 'State', 'Machine', 'Qty', 'Status'],
                filtered.map((i) => [
                  i.refNo, formatTimestamp(i.createdAt), i.companyName, i.customerName,
                  i.businessType, i.phone, i.city, i.state, i.machineName, i.estimatedQuantity, i.status,
                ])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Inquiry
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, phone, city, ref..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {(['all', 'new', 'contacted', 'quoted', 'converted', 'closed'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === s
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {s === 'all' ? 'All' : STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 mb-1">No inquiries found</p>
            <p className="text-xs text-slate-500">
              Inquiries submitted from the public website form appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Ref / Date</th>
                  <th className="py-3 px-4">Company / Contact</th>
                  <th className="py-3 px-4">Machine Requested</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inq) => (
                  <tr
                    key={inq.id}
                    className="hover:bg-slate-50 cursor-pointer"
                    onClick={() => setSelected(inq)}
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">{inq.refNo}</div>
                      <div className="text-[11px] text-slate-500">{formatTimestamp(inq.createdAt)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{inq.companyName}</div>
                      <div className="text-xs text-slate-500">
                        {inq.customerName} · <span className="tabular-nums">{inq.phone}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-medium text-slate-800 max-w-[220px] truncate">{inq.machineName}</div>
                      <div className="text-[11px] text-slate-500">{inq.businessType} · Qty {inq.estimatedQuantity}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {inq.city}, {inq.state}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className={STATUS_COLOR[inq.status]}>{STATUS_LABEL[inq.status]}</span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDraftQuotation(inq)}
                          title="Draft Quotation"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          Quote
                        </button>
                        <a
                          href={buildWhatsAppUrl(
                            inq.phone,
                            `Hello ${inq.customerName} (${inq.companyName}), thank you for your inquiry ${inq.refNo} at Kedar Mechatronics regarding ${inq.machineName}.`
                          )}
                          target="_blank"
                          rel="noreferrer"
                          title="WhatsApp Customer"
                          className="p-1.5 text-emerald-700 border border-emerald-200 bg-emerald-50 rounded-md hover:bg-emerald-100"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inquiry Detail Drawer Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-slate-500">{selected.refNo} · {formatTimestamp(selected.createdAt)}</div>
                <h3 className="text-lg font-bold text-slate-900">{selected.companyName}</h3>
                <div className="text-sm text-slate-600">{selected.customerName} · {selected.businessType}</div>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-4">
              <div><span className="text-slate-500 block">Phone</span><span className="font-medium text-slate-900 tabular-nums">{selected.phone}</span></div>
              <div><span className="text-slate-500 block">Email</span><span className="font-medium text-slate-900">{selected.email || '—'}</span></div>
              <div><span className="text-slate-500 block">Location</span><span className="font-medium text-slate-900">{selected.city}, {selected.state}</span></div>
              <div><span className="text-slate-500 block">GSTIN</span><span className="font-mono font-medium text-slate-900">{selected.gstNumber || '—'}</span></div>
              <div className="col-span-2"><span className="text-slate-500 block">Requested Machine</span><span className="font-semibold text-slate-900">{selected.machineName} (Qty: {selected.estimatedQuantity})</span></div>
              {selected.budgetRange && (
                <div><span className="text-slate-500 block">Budget</span><span className="font-medium text-slate-900">{selected.budgetRange}</span></div>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-700 mb-1">Requirement Details</div>
              <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 whitespace-pre-wrap">
                {selected.requirementDetails}
              </p>
            </div>

            {(selected.attachmentUrl || selected.attachmentName) && (
              <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-700">Customer Attachment</div>
                  <div className="text-slate-600">{selected.attachmentName || selected.attachmentUrl}</div>
                </div>
                {selected.attachmentUrl && (
                  <a
                    href={selected.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-sky-700 bg-white border border-sky-200 rounded-md hover:bg-sky-50"
                  >
                    Open Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 mr-1">Update status:</span>
              {(['new', 'contacted', 'quoted', 'converted', 'closed'] as InquiryStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(selected, st)}
                  className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                    selected.status === st
                      ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {STATUS_LABEL[st]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleDelete(selected)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {!selected.customerId && (
                  <button
                    type="button"
                    onClick={() => handleConvertToCustomer(selected)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Save to Customers
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onDraftQuotation(selected);
                    setSelected(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Generate Draft Quotation
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Log Inquiry Modal */}
      {adding && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setAdding(false)}
        >
          <form
            onSubmit={handleManualAdd}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Log Manual Inquiry</h3>
              <button type="button" onClick={() => setAdding(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Contact Name *" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input required placeholder="Company / Store *" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <select value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg">
                {BUSINESS_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              <input required type="tel" placeholder="Phone *" value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input required placeholder="City *" value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <select value={stateName} onChange={(e) => setStateName(e.target.value)} className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg">
                {INDIAN_STATES.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <select value={machineName} onChange={(e) => setMachineName(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg">
              {machines.map((m) => (
                <option key={m.id} value={`${m.name} (${m.modelCode})`}>{m.name} ({m.modelCode})</option>
              ))}
            </select>
            <textarea rows={2} placeholder="Requirement notes..." value={requirementDetails} onChange={(e) => setRequirementDetails(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdding(false)} className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer">
                {busy ? 'Saving...' : 'Save Inquiry'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
