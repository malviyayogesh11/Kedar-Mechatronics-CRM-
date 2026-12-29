import { useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  BUSINESS_TYPES,
  INDIAN_STATES,
  type Customer,
} from '../../types/models';
import { buildWhatsAppUrl } from '../../lib/format';
import { downloadCsv, exportCustomersExcel } from '../../lib/exports';
import { deleteCustomer, saveCustomer } from '../../lib/firestoreService';

interface CustomersTabProps {
  customers: Customer[];
  onRefresh: () => Promise<void>;
  onNewQuotationForCustomer: (cust: Customer) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function CustomersTab({
  customers,
  onRefresh,
  onNewQuotationForCustomer,
  onNotify,
}: CustomersTabProps) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Customer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Gujarat');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.companyName.toLowerCase().includes(q) ||
        c.contactPerson.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        (c.gstNumber || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  function openNew() {
    setEditing(null);
    setCompanyName('');
    setContactPerson('');
    setBusinessType(BUSINESS_TYPES[0]);
    setPhone('');
    setEmail('');
    setGstNumber('');
    setCity('');
    setStateName('Gujarat');
    setAddress('');
    setNotes('');
    setModalOpen(true);
  }

  function openEdit(c: Customer) {
    setEditing(c);
    setCompanyName(c.companyName);
    setContactPerson(c.contactPerson);
    setBusinessType(c.businessType);
    setPhone(c.phone);
    setEmail(c.email || '');
    setGstNumber(c.gstNumber || '');
    setCity(c.city);
    setStateName(c.state);
    setAddress(c.address || '');
    setNotes(c.notes || '');
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const st = INDIAN_STATES.find((s) => s.name === stateName);
      await saveCustomer(
        {
          companyName,
          contactPerson,
          businessType,
          phone,
          whatsapp: phone,
          email: email || undefined,
          gstNumber: gstNumber || undefined,
          address: address || undefined,
          city,
          state: stateName,
          stateCode: st?.code,
          notes: notes || undefined,
          sourceInquiryId: editing?.sourceInquiryId,
          totalInquiries: editing?.totalInquiries ?? 0,
          totalQuotations: editing?.totalQuotations ?? 0,
        },
        editing?.id
      );
      onNotify('success', editing ? 'Customer updated.' : 'Customer added.');
      setModalOpen(false);
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to save customer.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: Customer) {
    if (!window.confirm(`Delete customer "${c.companyName}"?`)) return;
    try {
      await deleteCustomer(c.id);
      onNotify('success', 'Customer deleted.');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to delete customer.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Customer Directory</h2>
          <p className="text-xs text-slate-500">{customers.length} accounts persisted in Firestore</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportCustomersExcel(filtered)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `Kedar_Customers_${new Date().toISOString().slice(0, 10)}.csv`,
                ['Company', 'Contact', 'Business Type', 'Phone', 'Email', 'GSTIN', 'City', 'State'],
                filtered.map((c) => [c.companyName, c.contactPerson, c.businessType, c.phone, c.email, c.gstNumber, c.city, c.state])
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Customer
          </button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company, phone, GSTIN..."
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 mb-1">No customers yet</p>
            <p className="text-xs text-slate-500 mb-4">
              Convert an inquiry to a customer or add a business account directly.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
            >
              Add First Customer
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Company / Contact</th>
                  <th className="py-3 px-4">Business Type</th>
                  <th className="py-3 px-4">Phone / Email</th>
                  <th className="py-3 px-4">Location / GSTIN</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{c.companyName}</div>
                      <div className="text-xs text-slate-500">{c.contactPerson}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{c.businessType}</td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-slate-900 tabular-nums">{c.phone}</div>
                      <div className="text-slate-500">{c.email || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-slate-800">{c.city}, {c.state}</div>
                      <div className="font-mono text-slate-500">{c.gstNumber || 'No GSTIN'}</div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onNewQuotationForCustomer(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          Quote
                        </button>
                        <a
                          href={buildWhatsAppUrl(c.whatsapp || c.phone, `Hello ${c.contactPerson}, greetings from Kedar Mechatronics.`)}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                        <button type="button" onClick={() => openEdit(c)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDelete(c)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer">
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{editing ? 'Edit Customer' : 'Add Customer'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required placeholder="Company Name *" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input required placeholder="Contact Person *" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <select value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg">
                {BUSINESS_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              <input required placeholder="Phone *" value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input placeholder="GSTIN (Optional)" value={gstNumber} onChange={(e) => setGstNumber(e.target.value.toUpperCase())} className="px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg" />
              <input required placeholder="City *" value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <select value={stateName} onChange={(e) => setStateName(e.target.value)} className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg">
                {INDIAN_STATES.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <input placeholder="Full Address" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <textarea rows={2} placeholder="Internal notes..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer">
                {saving ? 'Saving...' : 'Save Customer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
