import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_BILLING_SETTINGS,
  DEFAULT_MACHINE_CATALOGUE,
  DEFAULT_PUBLIC_SETTINGS,
  type BillingSettings,
  type Customer,
  type Followup,
  type Inquiry,
  type Machine,
  type PublicCompanySettings,
  type Quotation,
} from '../types/models';
import { auth, db, handleFirestoreError, OperationType, PRIMARY_ADMIN_EMAIL } from './firebase';
import { generateDocId } from './format';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result;
}

export async function checkIsCurrentUserAdmin(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (user.email === PRIMARY_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/* ==================== PUBLIC READS ==================== */

export async function fetchPublicSettings(): Promise<PublicCompanySettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'public'));
    if (snap.exists()) {
      return { ...DEFAULT_PUBLIC_SETTINGS, ...(snap.data() as PublicCompanySettings) };
    }
    return DEFAULT_PUBLIC_SETTINGS;
  } catch (error) {
    console.warn('Using default public settings:', error);
    return DEFAULT_PUBLIC_SETTINGS;
  }
}

export async function fetchPublicMachines(): Promise<Machine[]> {
  try {
    const q = query(
      collection(db, 'machines'),
      where('isActive', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_MACHINE_CATALOGUE.map((m) => ({ ...m }));
    }
    const items = snap.docs.map((d) => ({
      ...(d.data() as Omit<Machine, 'id'>),
      id: d.id,
    }));
    return items.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  } catch (error) {
    console.warn('Falling back to bundled official catalogue:', error);
    return DEFAULT_MACHINE_CATALOGUE.map((m) => ({ ...m }));
  }
}

/* ==================== PUBLIC INQUIRY CREATE ==================== */

export async function submitPublicInquiry(
  payload: Omit<
    Inquiry,
    'id' | 'source' | 'status' | 'customerId' | 'quotationId' | 'createdAt' | 'updatedAt'
  >
): Promise<string> {
  const id = generateDocId('inq');
  const path = `inquiries/${id}`;
  try {
    const cleanData = stripUndefined({
      refNo: payload.refNo.trim().toUpperCase().slice(0, 40),
      customerName: payload.customerName.trim().slice(0, 100),
      companyName: payload.companyName.trim().slice(0, 140),
      businessType: payload.businessType.trim().slice(0, 80),
      phone: payload.phone.trim().slice(0, 20),
      email: payload.email?.trim() ? payload.email.trim().slice(0, 120) : undefined,
      city: payload.city.trim().slice(0, 80),
      state: payload.state.trim().slice(0, 80),
      gstNumber: payload.gstNumber?.trim() ? payload.gstNumber.trim().toUpperCase().slice(0, 20) : undefined,
      machineId: payload.machineId?.trim() ? payload.machineId.trim().slice(0, 128) : undefined,
      machineName: payload.machineName.trim().slice(0, 140),
      estimatedQuantity: Math.min(1000, Math.max(1, Math.round(Number(payload.estimatedQuantity) || 1))),
      budgetRange: payload.budgetRange?.trim() ? payload.budgetRange.trim().slice(0, 80) : undefined,
      requirementDetails: (payload.requirementDetails || '').trim().slice(0, 2000),
      attachmentName: payload.attachmentName?.trim() ? payload.attachmentName.trim().slice(0, 160) : undefined,
      attachmentUrl: payload.attachmentUrl?.trim() ? payload.attachmentUrl.trim().slice(0, 500) : undefined,
      source: 'website_form',
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'inquiries', id), cleanData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/* ==================== ADMIN: MACHINES ==================== */

export async function fetchAdminMachines(): Promise<Machine[]> {
  try {
    const q = query(collection(db, 'machines'), limit(150));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      ...(d.data() as Omit<Machine, 'id'>),
      id: d.id,
    }));
    return items.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'machines');
  }
}

export async function saveMachine(
  machine: Omit<Machine, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || generateDocId('km');
  const path = `machines/${id}`;
  try {
    let createdAtValue: unknown = serverTimestamp();
    if (existingId) {
      const existingSnap = await getDoc(doc(db, 'machines', id));
      if (existingSnap.exists() && existingSnap.data()?.createdAt) {
        createdAtValue = existingSnap.data().createdAt;
      }
    }
    const data = stripUndefined({
      name: machine.name.trim().slice(0, 140),
      modelCode: machine.modelCode.trim().slice(0, 40),
      category: machine.category,
      workingArea: machine.workingArea.trim().slice(0, 100),
      spindlePower: machine.spindlePower.trim().slice(0, 100),
      driveSystem: machine.driveSystem.trim().slice(0, 120),
      controlSystem: machine.controlSystem.trim().slice(0, 120),
      guideRails: machine.guideRails?.trim() ? machine.guideRails.trim().slice(0, 120) : undefined,
      tableType: machine.tableType?.trim() ? machine.tableType.trim().slice(0, 120) : undefined,
      basePrice: Math.max(0, Number(machine.basePrice) || 0),
      gstRate: Math.min(28, Math.max(0, Number(machine.gstRate) || 18)),
      hsnCode: machine.hsnCode.trim().slice(0, 20),
      warrantyMonths: Math.min(120, Math.max(0, Number(machine.warrantyMonths) || 12)),
      leadTimeDays: Math.min(365, Math.max(0, Number(machine.leadTimeDays) || 20)),
      imageKey: machine.imageKey,
      imageUrl: machine.imageUrl?.trim() ? machine.imageUrl.trim().slice(0, 500) : undefined,
      shortDescription: machine.shortDescription.trim().slice(0, 600),
      applications: Array.isArray(machine.applications)
        ? machine.applications.filter(Boolean).slice(0, 10)
        : undefined,
      isActive: Boolean(machine.isActive),
      sortOrder: Math.min(10000, Math.max(0, Number(machine.sortOrder) || 10)),
      createdAt: createdAtValue,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'machines', id), data);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMachine(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'machines', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `machines/${id}`);
  }
}

export async function seedInitialCatalogue(): Promise<number> {
  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const m of DEFAULT_MACHINE_CATALOGUE) {
      const ref = doc(db, 'machines', m.id);
      const { id: _id, ...rest } = m;
      batch.set(
        ref,
        stripUndefined({
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      count += 1;
    }
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'machines');
  }
}

/* ==================== ADMIN: INQUIRIES ==================== */

export async function fetchAdminInquiries(): Promise<Inquiry[]> {
  try {
    const q = query(
      collection(db, 'inquiries'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<Inquiry, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inquiries');
  }
}

export async function saveAdminInquiry(
  inquiry: Omit<Inquiry, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || generateDocId('inq');
  const path = `inquiries/${id}`;
  try {
    let createdAtValue: unknown = serverTimestamp();
    if (existingId) {
      const existingSnap = await getDoc(doc(db, 'inquiries', id));
      if (existingSnap.exists() && existingSnap.data()?.createdAt) {
        createdAtValue = existingSnap.data().createdAt;
      }
    }
    const clean = stripUndefined({
      refNo: inquiry.refNo.trim().toUpperCase().slice(0, 40),
      customerName: inquiry.customerName.trim().slice(0, 100),
      companyName: inquiry.companyName.trim().slice(0, 140),
      businessType: inquiry.businessType.trim().slice(0, 80),
      phone: inquiry.phone.trim().slice(0, 20),
      email: inquiry.email?.trim() ? inquiry.email.trim().slice(0, 120) : undefined,
      city: inquiry.city.trim().slice(0, 80),
      state: inquiry.state.trim().slice(0, 80),
      gstNumber: inquiry.gstNumber?.trim() ? inquiry.gstNumber.trim().toUpperCase().slice(0, 20) : undefined,
      machineId: inquiry.machineId?.trim() ? inquiry.machineId.trim().slice(0, 128) : undefined,
      machineName: inquiry.machineName.trim().slice(0, 140),
      estimatedQuantity: Math.min(1000, Math.max(1, Math.round(Number(inquiry.estimatedQuantity) || 1))),
      budgetRange: inquiry.budgetRange?.trim() ? inquiry.budgetRange.trim().slice(0, 80) : undefined,
      requirementDetails: (inquiry.requirementDetails || '').trim().slice(0, 2000),
      attachmentName: inquiry.attachmentName?.trim() ? inquiry.attachmentName.trim().slice(0, 160) : undefined,
      attachmentUrl: inquiry.attachmentUrl?.trim() ? inquiry.attachmentUrl.trim().slice(0, 500) : undefined,
      source: inquiry.source,
      status: inquiry.status,
      customerId: inquiry.customerId || undefined,
      quotationId: inquiry.quotationId || undefined,
      createdAt: createdAtValue,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'inquiries', id), clean);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteInquiry(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'inquiries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `inquiries/${id}`);
  }
}

/* ==================== ADMIN: CUSTOMERS ==================== */

export async function fetchCustomers(): Promise<Customer[]> {
  try {
    const q = query(
      collection(db, 'customers'),
      orderBy('updatedAt', 'desc'),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<Customer, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'customers');
  }
}

export async function saveCustomer(
  customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || generateDocId('cust');
  const path = `customers/${id}`;
  try {
    let createdAtValue: unknown = serverTimestamp();
    if (existingId) {
      const existingSnap = await getDoc(doc(db, 'customers', id));
      if (existingSnap.exists() && existingSnap.data()?.createdAt) {
        createdAtValue = existingSnap.data().createdAt;
      }
    }
    const clean = stripUndefined({
      companyName: customer.companyName.trim().slice(0, 140),
      contactPerson: customer.contactPerson.trim().slice(0, 100),
      businessType: customer.businessType.trim().slice(0, 80),
      phone: customer.phone.trim().slice(0, 20),
      whatsapp: customer.whatsapp?.trim() ? customer.whatsapp.trim().slice(0, 20) : undefined,
      email: customer.email?.trim() ? customer.email.trim().slice(0, 120) : undefined,
      gstNumber: customer.gstNumber?.trim() ? customer.gstNumber.trim().toUpperCase().slice(0, 20) : undefined,
      address: customer.address?.trim() ? customer.address.trim().slice(0, 300) : undefined,
      city: customer.city.trim().slice(0, 80),
      state: customer.state.trim().slice(0, 80),
      stateCode: customer.stateCode?.trim() ? customer.stateCode.trim().slice(0, 10) : undefined,
      notes: customer.notes?.trim() ? customer.notes.trim().slice(0, 1500) : undefined,
      sourceInquiryId: customer.sourceInquiryId || undefined,
      totalInquiries: customer.totalInquiries ?? 0,
      totalQuotations: customer.totalQuotations ?? 0,
      createdAt: createdAtValue,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'customers', id), clean);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomer(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customers/${id}`);
  }
}

/* ==================== ADMIN: QUOTATIONS ==================== */

export async function fetchQuotations(): Promise<Quotation[]> {
  try {
    const q = query(
      collection(db, 'quotations'),
      orderBy('createdAt', 'desc'),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<Quotation, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotations');
  }
}

export async function saveQuotation(
  quote: Omit<Quotation, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required to save quotations.');
  const id = existingId || generateDocId('qt');
  const path = `quotations/${id}`;
  try {
    let createdAtValue: unknown = serverTimestamp();
    let createdByValue = uid;
    if (existingId) {
      const existingSnap = await getDoc(doc(db, 'quotations', id));
      if (existingSnap.exists()) {
        createdAtValue = existingSnap.data()?.createdAt || serverTimestamp();
        createdByValue = existingSnap.data()?.createdBy || uid;
      }
    }
    const clean = stripUndefined({
      quoteNumber: quote.quoteNumber.trim().slice(0, 50),
      quoteDate: quote.quoteDate,
      validUntil: quote.validUntil,
      customerId: quote.customerId || undefined,
      customerName: quote.customerName.trim().slice(0, 100),
      companyName: quote.companyName.trim().slice(0, 140),
      businessType: quote.businessType?.trim() ? quote.businessType.trim().slice(0, 80) : undefined,
      customerPhone: quote.customerPhone.trim().slice(0, 20),
      customerEmail: quote.customerEmail?.trim() ? quote.customerEmail.trim().slice(0, 120) : undefined,
      customerAddress: quote.customerAddress?.trim() ? quote.customerAddress.trim().slice(0, 300) : undefined,
      customerCity: quote.customerCity?.trim() ? quote.customerCity.trim().slice(0, 80) : undefined,
      customerState: quote.customerState?.trim() ? quote.customerState.trim().slice(0, 80) : undefined,
      customerGst: quote.customerGst?.trim() ? quote.customerGst.trim().toUpperCase().slice(0, 20) : undefined,
      inquiryId: quote.inquiryId || undefined,
      placeOfSupply: quote.placeOfSupply.trim().slice(0, 80),
      supplyType: quote.supplyType,
      items: quote.items.slice(0, 20),
      subtotal: Number(quote.subtotal) || 0,
      discountAmount: Number(quote.discountAmount) || 0,
      freightCharges: Number(quote.freightCharges) || 0,
      installationCharges: Number(quote.installationCharges) || 0,
      taxableAmount: Number(quote.taxableAmount) || 0,
      cgstAmount: Number(quote.cgstAmount) || 0,
      sgstAmount: Number(quote.sgstAmount) || 0,
      igstAmount: Number(quote.igstAmount) || 0,
      totalTax: Number(quote.totalTax) || 0,
      roundOff: Number(quote.roundOff) || 0,
      grandTotal: Number(quote.grandTotal) || 0,
      paymentTerms: quote.paymentTerms?.trim() ? quote.paymentTerms.trim().slice(0, 1000) : undefined,
      deliveryTerms: quote.deliveryTerms?.trim() ? quote.deliveryTerms.trim().slice(0, 600) : undefined,
      warrantyTerms: quote.warrantyTerms?.trim() ? quote.warrantyTerms.trim().slice(0, 600) : undefined,
      notes: quote.notes?.trim() ? quote.notes.trim().slice(0, 1200) : undefined,
      status: quote.status,
      createdBy: createdByValue,
      createdAt: createdAtValue,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'quotations', id), clean);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteQuotation(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'quotations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quotations/${id}`);
  }
}

/* ==================== ADMIN: FOLLOW-UPS ==================== */

export async function fetchFollowups(): Promise<Followup[]> {
  try {
    const q = query(
      collection(db, 'followups'),
      orderBy('scheduledDate', 'asc'),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<Followup, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'followups');
  }
}

export async function saveFollowup(
  followup: Omit<Followup, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || generateDocId('fu');
  const path = `followups/${id}`;
  try {
    let createdAtValue: unknown = serverTimestamp();
    if (existingId) {
      const existingSnap = await getDoc(doc(db, 'followups', id));
      if (existingSnap.exists() && existingSnap.data()?.createdAt) {
        createdAtValue = existingSnap.data().createdAt;
      }
    }
    const clean = stripUndefined({
      customerId: followup.customerId || undefined,
      customerName: followup.customerName.trim().slice(0, 100),
      companyName: followup.companyName.trim().slice(0, 140),
      phone: followup.phone.trim().slice(0, 20),
      inquiryId: followup.inquiryId || undefined,
      quotationId: followup.quotationId || undefined,
      quoteNumber: followup.quoteNumber?.trim() ? followup.quoteNumber.trim().slice(0, 50) : undefined,
      type: followup.type,
      scheduledDate: followup.scheduledDate,
      scheduledTime: followup.scheduledTime?.trim() ? followup.scheduledTime.trim().slice(0, 10) : undefined,
      notes: followup.notes?.trim() ? followup.notes.trim().slice(0, 1000) : undefined,
      outcome: followup.outcome?.trim() ? followup.outcome.trim().slice(0, 1000) : undefined,
      priority: followup.priority,
      status: followup.status,
      createdAt: createdAtValue,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'followups', id), clean);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFollowup(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'followups', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `followups/${id}`);
  }
}

/* ==================== ADMIN: SETTINGS ==================== */

export async function savePublicSettings(settings: PublicCompanySettings): Promise<void> {
  try {
    const clean = stripUndefined({
      companyName: settings.companyName.trim().slice(0, 140),
      tagline: settings.tagline?.trim() ? settings.tagline.trim().slice(0, 200) : undefined,
      ownerName: settings.ownerName?.trim() ? settings.ownerName.trim().slice(0, 100) : undefined,
      email: settings.email.trim().slice(0, 120),
      phonePrimary: settings.phonePrimary.trim().slice(0, 25),
      phoneSecondary: settings.phoneSecondary?.trim() ? settings.phoneSecondary.trim().slice(0, 25) : undefined,
      whatsappNumber: settings.whatsappNumber?.trim() ? settings.whatsappNumber.trim().slice(0, 20) : undefined,
      website: settings.website?.trim() ? settings.website.trim().slice(0, 120) : undefined,
      gstNumber: settings.gstNumber.trim().toUpperCase().slice(0, 20),
      addressLine1: settings.addressLine1?.trim() ? settings.addressLine1.trim().slice(0, 200) : undefined,
      addressLine2: settings.addressLine2?.trim() ? settings.addressLine2.trim().slice(0, 200) : undefined,
      city: settings.city.trim().slice(0, 60),
      state: settings.state.trim().slice(0, 60),
      stateCode: settings.stateCode.trim().slice(0, 10),
      pincode: settings.pincode?.trim() ? settings.pincode.trim().slice(0, 12) : undefined,
      defaultGstRate: Math.min(28, Math.max(0, Number(settings.defaultGstRate) || 18)),
      defaultWarrantyMonths: Math.min(120, Math.max(0, Number(settings.defaultWarrantyMonths) || 12)),
      defaultValidityDays: Math.min(365, Math.max(1, Number(settings.defaultValidityDays) || 15)),
      quotePrefix: settings.quotePrefix.trim().slice(0, 20),
      paymentTerms: settings.paymentTerms?.trim() ? settings.paymentTerms.trim().slice(0, 1000) : undefined,
      deliveryTerms: settings.deliveryTerms?.trim() ? settings.deliveryTerms.trim().slice(0, 600) : undefined,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'settings', 'public'), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/public');
  }
}

export async function fetchBillingSettings(): Promise<BillingSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'billing'));
    if (snap.exists()) {
      return { ...DEFAULT_BILLING_SETTINGS, ...(snap.data() as BillingSettings) };
    }
    return DEFAULT_BILLING_SETTINGS;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/billing');
  }
}

export async function saveBillingSettings(billing: BillingSettings): Promise<void> {
  try {
    const clean = stripUndefined({
      bankName: billing.bankName.trim().slice(0, 120),
      accountHolder: billing.accountHolder.trim().slice(0, 140),
      accountNumber: billing.accountNumber?.trim() ? billing.accountNumber.trim().slice(0, 40) : undefined,
      ifscCode: billing.ifscCode?.trim() ? billing.ifscCode.trim().toUpperCase().slice(0, 20) : undefined,
      branchName: billing.branchName?.trim() ? billing.branchName.trim().slice(0, 120) : undefined,
      upiId: billing.upiId?.trim() ? billing.upiId.trim().slice(0, 100) : undefined,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'settings', 'billing'), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/billing');
  }
}
