import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Customer,
  Followup,
  FollowupPriority,
  FollowupType,
} from '../../types/models';
import { buildWhatsAppUrl, formatDisplayDate, todayISO } from '../../lib/format';
import { deleteFollowup, saveFollowup } from '../../lib/firestoreService';

interface FollowupsTabProps {
  followups: Followup[];
  customers: Customer[];
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const TYPE_LABEL: Record<FollowupType, string> = {
  call: 'Phone Call',
  whatsapp: 'WhatsApp',
  email: 'Email',
  site_visit: 'Site Visit',
  factory_demo: 'Factory Demo',
};

const PRIORITY_STYLE: Record<FollowupPriority, string> = {
  high: 'text-red-700 font-semibold',
  medium: 'text-amber-700 font-semibold',
  low: 'text-slate-600 font-medium',
};

export function FollowupsTab({
  followups,
  customers,
  onRefresh,
  onNotify,
}: FollowupsTabProps) {
  const [filter, setFilter] = useState<'pending' | 'overdue' | 'today' | 'completed' | 'all'>('pending');
  const [modalOpen, setModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [quoteNumber, setQuoteNumber] = useState('');
  const [type, setType] = useState<FollowupType>('call');
  const [scheduledDate, setScheduledDate] = useState(todayISO());
  const [scheduledTime, setScheduledTime] = useState('11:00');
  const [priority, setPriority] = useState<FollowupPriority>('medium');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const today = todayISO();

  const filtered = useMemo(() => {
    return followups.filter((f) => {
      if (filter === 'all') return true;
      if (filter === 'completed') return f.status === 'completed';
      if (filter === 'pending') return f.status === 'pending';
      if (filter === 'today') return f.status === 'pending' && f.scheduledDate === today;
      if (filter === 'overdue') return f.status === 'pending' && f.scheduledDate < today;
      return true;
    });
  }, [followups, filter, today]);

  function handlePickCustomer(id: string) {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    setCustomerName(c.contactPerson);
    setCompanyName(c.companyName);
    setPhone(c.phone);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveFollowup({
        customerId: customerId || undefined,
        customerName: customerName.trim(),
        companyName: companyName.trim(),
        phone: phone.trim(),
        quoteNumber: quoteNumber.trim() || undefined,
        type,
        scheduledDate,
        scheduledTime,
        priority,
        notes: notes.trim() || undefined,
        status: 'pending',
      });
      onNotify('success', 'Follow-up scheduled.');
      setModalOpen(false);
      setCustomerId('');
      setCustomerName('');
      setCompanyName('');
      setPhone('');
      setQuoteNumber('');
      setNotes('');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to schedule follow-up.');
    } finally {
      setSaving(false);
    }
  }

  async function handleComplete(f: Followup) {
    const outcome = window.prompt('Optional call/demo outcome note:', f.outcome || '') ?? f.outcome ?? '';
    try {
      const { id, createdAt: _c, updatedAt: _u, ...rest } = f;
      await saveFollowup({ ...rest, status: 'completed', outcome }, id);
      onNotify('success', `Marked follow-up with ${f.companyName} completed.`);
      await onRefresh();
    } catch {
      onNotify('error', 'Could not update follow-up.');
    }
  }

  async function handleDelete(f: Followup) {
    if (!window.confirm(`Delete follow-up for ${f.companyName}?`)) return;
    try {
      await deleteFollowup(f.id);
      onNotify('success', 'Follow-up removed.');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to delete follow-up.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Follow-up Schedule</h2>
          <p className="text-xs text-slate-500">Track calls, factory demos, site visits, and quote reminders</p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Schedule Follow-up
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {([
          ['pending', 'Pending'],
          ['overdue', 'Overdue'],
          ['today', 'Today'],
          ['completed', 'Completed'],
          ['all', 'All'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap ${
              filter === key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 mb-1">No follow-ups in this view</p>
            <p className="text-xs text-slate-500">Schedule a call or factory demo to keep leads moving forward.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((f) => {
              const isOverdue = f.status === 'pending' && f.scheduledDate < today;
              return (
                <div key={f.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className={PRIORITY_STYLE[f.priority]}>
                        {f.priority.charAt(0).toUpperCase() + f.priority.slice(1)} Priority
                      </span>
                      <span>·</span>
                      <span>{TYPE_LABEL[f.type]}</span>
                      <span>·</span>
                      <span className={`tabular-nums ${isOverdue ? 'text-red-700 font-semibold' : 'text-slate-700'}`}>
                        {formatDisplayDate(f.scheduledDate)}{f.scheduledTime ? ` at ${f.scheduledTime}` : ''}
                        {isOverdue ? ' (Overdue)' : ''}
                      </span>
                      {f.quoteNumber && (
                        <>
                          <span>·</span>
                          <span className="font-mono text-slate-700">{f.quoteNumber}</span>
                        </>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {f.companyName} <span className="font-normal text-slate-600">— {f.customerName} ({f.phone})</span>
                    </div>
                    {f.notes && <p className="text-xs text-slate-600">{f.notes}</p>}
                    {f.outcome && (
                      <p className="text-xs text-emerald-700">Outcome: {f.outcome}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={buildWhatsAppUrl(
                        f.phone,
                        `Hello ${f.customerName} (${f.companyName}), following up from Kedar Mechatronics${f.quoteNumber ? ` regarding quotation ${f.quoteNumber}` : ''}.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                      title="WhatsApp Follow-up"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                    {f.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleComplete(f)}
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Done
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(f)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4" onClick={() => setModalOpen(false)}>
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Schedule Follow-up</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {customers.length > 0 && (
              <select value={customerId} onChange={(e) => handlePickCustomer(e.target.value)} className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg">
                <option value="">Autofill from saved customer...</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.companyName} — {c.contactPerson}</option>)}
              </select>
            )}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <input required placeholder="Company Name *" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg" />
              <input required placeholder="Contact Person *" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg" />
              <input required placeholder="Phone *" value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg" />
              <input placeholder="Quote No. (Optional)" value={quoteNumber} onChange={(e) => setQuoteNumber(e.target.value)} className="px-3 py-2 font-mono text-xs border border-slate-200 rounded-lg" />
              <select value={type} onChange={(e) => setType(e.target.value as FollowupType)} className="px-3 py-2 bg-white border border-slate-200 rounded-lg">
                <option value="call">Phone Call</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
                <option value="factory_demo">Factory Demo</option>
                <option value="site_visit">Site Visit</option>
              </select>
              <select value={priority} onChange={(e) => setPriority(e.target.value as FollowupPriority)} className="px-3 py-2 bg-white border border-slate-200 rounded-lg">
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
              <input type="date" required value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg tabular-nums" />
              <input type="time" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg tabular-nums" />
            </div>
            <textarea rows={2} placeholder="Agenda / notes..." value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer">
                {saving ? 'Saving...' : 'Save Reminder'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
