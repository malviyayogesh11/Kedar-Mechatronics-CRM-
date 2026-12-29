import {
  DEFAULT_MACHINE_CATALOGUE,
  type BillingSettings,
  type Customer,
  type Followup,
  type Inquiry,
  type Machine,
  type Quotation,
} from '../types/models';
import { addDaysISO, calculateQuotationLine, computeQuotationTotals, todayISO } from './format';

export const DEMO_MACHINES: Machine[] = DEFAULT_MACHINE_CATALOGUE.map((m) => ({ ...m }));

export const DEMO_BILLING: BillingSettings = {
  bankName: 'Demo Bank of India (Sample Only)',
  accountHolder: 'Kedar Mechatronics',
  accountNumber: 'XXXX-XXXX-0000',
  ifscCode: 'DEMO0001234',
  branchName: 'Odhav, Ahmedabad (Sample)',
  upiId: 'kedarcnc.demo@upi',
};

export const DEMO_CUSTOMERS: Customer[] = [
  {
    id: 'demo-cust-1',
    companyName: '[Sample] Patel Furniture & Doors',
    contactPerson: 'Mahesh Patel',
    businessType: 'Door & Jali Fabrication',
    phone: '+91 98250 11111',
    whatsapp: '+91 98250 11111',
    email: 'sample1@example.in',
    gstNumber: '24AAACP1234F1Z5',
    address: 'Plot 14, GIDC Estate, Surat',
    city: 'Surat',
    state: 'Gujarat',
    stateCode: '24',
    notes: 'Sample demo account interested in 4x8 ft wood router for teak doors.',
    totalInquiries: 1,
    totalQuotations: 1,
  },
  {
    id: 'demo-cust-2',
    companyName: '[Sample] Mewar Marble & Stone Arts',
    contactPerson: 'Vikram Singh',
    businessType: 'Marble & Granite Works',
    phone: '+91 94140 22222',
    whatsapp: '+91 94140 22222',
    email: 'sample2@example.in',
    gstNumber: '08AABCM5678K1Z2',
    address: 'NH-8 Marble Market, Makrana',
    city: 'Makrana',
    state: 'Rajasthan',
    stateCode: '08',
    notes: 'Sample demo account inquiring about heavy stone engraving CNC.',
    totalInquiries: 1,
    totalQuotations: 1,
  },
  {
    id: 'demo-cust-3',
    companyName: '[Sample] Somnath Temple Craft Studio',
    contactPerson: 'Dinesh Sharma',
    businessType: 'Temple & Stone Architecture',
    phone: '+91 98220 33333',
    whatsapp: '+91 98220 33333',
    email: 'sample3@example.in',
    address: 'MIDC Industrial Area, Pune',
    city: 'Pune',
    state: 'Maharashtra',
    stateCode: '27',
    notes: 'Sample demo account evaluating 4th-axis rotary pillar CNC.',
    totalInquiries: 1,
    totalQuotations: 0,
  },
];

export const DEMO_INQUIRIES: Inquiry[] = [
  {
    id: 'demo-inq-1',
    refNo: 'INQ-2612-1041',
    customerName: 'Mahesh Patel',
    companyName: '[Sample] Patel Furniture & Doors',
    businessType: 'Door & Jali Fabrication',
    phone: '+91 98250 11111',
    email: 'sample1@example.in',
    city: 'Surat',
    state: 'Gujarat',
    gstNumber: '24AAACP1234F1Z5',
    machineId: 'km-1325-wood',
    machineName: 'Kedar 4×8 ft Wood CNC Router (KM-1325)',
    estimatedQuantity: 1,
    budgetRange: '₹5 Lakh – ₹8 Lakh',
    requirementDetails: 'Need 4×8 ft router for teak main doors and 18 mm MDF jali cutting. Please share GST quotation.',
    attachmentName: 'door-design-sample.pdf',
    attachmentUrl: 'https://www.kedarcnc.in/',
    source: 'website_form',
    status: 'quoted',
    customerId: 'demo-cust-1',
    quotationId: 'demo-qt-1',
  },
  {
    id: 'demo-inq-2',
    refNo: 'INQ-2612-1042',
    customerName: 'Vikram Singh',
    companyName: '[Sample] Mewar Marble & Stone Arts',
    businessType: 'Marble & Granite Works',
    phone: '+91 94140 22222',
    email: 'sample2@example.in',
    city: 'Makrana',
    state: 'Rajasthan',
    gstNumber: '08AABCM5678K1Z2',
    machineId: 'km-stone-1325',
    machineName: 'Stone CNC Router & Engraving Machine (KM-ST-1325)',
    estimatedQuantity: 1,
    budgetRange: '₹8 Lakh – ₹12 Lakh',
    requirementDetails: 'Heavy water-cooled spindle machine for 3D white marble elevation relief work.',
    source: 'website_form',
    status: 'quoted',
    customerId: 'demo-cust-2',
    quotationId: 'demo-qt-2',
  },
  {
    id: 'demo-inq-3',
    refNo: 'INQ-2612-1043',
    customerName: 'Dinesh Sharma',
    companyName: '[Sample] Somnath Temple Craft Studio',
    businessType: 'Temple & Stone Architecture',
    phone: '+91 98220 33333',
    city: 'Pune',
    state: 'Maharashtra',
    machineId: 'km-rotary-pillar',
    machineName: '4th-Axis Rotary Stone & Wood Pillar CNC (KM-RP-4AX)',
    estimatedQuantity: 1,
    budgetRange: '₹12 Lakh – ₹20 Lakh',
    requirementDetails: 'Looking for rotary pillar attachment up to 450 mm diameter sandstone columns. Want factory demo in Ahmedabad.',
    source: 'website_form',
    status: 'new',
    customerId: 'demo-cust-3',
  },
  {
    id: 'demo-inq-4',
    refNo: 'INQ-2612-1044',
    customerName: 'Hitesh Solanki',
    companyName: '[Sample] Apex Interior Modular',
    businessType: 'Interior & Modular Kitchen',
    phone: '+91 99090 44444',
    city: 'Rajkot',
    state: 'Gujarat',
    machineId: 'kdh-1825-double',
    machineName: 'Double Head CNC Router Machine (KDH-1825)',
    estimatedQuantity: 1,
    budgetRange: '₹8 Lakh – ₹12 Lakh',
    requirementDetails: 'High-volume batch production for modular shutter panels.',
    source: 'admin_entry',
    status: 'contacted',
  },
];

function buildDemoQuote(params: {
  id: string;
  quoteNumber: string;
  customerId: string;
  customerName: string;
  companyName: string;
  businessType: string;
  phone: string;
  city: string;
  state: string;
  gst: string;
  inquiryId: string;
  supplyType: 'intra' | 'inter';
  machineIndex: number;
  qty: number;
  discountPct: number;
  freight: number;
  install: number;
  status: Quotation['status'];
}): Quotation {
  const m = DEMO_MACHINES[params.machineIndex];
  const line = calculateQuotationLine({
    id: `${params.id}-ln1`,
    machineId: m.id,
    name: m.name,
    modelCode: m.modelCode,
    description: `${m.workingArea} | ${m.spindlePower} | ${m.controlSystem}`,
    hsnCode: m.hsnCode,
    quantity: params.qty,
    unitPrice: m.basePrice,
    discountPercent: params.discountPct,
    gstRate: m.gstRate,
  });
  const totals = computeQuotationTotals({
    items: [line],
    freightCharges: params.freight,
    installationCharges: params.install,
    supplyType: params.supplyType,
  });
  const date = todayISO();
  return {
    id: params.id,
    quoteNumber: params.quoteNumber,
    quoteDate: date,
    validUntil: addDaysISO(date, 15),
    customerId: params.customerId,
    customerName: params.customerName,
    companyName: params.companyName,
    businessType: params.businessType,
    customerPhone: params.phone,
    customerCity: params.city,
    customerState: params.state,
    customerGst: params.gst,
    inquiryId: params.inquiryId,
    placeOfSupply: params.state,
    supplyType: params.supplyType,
    ...totals,
    paymentTerms: '50% advance with PO. Balance 50% + GST before dispatch from Ahmedabad.',
    deliveryTerms: 'Ex-Works Ahmedabad. Dispatch 15–30 working days.',
    warrantyTerms: '12 Months standard manufacturing defect warranty.',
    status: params.status,
    createdBy: 'demo',
  };
}

export const DEMO_QUOTATIONS: Quotation[] = [
  buildDemoQuote({
    id: 'demo-qt-1',
    quoteNumber: 'KM/2026-27/001',
    customerId: 'demo-cust-1',
    customerName: 'Mahesh Patel',
    companyName: '[Sample] Patel Furniture & Doors',
    businessType: 'Door & Jali Fabrication',
    phone: '+91 98250 11111',
    city: 'Surat',
    state: 'Gujarat',
    gst: '24AAACP1234F1Z5',
    inquiryId: 'demo-inq-1',
    supplyType: 'intra',
    machineIndex: 0,
    qty: 1,
    discountPct: 3,
    freight: 12000,
    install: 8000,
    status: 'approved',
  }),
  buildDemoQuote({
    id: 'demo-qt-2',
    quoteNumber: 'KM/2026-27/002',
    customerId: 'demo-cust-2',
    customerName: 'Vikram Singh',
    companyName: '[Sample] Mewar Marble & Stone Arts',
    businessType: 'Marble & Granite Works',
    phone: '+91 94140 22222',
    city: 'Makrana',
    state: 'Rajasthan',
    gst: '08AABCM5678K1Z2',
    inquiryId: 'demo-inq-2',
    supplyType: 'inter',
    machineIndex: 3,
    qty: 1,
    discountPct: 0,
    freight: 22000,
    install: 12000,
    status: 'sent',
  }),
];

export const DEMO_FOLLOWUPS: Followup[] = [
  {
    id: 'demo-fu-1',
    customerId: 'demo-cust-3',
    customerName: 'Dinesh Sharma',
    companyName: '[Sample] Somnath Temple Craft Studio',
    phone: '+91 98220 33333',
    inquiryId: 'demo-inq-3',
    type: 'factory_demo',
    scheduledDate: todayISO(),
    scheduledTime: '11:30',
    notes: 'Confirm Ahmedabad workshop demo slot for 4th-axis rotary pillar CNC.',
    priority: 'high',
    status: 'pending',
  },
  {
    id: 'demo-fu-2',
    customerId: 'demo-cust-2',
    customerName: 'Vikram Singh',
    companyName: '[Sample] Mewar Marble & Stone Arts',
    phone: '+91 94140 22222',
    quotationId: 'demo-qt-2',
    quoteNumber: 'KM/2026-27/002',
    type: 'whatsapp',
    scheduledDate: addDaysISO(todayISO(), 1),
    scheduledTime: '15:00',
    notes: 'Follow up on IGST stone CNC quotation and cooling tank specs.',
    priority: 'medium',
    status: 'pending',
  },
];
