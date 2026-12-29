import type { Timestamp } from 'firebase/firestore';

export type MachineCategory =
  | 'Wood CNC Router'
  | 'Stone CNC Router'
  | 'Double Head CNC'
  | 'Rotary & Pillar CNC'
  | 'Temple & Statue CNC'
  | 'Accessories & Training';

export type MachineImageKey = 'wood' | 'stone' | 'double_head' | 'rotary' | 'factory' | 'custom';

export type InquiryStatus = 'new' | 'contacted' | 'quoted' | 'converted' | 'closed';
export type QuotationStatus = 'draft' | 'sent' | 'negotiation' | 'approved' | 'rejected' | 'converted';
export type FollowupType = 'call' | 'whatsapp' | 'email' | 'site_visit' | 'factory_demo';
export type FollowupPriority = 'low' | 'medium' | 'high';
export type FollowupStatus = 'pending' | 'completed' | 'cancelled';

export interface Machine {
  id: string;
  name: string;
  modelCode: string;
  category: MachineCategory;
  workingArea: string;
  spindlePower: string;
  driveSystem: string;
  controlSystem: string;
  guideRails?: string;
  tableType?: string;
  basePrice: number;
  gstRate: number;
  hsnCode: string;
  warrantyMonths: number;
  leadTimeDays: number;
  imageKey: MachineImageKey;
  imageUrl?: string;
  shortDescription: string;
  applications?: string[];
  isActive: boolean;
  sortOrder: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Inquiry {
  id: string;
  refNo: string;
  customerName: string;
  companyName: string;
  businessType: string;
  phone: string;
  email?: string;
  city: string;
  state: string;
  gstNumber?: string;
  machineId?: string;
  machineName: string;
  estimatedQuantity: number;
  budgetRange?: string;
  requirementDetails: string;
  attachmentName?: string;
  attachmentUrl?: string;
  source: 'website_form' | 'admin_entry';
  status: InquiryStatus;
  customerId?: string;
  quotationId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Customer {
  id: string;
  companyName: string;
  contactPerson: string;
  businessType: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  gstNumber?: string;
  address?: string;
  city: string;
  state: string;
  stateCode?: string;
  notes?: string;
  sourceInquiryId?: string;
  totalInquiries?: number;
  totalQuotations?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface QuotationItem {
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
  taxableValue: number;
  taxAmount: number;
  lineTotal: number;
}

export interface Quotation {
  id: string;
  quoteNumber: string;
  quoteDate: string;
  validUntil: string;
  customerId?: string;
  customerName: string;
  companyName: string;
  businessType?: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  customerCity?: string;
  customerState?: string;
  customerGst?: string;
  inquiryId?: string;
  placeOfSupply: string;
  supplyType: 'intra' | 'inter';
  items: QuotationItem[];
  subtotal: number;
  discountAmount: number;
  freightCharges: number;
  installationCharges: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  roundOff: number;
  grandTotal: number;
  paymentTerms?: string;
  deliveryTerms?: string;
  warrantyTerms?: string;
  notes?: string;
  status: QuotationStatus;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Followup {
  id: string;
  customerId?: string;
  customerName: string;
  companyName: string;
  phone: string;
  inquiryId?: string;
  quotationId?: string;
  quoteNumber?: string;
  type: FollowupType;
  scheduledDate: string;
  scheduledTime?: string;
  notes?: string;
  outcome?: string;
  priority: FollowupPriority;
  status: FollowupStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicCompanySettings {
  companyName: string;
  tagline?: string;
  ownerName?: string;
  email: string;
  phonePrimary: string;
  phoneSecondary?: string;
  whatsappNumber?: string;
  website?: string;
  gstNumber: string;
  addressLine1?: string;
  addressLine2?: string;
  city: string;
  state: string;
  stateCode: string;
  pincode?: string;
  defaultGstRate: number;
  defaultWarrantyMonths?: number;
  defaultValidityDays?: number;
  quotePrefix: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  updatedAt?: Timestamp | null;
}

export interface BillingSettings {
  bankName: string;
  accountHolder: string;
  accountNumber?: string;
  ifscCode?: string;
  branchName?: string;
  upiId?: string;
  updatedAt?: Timestamp | null;
}

export const MACHINE_CATEGORIES: MachineCategory[] = [
  'Wood CNC Router',
  'Stone CNC Router',
  'Double Head CNC',
  'Rotary & Pillar CNC',
  'Temple & Statue CNC',
  'Accessories & Training',
];

export const BUSINESS_TYPES: string[] = [
  'Furniture Manufacturing',
  'Door & Jali Fabrication',
  'Marble & Granite Works',
  'Temple & Stone Architecture',
  'Interior & Modular Kitchen',
  'Sign Board & ACP Shop',
  'Die, Mould & Pattern Making',
  'Industrial Engineering Workshop',
  'Machinery Dealer / Reseller',
  'Other',
];

export const BUDGET_RANGES: string[] = [
  'Under ₹5 Lakh',
  '₹5 Lakh – ₹8 Lakh',
  '₹8 Lakh – ₹12 Lakh',
  '₹12 Lakh – ₹20 Lakh',
  'Above ₹20 Lakh',
];

export const INDIAN_STATES: { name: string; code: string }[] = [
  { name: 'Gujarat', code: '24' },
  { name: 'Maharashtra', code: '27' },
  { name: 'Rajasthan', code: '08' },
  { name: 'Madhya Pradesh', code: '23' },
  { name: 'Uttar Pradesh', code: '09' },
  { name: 'Delhi', code: '07' },
  { name: 'Karnataka', code: '29' },
  { name: 'Tamil Nadu', code: '33' },
  { name: 'Telangana', code: '36' },
  { name: 'Andhra Pradesh', code: '37' },
  { name: 'Kerala', code: '32' },
  { name: 'West Bengal', code: '19' },
  { name: 'Punjab', code: '03' },
  { name: 'Haryana', code: '06' },
  { name: 'Bihar', code: '10' },
  { name: 'Odisha', code: '21' },
  { name: 'Chhattisgarh', code: '22' },
  { name: 'Jharkhand', code: '20' },
  { name: 'Assam', code: '18' },
  { name: 'Uttarakhand', code: '05' },
  { name: 'Himachal Pradesh', code: '02' },
  { name: 'Goa', code: '30' },
  { name: 'Jammu & Kashmir', code: '01' },
  { name: 'Export / International', code: '99' },
];

export const DEFAULT_PUBLIC_SETTINGS: PublicCompanySettings = {
  companyName: 'Kedar Mechatronics',
  tagline: 'Manufacturer & Exporter of Precision Wood & Stone CNC Router Machines',
  ownerName: 'Kamlesh Amritlal Lohar',
  email: 'kedarcnc1@gmail.com',
  phonePrimary: '+91 8047823682',
  phoneSecondary: '+91 8047685500',
  whatsappNumber: '918047823682',
  website: 'https://www.kedarcnc.in/',
  gstNumber: '24BYOPP8669P1Z4',
  addressLine1: 'Shed No. 58, V.K. Complex, Near Mangalam Cinema, Odhav',
  addressLine2: 'No. 16, Shreeji Charan Industrial Estate, Bakrol Bujrang Road, Bakrol',
  city: 'Ahmedabad',
  state: 'Gujarat',
  stateCode: '24',
  pincode: '382415',
  defaultGstRate: 18,
  defaultWarrantyMonths: 12,
  defaultValidityDays: 15,
  quotePrefix: 'KM',
  paymentTerms:
    '50% advance along with Purchase Order. Balance 50% plus applicable GST and freight prior to dispatch from Ahmedabad factory.',
  deliveryTerms:
    'Ex-Works Ahmedabad. Standard dispatch 15–30 working days from receipt of advance payment. Installation & operator training at client site.',
};

export const DEFAULT_BILLING_SETTINGS: BillingSettings = {
  bankName: 'Update Bank Name in Settings',
  accountHolder: 'Kedar Mechatronics',
  accountNumber: '',
  ifscCode: '',
  branchName: 'Odhav, Ahmedabad',
  upiId: '',
};

/**
 * Official Kedar Mechatronics catalogue grounded strictly in kedarcnc.in / verified trade listings.
 * Indicative starting prices are editable by Admin in the Catalogue & Prices console.
 */
export const DEFAULT_MACHINE_CATALOGUE: Omit<Machine, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'km-1325-wood',
    name: 'Kedar 4×8 ft Wood CNC Router',
    modelCode: 'KM-1325',
    category: 'Wood CNC Router',
    workingArea: '1300 × 2500 × 300 mm (4 × 8 ft)',
    spindlePower: '4.5 kW / 6 kW Air-Cooled (18,000–24,000 RPM)',
    driveSystem: 'Easy Servo / Servo Motors with Planetary Gearbox',
    controlSystem: 'NK-105 G2 DSP Auto Control System',
    guideRails: '25 mm Hiwin Taiwan Linear Square Guide Rails',
    tableType: 'Heavy-Duty Aluminum T-Slot Table',
    basePrice: 540000,
    gstRate: 18,
    hsnCode: '84659990',
    warrantyMonths: 12,
    leadTimeDays: 20,
    imageKey: 'wood',
    shortDescription:
      'Heavy-duty square-tube welded steel CNC wood router built for continuous furniture, main door carving, MDF jali cutting, plywood, acrylic, PVC, and ACP panel machining.',
    applications: ['Main Door Carving', 'MDF & Wood Jali', 'Furniture Panels', 'ACP & Acrylic Signage'],
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'km-1530-wood',
    name: 'Kedar 5×10 ft Wood CNC Router',
    modelCode: 'KM-1530',
    category: 'Wood CNC Router',
    workingArea: '1500 × 3000 × 300 mm (5 × 10 ft)',
    spindlePower: '5.5 kW / 6 kW Air-Cooled High-Frequency Spindle',
    driveSystem: 'Helical Rack & Pinion (X/Y) + Ball Screw (Z), Servo Drive',
    controlSystem: 'NK-105 G2 DSP Controller (Standard G-Code)',
    guideRails: '25 mm / 30 mm Hiwin Linear Square Rails',
    tableType: 'Heavy-Duty T-Slot Bed (Vacuum Optional)',
    basePrice: 640000,
    gstRate: 18,
    hsnCode: '84659990',
    warrantyMonths: 12,
    leadTimeDays: 25,
    imageKey: 'wood',
    shortDescription:
      'Extended-bed 5×10 feet CNC router engineered for oversized commercial doors, modular kitchen shutter production, and architectural interior panel fabrication.',
    applications: ['Oversized Door Panels', 'Modular Kitchens', 'Commercial Interior Jali', 'Solid Wood Carving'],
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'kdh-1825-double',
    name: 'Double Head CNC Router Machine',
    modelCode: 'KDH-1825',
    category: 'Double Head CNC',
    workingArea: '1800 × 2500 × 300 mm (Dual Spindle)',
    spindlePower: '2 × 4.5 kW / 6 kW High-Speed Spindles',
    driveSystem: 'Dual Servo Drive with Planetary Gearbox & Helical Rack',
    controlSystem: 'DSP / Industrial Motion Controller',
    guideRails: '30 mm Hiwin Taiwan Heavy-Duty Square Rails',
    tableType: 'Reinforced Dual-Zone T-Slot Bed',
    basePrice: 1120000,
    gstRate: 18,
    hsnCode: '84659990',
    warrantyMonths: 12,
    leadTimeDays: 30,
    imageKey: 'double_head',
    shortDescription:
      'Twin-spindle industrial production CNC router designed to double throughput on identical doors, decorative panels, furniture components, and repetitive batch orders.',
    applications: ['High-Volume Door Production', 'Dual-Panel Carving', 'Furniture Batch Runs', 'Solid Wood Molding'],
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'km-stone-1325',
    name: 'Stone CNC Router & Engraving Machine',
    modelCode: 'KM-ST-1325',
    category: 'Stone CNC Router',
    workingArea: '1300 × 2500 × 300 mm (Heavy Stone Bed)',
    spindlePower: '5.5 kW / 7.5 kW Water-Cooled Heavy Spindle',
    driveSystem: 'High-Torque Servo Motors with Heavy Helical Rack',
    controlSystem: 'DSP Auto Control with Integrated Water Cooling',
    guideRails: '30 mm Sealed Dust-Protected Linear Square Rails',
    tableType: 'Stainless Water Tray + Heavy Load T-Slot Steel Bed',
    basePrice: 780000,
    gstRate: 18,
    hsnCode: '84649000',
    warrantyMonths: 12,
    leadTimeDays: 30,
    imageKey: 'stone',
    shortDescription:
      'Rigid reinforced CNC stone router with integrated mist/water tool cooling system for 2D/3D engraving and deep carving on marble, granite, sandstone, and soapstone.',
    applications: ['Marble Relief Engraving', 'Granite Lettering', 'Sandstone Panels', 'Temple Wall Carving'],
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'km-stone-1530',
    name: 'Large Format Stone CNC Router (5×10 ft)',
    modelCode: 'KM-ST-1530',
    category: 'Stone CNC Router',
    workingArea: '1500 × 3000 × 350 mm',
    spindlePower: '7.5 kW Constant-Torque Water-Cooled Spindle',
    driveSystem: 'Full AC Servo Motors + Planetary Gearbox',
    controlSystem: 'Industrial DSP / NcStudio Control System',
    guideRails: '30 mm Hiwin Linear Square Guide Rails',
    tableType: 'Full SS Water Bath with Drainage & Heavy Steel Deck',
    basePrice: 980000,
    gstRate: 18,
    hsnCode: '84649000',
    warrantyMonths: 12,
    leadTimeDays: 35,
    imageKey: 'stone',
    shortDescription:
      'High-rigidity 5×10 ft architectural stone machining center tailored for large temple murals, marble jaalis, elevation cladding, and thick granite slab sculpting.',
    applications: ['Architectural Elevation Cladding', 'Temple Mural Panels', 'Marble Jaali Cutting', 'Monumental Stonework'],
    isActive: true,
    sortOrder: 5,
  },
  {
    id: 'km-rotary-pillar',
    name: '4th-Axis Rotary Stone & Wood Pillar CNC',
    modelCode: 'KM-RP-4AX',
    category: 'Rotary & Pillar CNC',
    workingArea: 'Custom Rotary Ø300–600 mm × 2500 mm Length',
    spindlePower: '5.5 kW / 7.5 kW Water-Cooled Spindle',
    driveSystem: '4-Axis Synchronized Servo + Precision Rotary Chuck',
    controlSystem: '4-Axis Industrial DSP / Syntec-Compatible Controller',
    guideRails: '30 mm Heavy-Duty Square Linear Guide Rails',
    tableType: 'Steel T-Slot Bed with Integrated Rotary Lathe Axis',
    basePrice: 1350000,
    gstRate: 18,
    hsnCode: '84649000',
    warrantyMonths: 12,
    leadTimeDays: 40,
    imageKey: 'rotary',
    shortDescription:
      'Specialized 4-axis cylindrical carving system built for temple pillars, stone columns, balusters, wooden table legs, and 3D rotational sculptures with high repeatability.',
    applications: ['Temple Pillars & Columns', 'Cylindrical Stone Carving', 'Balusters & Newels', '3D Rotational Legs'],
    isActive: true,
    sortOrder: 6,
  },
  {
    id: 'km-temple-statue',
    name: '3D/4D Temple & Statue Carving CNC',
    modelCode: 'KM-TSC-3045',
    category: 'Temple & Statue CNC',
    workingArea: 'Custom up to 3000 × 4500 × 600 mm',
    spindlePower: '7.5 kW Heavy-Duty Water-Cooled Spindle',
    driveSystem: 'Heavy AC Servo Drive with Precision Planetary Gearboxes',
    controlSystem: 'Multi-Axis Industrial CNC Controller',
    guideRails: '30 mm Heavy-Load Linear Guide Rails',
    tableType: 'Reinforced Structural Steel Heavy-Load Table',
    basePrice: 1850000,
    gstRate: 18,
    hsnCode: '84649000',
    warrantyMonths: 12,
    leadTimeDays: 45,
    imageKey: 'rotary',
    shortDescription:
      'Engineered for large-scale temple architecture, intricate dome components, full-relief stone arches, and 3D/4D statue roughing and finishing in sandstone and marble.',
    applications: ['Temple Shikhara & Domes', '3D Statue Roughing', 'Monumental Stone Arches', 'Custom Heritage Carving'],
    isActive: true,
    sortOrder: 7,
  },
  {
    id: 'km-artcam-spares',
    name: 'CNC Tooling, Spares & ArtCAM Training Kit',
    modelCode: 'KM-ACC-PRO',
    category: 'Accessories & Training',
    workingArea: 'Compatible with KM-Series Routers',
    spindlePower: 'Optional Dust Collector / Chiller / Collets',
    driveSystem: 'Carbide Bits, Diamond Stone Cutters & ER Collets',
    controlSystem: 'Hands-on ArtCAM 2D/3D Design & G-Code Training',
    guideRails: 'Maintenance Lubrication & Spare Sensors Kit',
    tableType: 'On-Site or Ahmedabad Factory Training Program',
    basePrice: 45000,
    gstRate: 18,
    hsnCode: '84669390',
    warrantyMonths: 6,
    leadTimeDays: 7,
    imageKey: 'factory',
    shortDescription:
      'Complete operator onboarding bundle covering ArtCAM toolpath training, essential wood/stone CNC router bits, spare relays, collets, and preventive maintenance essentials.',
    applications: ['Operator ArtCAM Training', 'Wood & Stone Router Bits', 'Spindle Collets & Clamps', 'Preventive Spares'],
    isActive: true,
    sortOrder: 8,
  },
];
