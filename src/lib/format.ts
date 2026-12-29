import type { MachineImageKey, QuotationItem } from '../types/models';

export const IMAGE_MAP: Record<MachineImageKey, string> = {
  factory: '/src/assets/images/hero_cnc_factory_1798544985745.jpg',
  wood: '/src/assets/images/machine_wood_router_1798544986472.jpg',
  stone: '/src/assets/images/machine_stone_router_1798544986530.jpg',
  double_head: '/src/assets/images/machine_double_head_1798544988965.jpg',
  rotary: '/src/assets/images/machine_rotary_pillar_1798544988971.jpg',
  custom: '/src/assets/images/hero_cnc_factory_1798544985745.jpg',
};

export function resolveMachineImage(imageKey: MachineImageKey, imageUrl?: string): string {
  if (imageUrl && imageUrl.startsWith('https://')) {
    return imageUrl;
  }
  return IMAGE_MAP[imageKey] || IMAGE_MAP.wood;
}

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatINRCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (safe >= 10000000) return `₹${(safe / 10000000).toFixed(2)} Cr`;
  if (safe >= 100000) return `₹${(safe / 100000).toFixed(2)} L`;
  return formatINR(safe);
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDisplayDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  return ts.toDate().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function generateDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'doc';
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${cleanPrefix}-${stamp}-${rand}`;
}

export function generateInquiryRef(): string {
  const d = new Date();
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INQ-${y}${m}-${rand}`;
}

export function generateQuoteNumber(prefix: string, existingCount: number): string {
  const cleanPrefix = (prefix || 'KM').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8) || 'KM';
  const now = new Date();
  const yr = now.getFullYear();
  const startYear = now.getMonth() >= 3 ? yr : yr - 1;
  const endYear = String(startYear + 1).slice(-2);
  const seq = String(existingCount + 1).padStart(3, '0');
  return `${cleanPrefix}/${startYear}-${endYear}/${seq}`;
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const target = normalizePhoneForWhatsApp(phone);
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function calculateQuotationLine(item: {
  id: string;
  machineId?: string;
  name: string;
  modelCode: string;
  description: string;
  hsnCode: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  gstRate: number;
}): QuotationItem {
  const qty = Math.max(0, Number(item.quantity) || 0);
  const price = Math.max(0, Number(item.unitPrice) || 0);
  const discPct = Math.min(100, Math.max(0, Number(item.discountPercent) || 0));
  const gst = Math.min(28, Math.max(0, Number(item.gstRate) || 0));
  const gross = qty * price;
  const discount = gross * (discPct / 100);
  const taxableValue = Math.round((gross - discount) * 100) / 100;
  const taxAmount = Math.round(taxableValue * (gst / 100) * 100) / 100;
  const lineTotal = Math.round((taxableValue + taxAmount) * 100) / 100;
  return {
    ...item,
    quantity: qty,
    unitPrice: price,
    discountPercent: discPct,
    gstRate: gst,
    taxableValue,
    taxAmount,
    lineTotal,
  };
}

export function computeQuotationTotals(params: {
  items: QuotationItem[];
  freightCharges: number;
  installationCharges: number;
  supplyType: 'intra' | 'inter';
  extraChargesGstRate?: number;
}) {
  const computedItems = params.items.map(calculateQuotationLine);
  const subtotal = round2(
    computedItems.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0)
  );
  const itemsTaxable = round2(computedItems.reduce((sum, i) => sum + i.taxableValue, 0));
  const discountAmount = round2(Math.max(0, subtotal - itemsTaxable));
  const freightCharges = round2(Math.max(0, Number(params.freightCharges) || 0));
  const installationCharges = round2(Math.max(0, Number(params.installationCharges) || 0));
  const extraGstRate =
    params.extraChargesGstRate !== undefined
      ? params.extraChargesGstRate
      : computedItems[0]?.gstRate ?? 18;

  const extraCharges = freightCharges + installationCharges;
  const extraTax = round2(extraCharges * (extraGstRate / 100));
  const itemsTax = round2(computedItems.reduce((sum, i) => sum + i.taxAmount, 0));

  const taxableAmount = round2(itemsTaxable + extraCharges);
  const totalTax = round2(itemsTax + extraTax);

  const cgstAmount = params.supplyType === 'intra' ? round2(totalTax / 2) : 0;
  const sgstAmount = params.supplyType === 'intra' ? round2(totalTax - cgstAmount) : 0;
  const igstAmount = params.supplyType === 'inter' ? totalTax : 0;

  const rawTotal = taxableAmount + totalTax;
  const roundedTotal = Math.round(rawTotal);
  const roundOff = round2(roundedTotal - rawTotal);

  return {
    items: computedItems,
    subtotal,
    discountAmount,
    freightCharges,
    installationCharges,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalTax,
    roundOff,
    grandTotal: roundedTotal,
  };
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

function threeDigitsToWords(n: number): string {
  const hundred = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(' ');
}

export function amountToWordsINR(amount: number): string {
  const n = Math.round(Math.abs(amount));
  if (n === 0) return 'Indian Rupees Zero Only';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const remainder = n % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${threeDigitsToWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (remainder > 0) parts.push(threeDigitsToWords(remainder));

  return `Indian Rupees ${parts.join(' ')} Only`;
}

export function isValidHttpsUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeCsvText(val: string | number | boolean | null | undefined): string {
  const s = String(val ?? '');
  if (s.includes('"') || s.includes(',') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
