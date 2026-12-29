import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Download,
  MessageCircle,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  BUSINESS_TYPES,
  INDIAN_STATES,
  type BillingSettings,
  type Customer,
  type Machine,
  type PublicCompanySettings,
  type Quotation,
  type QuotationItem,
  type QuotationStatus,
} from '../../types/models';
import {
  addDaysISO,
  amountToWordsINR,
  buildWhatsAppUrl,
  calculateQuotationLine,
  computeQuotationTotals,
  formatINR,
  generateDocId,
  generateQuoteNumber,
  todayISO,
} from '../../lib/format';
import { generateQuotationPdf } from '../../lib/exports';
import { saveQuotation } from '../../lib/firestoreService';

export interface QuotationDraftSeed {
  existing?: Quotation;
  customerId?: string;
  customerName?: string;
  companyName?: string;
  businessType?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  customerCity?: string;
  customerState?: string;
  customerGst?: string;
  inquiryId?: string;
  machineId?: string;
  machineName?: string;
  quantity?: number;
}

interface QuotationBuilderProps {
  seed: QuotationDraftSeed | null;
  machines: Machine[];
  customers: Customer[];
  company: PublicCompanySettings;
  billing: BillingSettings;
  existingQuotesCount: number;
  onSaved: (quoteId: string, linkedInquiryId?: string) => Promise<void>;
  onCancel: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

function makeEmptyLine(gstRate: number): QuotationItem {
  return calculateQuotationLine({
    id: generateDocId('ln'),
    name: 'Custom CNC Machine / Accessory',
    modelCode: 'CUSTOM',
    description: '',
    hsnCode: '84659990',
    quantity: 1,
    unitPrice: 0,
    discountPercent: 0,
    gstRate,
  });
}

function makeLineFromMachine(m: Machine, qty = 1): QuotationItem {
  return calculateQuotationLine({
    id: generateDocId('ln'),
    machineId: m.id,
    name: m.name,
    modelCode: m.modelCode,
    description: `${m.workingArea} | ${m.spindlePower} | ${m.driveSystem} | ${m.controlSystem}`,
    hsnCode: m.hsnCode,
    quantity: qty,
    unitPrice: m.basePrice,
    discountPercent: 0,
    gstRate: m.gstRate,
  });
}

export function QuotationBuilder({
  seed,
  machines,
  customers,
  company,
  billing,
  existingQuotesCount,
  onSaved,
  onCancel,
  onNotify,
}: QuotationBuilderProps) {
  const existing = seed?.existing;
  const companyState = company.state || 'Gujarat';

  const [quoteNumber, setQuoteNumber] = useState(
    existing?.quoteNumber || generateQuoteNumber(company.quotePrefix, existingQuotesCount)
  );
  const [quoteDate, setQuoteDate] = useState(existing?.quoteDate || todayISO());
  const [validUntil, setValidUntil] = useState(
    existing?.validUntil || addDaysISO(todayISO(), company.defaultValidityDays || 15)
  );
  const [status, setStatus] = useState<QuotationStatus>(existing?.status || 'draft');
  const [customerId, setCustomerId] = useState(existing?.customerId || seed?.customerId || '');
  const [inquiryId] = useState(existing?.inquiryId || seed?.inquiryId || '');
  const [customerName, setCustomerName] = useState(
    existing?.customerName || seed?.customerName || ''
  );
  const [companyName, setCompanyName] = useState(existing?.companyName || seed?.companyName || '');
  const [businessType, setBusinessType] = useState(
    existing?.businessType || seed?.businessType || BUSINESS_TYPES[0]
  );
  const [customerPhone, setCustomerPhone] = useState(
    existing?.customerPhone || seed?.customerPhone || ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    existing?.customerEmail || seed?.customerEmail || ''
  );
  const [customerAddress, setCustomerAddress] = useState(
    existing?.customerAddress || seed?.customerAddress || ''
  );
  const [customerCity, setCustomerCity] = useState(
    existing?.customerCity || seed?.customerCity || ''
  );
  const [customerState, setCustomerState] = useState(
    existing?.customerState || seed?.customerState || companyState
  );
  const [customerGst, setCustomerGst] = useState(
    existing?.customerGst || seed?.customerGst || ''
  );
  const [supplyType, setSupplyType] = useState<'intra' | 'inter'>(
    existing?.supplyType ||
      ((seed?.customerState || companyState).toLowerCase() === companyState.toLowerCase()
        ? 'intra'
        : 'inter')
  );
  const [freightCharges, setFreightCharges] = useState(existing?.freightCharges ?? 0);
  const [installationCharges, setInstallationCharges] = useState(
    existing?.installationCharges ?? 0
  );
  const [paymentTerms, setPaymentTerms] = useState(
    existing?.paymentTerms || company.paymentTerms || ''
  );
  const [deliveryTerms, setDeliveryTerms] = useState(
    existing?.deliveryTerms || company.deliveryTerms || ''
  );
  const [warrantyTerms, setWarrantyTerms] = useState(
    existing?.warrantyTerms ||
      `${company.defaultWarrantyMonths || 12} Months manufacturing defect warranty (excluding consumables & router bits).`
  );
  const [notes, setNotes] = useState(existing?.notes || '');
  const [saving, setSaving] = useState(false);

  const [items, setItems] = useState<QuotationItem[]>(() => {
    if (existing?.items?.length) return existing.items.map(calculateQuotationLine);
    if (seed?.machineId) {
      const m = machines.find((x) => x.id === seed.machineId);
      if (m) return [makeLineFromMachine(m, seed.quantity || 1)];
    }
    if (seed?.machineName) {
      const lower = seed.machineName.toLowerCase();
      const matched = machines.find(
        (m) =>
          lower.includes(m.modelCode.toLowerCase()) ||
          lower.includes(m.name.toLowerCase())
      );
      if (matched) return [makeLineFromMachine(matched, seed.quantity || 1)];
    }
    if (machines[0]) return [makeLineFromMachine(machines[0], seed?.quantity || 1)];
    return [makeEmptyLine(company.defaultGstRate || 18)];
  });

  // Sync supply type when customer state changes for new quotations
  useEffect(() => {
    if (existing) return;
    const isIntra = customerState.trim().toLowerCase() === companyState.trim().toLowerCase();
    setSupplyType(isIntra ? 'intra' : 'inter');
  }, [customerState, companyState, existing]);

  const totals = useMemo(
    () =>
      computeQuotationTotals({
        items,
        freightCharges,
        installationCharges,
        supplyType,
      }),
    [items, freightCharges, installationCharges, supplyType]
  );

  function handlePickCustomer(id: string) {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    setCustomerName(c.contactPerson);
    setCompanyName(c.companyName);
    setBusinessType(c.businessType);
    setCustomerPhone(c.phone);
    setCustomerEmail(c.email || '');
    setCustomerAddress(c.address || '');
    setCustomerCity(c.city);
    setCustomerState(c.state);
    setCustomerGst(c.gstNumber || '');
  }

  function addMachineItem(machineId: string) {
    if (!machineId) return;
    if (machineId === '__custom__') {
      setItems((prev) => [...prev, makeEmptyLine(company.defaultGstRate || 18)]);
      return;
    }
    const m = machines.find((x) => x.id === machineId);
    if (!m) return;
    setItems((prev) => [...prev, makeLineFromMachine(m, 1)]);
  }

  function updateItemField(idx: number, patch: Partial<QuotationItem>) {
    setItems((prev) =>
      prev.map((item, i) =>
        i === idx ? calculateQuotationLine({ ...item, ...patch }) : item
      )
    );
  }

  function removeItem(idx: number) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  function buildCurrentQuoteObject(): Quotation {
    return {
      id: existing?.id || 'preview',
      quoteNumber: quoteNumber.trim(),
      quoteDate,
      validUntil,
      customerId: customerId || undefined,
      customerName: customerName.trim(),
      companyName: companyName.trim(),
      businessType,
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim() || undefined,
      customerAddress: customerAddress.trim() || undefined,
      customerCity: customerCity.trim() || undefined,
      customerState,
      customerGst: customerGst.trim() || undefined,
      inquiryId: inquiryId || undefined,
      placeOfSupply: customerState,
      supplyType,
      items: totals.items,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      freightCharges: totals.freightCharges,
      installationCharges: totals.installationCharges,
      taxableAmount: totals.taxableAmount,
      cgstAmount: totals.cgstAmount,
      sgstAmount: totals.sgstAmount,
      igstAmount: totals.igstAmount,
      totalTax: totals.totalTax,
      roundOff: totals.roundOff,
      grandTotal: totals.grandTotal,
      paymentTerms,
      deliveryTerms,
      warrantyTerms,
      notes,
      status,
      createdBy: existing?.createdBy || 'admin',
    };
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!customerName.trim() || !companyName.trim() || !customerPhone.trim()) {
      onNotify('error', 'Customer name, company name, and phone number are required.');
      return;
    }
    if (totals.items.length === 0) {
      onNotify('error', 'Add at least one machine or item line.');
      return;
    }

    setSaving(true);
    try {
      const qObj = buildCurrentQuoteObject();
      const { id: _id, createdBy: _cb, ...payload } = qObj;
      const savedId = await saveQuotation(payload, existing?.id);
      onNotify('success', `Quotation ${qObj.quoteNumber} saved to database.`);
      await onSaved(savedId, inquiryId || undefined);
    } catch (err) {
      console.error(err);
      onNotify('error', 'Failed to save quotation. Check all required fields.');
    } finally {
      setSaving(false);
    }
  }

  function handleDownloadPdf() {
    if (!companyName.trim() || !customerName.trim()) {
      onNotify('error', 'Fill in customer & company details before generating PDF.');
      return;
    }
    generateQuotationPdf(buildCurrentQuoteObject(), company, billing);
    onNotify('success', 'Official GST Quotation PDF downloaded.');
  }

  const waMessage = `Hello ${customerName || 'Sir/Madam'},\n\nGreetings from *${company.companyName}* (Ahmedabad).\nHere is your quotation summary:\n\nQuotation No.: ${quoteNumber}\nDate: ${quoteDate}\nValid Until: ${validUntil}\n\nMachines:\n${totals.items.map((it, i) => `${i + 1}. ${it.name} (${it.modelCode}) × ${it.quantity} — ${formatINR(it.lineTotal)}`).join('\n')}\n\nTaxable Value: ${formatINR(totals.taxableAmount)}\nGST (${supplyType === 'intra' ? 'CGST+SGST' : 'IGST'}): ${formatINR(totals.totalTax)}\n*Grand Total: ${formatINR(totals.grandTotal)}*\n\nFor official PDF or demo scheduling, call ${company.phonePrimary}.`;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {existing ? `Edit Quotation ${existing.quoteNumber}` : 'New GST Quotation Draft'}
            </h2>
            <p className="text-xs text-slate-500">
              Automatic CGST/SGST (Gujarat) or IGST (Inter-State) calculator
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
          {customerPhone && (
            <a
              href={buildWhatsAppUrl(customerPhone, waMessage)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Share
            </a>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Quotation'}
          </button>
        </div>
      </div>

      {/* Document Meta + Customer Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900">Customer Details</h3>
            {customers.length > 0 && (
              <select
                value={customerId}
                onChange={(e) => handlePickCustomer(e.target.value)}
                className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">Autofill from saved customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} — {c.contactPerson}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Company / Store Name *</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Contact Person *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Phone / WhatsApp *</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
              <input
                type="text"
                value={customerCity}
                onChange={(e) => setCustomerCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Place of Supply (State)</label>
              <select
                value={customerState}
                onChange={(e) => setCustomerState(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s.name} value={s.name}>{s.name} ({s.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Customer GSTIN</label>
              <input
                type="text"
                value={customerGst}
                onChange={(e) => setCustomerGst(e.target.value.toUpperCase())}
                placeholder="Optional"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Business Type</label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              >
                {BUSINESS_TYPES.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Delivery / Billing Address</label>
            <input
              type="text"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Street, industrial estate, landmark..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Document Info</h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Quotation No.</label>
            <input
              type="text"
              required
              value={quoteNumber}
              onChange={(e) => setQuoteNumber(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Quote Date</label>
              <input
                type="date"
                value={quoteDate}
                onChange={(e) => setQuoteDate(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Valid Until</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">GST Supply Mode</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSupplyType('intra')}
                className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  supplyType === 'intra' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Intra (CGST+SGST)
              </button>
              <button
                type="button"
                onClick={() => setSupplyType('inter')}
                className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  supplyType === 'inter' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Inter (IGST)
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Quotation Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as QuotationStatus)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="draft">Draft</option>
              <option value="sent">Sent to Customer</option>
              <option value="negotiation">In Negotiation</option>
              <option value="approved">Approved</option>
              <option value="converted">Converted to Order</option>
              <option value="rejected">Rejected / Closed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Line Items Editor */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">Machines &amp; Line Items</h3>
          <div className="flex items-center gap-2">
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  addMachineItem(e.target.value);
                  e.target.value = '';
                }
              }}
              className="text-xs px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="">+ Add from CNC Catalogue...</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.modelCode} — {m.name} ({formatINR(m.basePrice)})
                </option>
              ))}
              <option value="__custom__">+ Custom Item / Accessory</option>
            </select>
            <button
              type="button"
              onClick={() => addMachineItem('__custom__')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Custom Line
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {totals.items.map((item, idx) => (
            <div key={item.id} className="p-4 sm:p-5 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Item / Machine Name</label>
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateItemField(idx, { name: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm font-medium border border-slate-200 rounded-md"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Model / HSN</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={item.modelCode}
                      onChange={(e) => updateItemField(idx, { modelCode: e.target.value })}
                      placeholder="Model"
                      className="w-1/2 px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                    />
                    <input
                      type="text"
                      value={item.hsnCode}
                      onChange={(e) => updateItemField(idx, { hsnCode: e.target.value })}
                      placeholder="HSN"
                      className="w-1/2 px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
                    />
                  </div>
                </div>
                <div className="md:col-span-1">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Qty</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={item.quantity}
                    onChange={(e) => updateItemField(idx, { quantity: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded-md"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Unit Rate (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={item.unitPrice}
                    onChange={(e) => updateItemField(idx, { unitPrice: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
                  />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Disc %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={item.discountPercent}
                    onChange={(e) => updateItemField(idx, { discountPercent: Number(e.target.value) || 0 })}
                    className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded-md"
                  />
                </div>
                <div className="md:col-span-1">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">GST %</label>
                  <select
                    value={item.gstRate}
                    onChange={(e) => updateItemField(idx, { gstRate: Number(e.target.value) })}
                    className="w-full px-1.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md tabular-nums"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                    <option value={28}>28%</option>
                  </select>
                </div>
                <div className="md:col-span-1 flex md:flex-col items-center md:items-end justify-between pt-1 md:pt-5">
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    disabled={totals.items.length <= 1}
                    aria-label="Remove line item"
                    className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => updateItemField(idx, { description: e.target.value })}
                  placeholder="Technical specs summary printed under machine name..."
                  className="flex-1 px-2.5 py-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md"
                />
                <div className="text-xs text-slate-600 whitespace-nowrap tabular-nums font-mono">
                  Taxable: <span className="font-semibold text-slate-900">{formatINR(item.taxableValue)}</span>
                  {' · '}
                  Total: <span className="font-semibold text-slate-900">{formatINR(item.lineTotal)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Totals & Terms */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Terms &amp; Notes</h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Payment Terms</label>
            <textarea
              rows={2}
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Delivery &amp; Installation</label>
            <textarea
              rows={2}
              value={deliveryTerms}
              onChange={(e) => setDeliveryTerms(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Warranty</label>
              <input
                type="text"
                value={warrantyTerms}
                onChange={(e) => setWarrantyTerms(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Additional Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional special inclusion..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">GST Summary</h3>
          <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-100">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Freight / Packing (₹)</label>
              <input
                type="number"
                min={0}
                value={freightCharges}
                onChange={(e) => setFreightCharges(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Installation (₹)</label>
              <input
                type="number"
                min={0}
                value={installationCharges}
                onChange={(e) => setInstallationCharges(Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
              />
            </div>
          </div>

          <div className="space-y-1.5 text-sm tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono">{formatINR(totals.subtotal, true)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="font-mono">− {formatINR(totals.discountAmount, true)}</span>
            </div>
            <div className="flex justify-between font-medium text-slate-900 pt-1 border-t border-slate-100">
              <span>Taxable Value</span>
              <span className="font-mono">{formatINR(totals.taxableAmount, true)}</span>
            </div>
            {supplyType === 'intra' ? (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>CGST</span>
                  <span className="font-mono">{formatINR(totals.cgstAmount, true)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>SGST</span>
                  <span className="font-mono">{formatINR(totals.sgstAmount, true)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600">
                <span>IGST</span>
                <span className="font-mono">{formatINR(totals.igstAmount, true)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-slate-500">
              <span>Round Off</span>
              <span className="font-mono">{totals.roundOff >= 0 ? '+' : ''}{totals.roundOff.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-3 border-t border-slate-200">
              <span className="text-base font-bold text-slate-900">Grand Total</span>
              <span className="text-2xl font-bold text-slate-900 font-mono">
                {formatINR(totals.grandTotal)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 pt-1 leading-snug">
              {amountToWordsINR(totals.grandTotal)}
            </p>
          </div>
        </div>
      </div>
    </form>
  );
}
