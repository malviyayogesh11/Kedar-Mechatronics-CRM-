import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  BillingSettings,
  Customer,
  Followup,
  Inquiry,
  Machine,
  PublicCompanySettings,
  Quotation,
} from '../types/models';
import {
  amountToWordsINR,
  formatDisplayDate,
  formatTimestamp,
  sanitizeCsvText,
} from './format';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pdfINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

/* ==================== PDF QUOTATION (jsPDF) ==================== */

export function generateQuotationPdf(
  quote: Quotation,
  company: PublicCompanySettings,
  billing: BillingSettings
): void {
  const docPdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = docPdf.internal.pageSize.getWidth();
  const pageHeight = docPdf.internal.pageSize.getHeight();
  const margin = 14;

  // Header band
  docPdf.setFillColor(15, 23, 42);
  docPdf.rect(0, 0, pageWidth, 34, 'F');

  docPdf.setTextColor(255, 255, 255);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(17);
  docPdf.text(company.companyName.toUpperCase(), margin, 14);

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(203, 213, 225);
  docPdf.text(
    company.tagline || 'Wood & Stone CNC Router Machines Manufacturer & Exporter',
    margin,
    20
  );
  docPdf.text(
    `${company.addressLine1 || ''}, ${company.city} - ${company.pincode || ''}, ${company.state}`,
    margin,
    25
  );
  docPdf.text(
    `GSTIN: ${company.gstNumber}  |  Ph: ${company.phonePrimary}  |  Email: ${company.email}`,
    margin,
    30
  );

  // Right badge: QUOTATION
  docPdf.setFillColor(2, 132, 199);
  docPdf.rect(pageWidth - margin - 48, 10, 48, 14, 'F');
  docPdf.setTextColor(255, 255, 255);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(11);
  docPdf.text('GST QUOTATION', pageWidth - margin - 24, 19, { align: 'center' });

  // Quote Meta & Customer Block
  const topY = 42;
  const colW = (pageWidth - margin * 2 - 6) / 2;

  docPdf.setDrawColor(226, 232, 240);
  docPdf.setFillColor(248, 250, 252);
  docPdf.rect(margin, topY, colW, 34, 'FD');
  docPdf.rect(margin + colW + 6, topY, colW, 34, 'FD');

  docPdf.setTextColor(100, 116, 139);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(7.5);
  docPdf.text('QUOTATION TO', margin + 4, topY + 6);

  docPdf.setTextColor(15, 23, 42);
  docPdf.setFontSize(10);
  docPdf.text(quote.companyName, margin + 4, topY + 12);

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8.5);
  docPdf.text(`Attn: ${quote.customerName}`, margin + 4, topY + 17.5);
  if (quote.customerAddress || quote.customerCity) {
    const addr = [quote.customerAddress, quote.customerCity, quote.customerState]
      .filter(Boolean)
      .join(', ');
    const lines = docPdf.splitTextToSize(addr, colW - 8);
    docPdf.text(lines.slice(0, 2), margin + 4, topY + 22.5);
  }
  docPdf.text(
    `Ph: ${quote.customerPhone}${quote.customerGst ? `  |  GSTIN: ${quote.customerGst}` : ''}`,
    margin + 4,
    topY + 31
  );

  // Right Meta Box
  const mx = margin + colW + 10;
  docPdf.setTextColor(100, 116, 139);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(7.5);
  docPdf.text('DOCUMENT DETAILS', mx, topY + 6);

  docPdf.setTextColor(15, 23, 42);
  docPdf.setFontSize(8.5);
  const metaRows = [
    ['Quotation No.', quote.quoteNumber],
    ['Date', formatDisplayDate(quote.quoteDate)],
    ['Valid Until', formatDisplayDate(quote.validUntil)],
    ['Place of Supply', quote.placeOfSupply],
    ['Supply Type', quote.supplyType === 'intra' ? 'Intra-State (CGST+SGST)' : 'Inter-State (IGST)'],
  ];
  metaRows.forEach(([label, value], idx) => {
    const y = topY + 12 + idx * 4.8;
    docPdf.setFont('helvetica', 'normal');
    docPdf.setTextColor(100, 116, 139);
    docPdf.text(label, mx, y);
    docPdf.setFont('helvetica', 'bold');
    docPdf.setTextColor(15, 23, 42);
    docPdf.text(value, margin + colW * 2 + 2, y, { align: 'right' });
  });

  // Itemized Table
  const tableRows = quote.items.map((item, idx) => [
    String(idx + 1),
    `${item.name}${item.modelCode ? ` (${item.modelCode})` : ''}\n${item.description || ''}`.trim(),
    item.hsnCode || '-',
    String(item.quantity),
    pdfINR(item.unitPrice),
    `${item.discountPercent || 0}%`,
    `${item.gstRate}%`,
    pdfINR(item.taxableValue),
  ]);

  autoTable(docPdf, {
    startY: topY + 41,
    margin: { left: margin, right: margin },
    head: [['#', 'Machine / Description', 'HSN', 'Qty', 'Unit Rate', 'Disc.', 'GST', 'Taxable Amt']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      halign: 'left',
    },
    styles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 66 },
      2: { cellWidth: 18, halign: 'center' },
      3: { cellWidth: 10, halign: 'center' },
      4: { cellWidth: 24, halign: 'right' },
      5: { cellWidth: 12, halign: 'right' },
      6: { cellWidth: 12, halign: 'right' },
      7: { cellWidth: 32, halign: 'right' },
    },
  });

  const finalY = (docPdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 130;
  let y = finalY + 6;
  if (y > pageHeight - 85) {
    docPdf.addPage();
    y = 20;
  }

  // Left: Amount in words + Bank details; Right: Tax summary table
  const leftW = 98;
  const rightX = margin + leftW + 8;
  const rightW = pageWidth - margin - rightX;

  // Amount in words
  docPdf.setFillColor(248, 250, 252);
  docPdf.setDrawColor(226, 232, 240);
  docPdf.rect(margin, y, leftW, 18, 'FD');
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(7.5);
  docPdf.setTextColor(100, 116, 139);
  docPdf.text('AMOUNT IN WORDS', margin + 3, y + 5.5);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(15, 23, 42);
  const wordsLines = docPdf.splitTextToSize(amountToWordsINR(quote.grandTotal), leftW - 6);
  docPdf.text(wordsLines, margin + 3, y + 11);

  // Bank Details
  docPdf.rect(margin, y + 22, leftW, 28, 'FD');
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(7.5);
  docPdf.setTextColor(100, 116, 139);
  docPdf.text('BANK & PAYMENT DETAILS', margin + 3, y + 27.5);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(8);
  docPdf.setTextColor(30, 41, 59);
  docPdf.text(`Beneficiary: ${billing.accountHolder || company.companyName}`, margin + 3, y + 33);
  docPdf.text(`Bank: ${billing.bankName || '—'}  (${billing.branchName || ''})`, margin + 3, y + 37.5);
  docPdf.text(
    `A/C No.: ${billing.accountNumber || 'Available on invoice'}`,
    margin + 3,
    y + 42
  );
  docPdf.text(
    `IFSC: ${billing.ifscCode || '—'}${billing.upiId ? `  |  UPI: ${billing.upiId}` : ''}`,
    margin + 3,
    y + 46.5
  );

  // Right: Totals breakdown
  const summaryRows: [string, string][] = [
    ['Subtotal', pdfINR(quote.subtotal)],
    ['Discount', `- ${pdfINR(quote.discountAmount)}`],
  ];
  if (quote.freightCharges > 0) summaryRows.push(['Freight / Packaging', pdfINR(quote.freightCharges)]);
  if (quote.installationCharges > 0) summaryRows.push(['Installation & Training', pdfINR(quote.installationCharges)]);
  summaryRows.push(['Taxable Value', pdfINR(quote.taxableAmount)]);
  if (quote.supplyType === 'intra') {
    summaryRows.push(['CGST', pdfINR(quote.cgstAmount)]);
    summaryRows.push(['SGST', pdfINR(quote.sgstAmount)]);
  } else {
    summaryRows.push(['IGST', pdfINR(quote.igstAmount)]);
  }
  if (quote.roundOff !== 0) summaryRows.push(['Round Off', `${quote.roundOff >= 0 ? '+' : ''}${quote.roundOff.toFixed(2)}`]);

  autoTable(docPdf, {
    startY: y,
    margin: { left: rightX, right: margin },
    body: summaryRows,
    foot: [['GRAND TOTAL', pdfINR(quote.grandTotal)]],
    theme: 'plain',
    styles: {
      fontSize: 8.2,
      cellPadding: 2,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { cellWidth: rightW * 0.52, halign: 'left' },
      1: { cellWidth: rightW * 0.48, halign: 'right', fontStyle: 'bold' },
    },
    footStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 9.5,
      fontStyle: 'bold',
      cellPadding: 3,
    },
  });

  // Terms & Conditions + Signatory
  let termsY = y + 58;
  if (termsY > pageHeight - 46) {
    docPdf.addPage();
    termsY = 20;
  }

  docPdf.setDrawColor(226, 232, 240);
  docPdf.line(margin, termsY - 2, pageWidth - margin, termsY - 2);

  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(8.5);
  docPdf.setTextColor(15, 23, 42);
  docPdf.text('Terms & Conditions', margin, termsY + 4);

  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(7.6);
  docPdf.setTextColor(71, 85, 105);
  const termsText = [
    quote.paymentTerms ? `Payment: ${quote.paymentTerms}` : null,
    quote.deliveryTerms ? `Delivery: ${quote.deliveryTerms}` : null,
    quote.warrantyTerms ? `Warranty: ${quote.warrantyTerms}` : null,
    quote.notes ? `Notes: ${quote.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');
  const wrappedTerms = docPdf.splitTextToSize(termsText || company.paymentTerms || '', 120);
  docPdf.text(wrappedTerms, margin, termsY + 9);

  // Authorized Signatory
  docPdf.setTextColor(15, 23, 42);
  docPdf.setFont('helvetica', 'bold');
  docPdf.setFontSize(8.5);
  docPdf.text(`For ${company.companyName}`, pageWidth - margin, termsY + 6, { align: 'right' });
  docPdf.setDrawColor(148, 163, 184);
  docPdf.line(pageWidth - margin - 46, termsY + 23, pageWidth - margin, termsY + 23);
  docPdf.setFont('helvetica', 'normal');
  docPdf.setFontSize(7.5);
  docPdf.setTextColor(100, 116, 139);
  docPdf.text(
    `Authorized Signatory${company.ownerName ? ` (${company.ownerName})` : ''}`,
    pageWidth - margin,
    termsY + 27.5,
    { align: 'right' }
  );

  // Footer
  docPdf.setFontSize(7.2);
  docPdf.setTextColor(148, 163, 184);
  docPdf.text(
    `Computer-generated GST quotation from ${company.companyName} | ${company.website || 'https://www.kedarcnc.in/'} | Subject to Ahmedabad Jurisdiction`,
    pageWidth / 2,
    pageHeight - 8,
    { align: 'center' }
  );

  const safeFile = quote.quoteNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  docPdf.save(`Kedar_Quotation_${safeFile}.pdf`);
}

/* ==================== EXCEL EXPORTS (ExcelJS) ==================== */

function styleHeaderRow(row: ExcelJS.Row): void {
  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F172A' },
    };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF0284C7' } },
    };
  });
  row.height = 24;
}

function autoFitColumns(sheet: ExcelJS.Worksheet): void {
  sheet.columns.forEach((col) => {
    let maxLen = 12;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const len = String(cell.value ?? '').length;
      if (len > maxLen) maxLen = Math.min(len, 42);
    });
    col.width = maxLen + 3;
  });
}

export async function exportQuotationsExcel(quotations: Quotation[]): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kedar Mechatronics CRM';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Quotations');
  sheet.addRow([
    'Quote No.',
    'Date',
    'Valid Until',
    'Company',
    'Contact Person',
    'Phone',
    'State / Supply',
    'Supply Type',
    'GSTIN',
    'Subtotal (INR)',
    'Discount (INR)',
    'Freight (INR)',
    'Installation (INR)',
    'Taxable (INR)',
    'CGST (INR)',
    'SGST (INR)',
    'IGST (INR)',
    'Grand Total (INR)',
    'Status',
  ]);
  styleHeaderRow(sheet.getRow(1));

  quotations.forEach((q) => {
    sheet.addRow([
      q.quoteNumber,
      q.quoteDate,
      q.validUntil,
      q.companyName,
      q.customerName,
      q.customerPhone,
      q.placeOfSupply,
      q.supplyType === 'intra' ? 'Intra-State' : 'Inter-State',
      q.customerGst || '',
      q.subtotal,
      q.discountAmount,
      q.freightCharges,
      q.installationCharges,
      q.taxableAmount,
      q.cgstAmount,
      q.sgstAmount,
      q.igstAmount,
      q.grandTotal,
      q.status.toUpperCase(),
    ]);
  });

  [10, 11, 12, 13, 14, 15, 16, 17, 18].forEach((colIdx) => {
    sheet.getColumn(colIdx).numFmt = '#,##0.00';
  });
  autoFitColumns(sheet);

  const itemsSheet = wb.addWorksheet('Quotation Line Items');
  itemsSheet.addRow([
    'Quote No.',
    'Company',
    'Machine / Item',
    'Model Code',
    'HSN Code',
    'Qty',
    'Unit Price (INR)',
    'Discount %',
    'GST %',
    'Taxable Value (INR)',
    'Tax Amount (INR)',
    'Line Total (INR)',
  ]);
  styleHeaderRow(itemsSheet.getRow(1));

  quotations.forEach((q) => {
    q.items.forEach((it) => {
      itemsSheet.addRow([
        q.quoteNumber,
        q.companyName,
        it.name,
        it.modelCode,
        it.hsnCode,
        it.quantity,
        it.unitPrice,
        it.discountPercent,
        it.gstRate,
        it.taxableValue,
        it.taxAmount,
        it.lineTotal,
      ]);
    });
  });
  [7, 10, 11, 12].forEach((colIdx) => {
    itemsSheet.getColumn(colIdx).numFmt = '#,##0.00';
  });
  autoFitColumns(itemsSheet);

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `Kedar_Mechatronics_Quotations_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

export async function exportInquiriesExcel(inquiries: Inquiry[]): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kedar Mechatronics CRM';
  const sheet = wb.addWorksheet('Inquiries');
  sheet.addRow([
    'Ref No.',
    'Date',
    'Company / Store',
    'Contact Person',
    'Business Type',
    'Phone',
    'Email',
    'City',
    'State',
    'GSTIN',
    'Machine Requested',
    'Qty',
    'Budget',
    'Status',
    'Attachment Link',
    'Requirement Details',
  ]);
  styleHeaderRow(sheet.getRow(1));

  inquiries.forEach((inq) => {
    sheet.addRow([
      inq.refNo,
      formatTimestamp(inq.createdAt),
      inq.companyName,
      inq.customerName,
      inq.businessType,
      inq.phone,
      inq.email || '',
      inq.city,
      inq.state,
      inq.gstNumber || '',
      inq.machineName,
      inq.estimatedQuantity,
      inq.budgetRange || '',
      inq.status.toUpperCase(),
      inq.attachmentUrl || '',
      inq.requirementDetails || '',
    ]);
  });
  autoFitColumns(sheet);

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `Kedar_Mechatronics_Inquiries_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

export async function exportCustomersExcel(customers: Customer[]): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Kedar Mechatronics CRM';
  const sheet = wb.addWorksheet('Customers');
  sheet.addRow([
    'Company Name',
    'Contact Person',
    'Business Type',
    'Phone',
    'WhatsApp',
    'Email',
    'GSTIN',
    'City',
    'State',
    'Address',
    'Notes',
  ]);
  styleHeaderRow(sheet.getRow(1));

  customers.forEach((c) => {
    sheet.addRow([
      c.companyName,
      c.contactPerson,
      c.businessType,
      c.phone,
      c.whatsapp || '',
      c.email || '',
      c.gstNumber || '',
      c.city,
      c.state,
      c.address || '',
      c.notes || '',
    ]);
  });
  autoFitColumns(sheet);

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `Kedar_Mechatronics_Customers_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

export async function exportFullBusinessReportExcel(params: {
  company: PublicCompanySettings;
  inquiries: Inquiry[];
  customers: Customer[];
  quotations: Quotation[];
  machines: Machine[];
  followups: Followup[];
}): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = params.company.companyName;
  wb.created = new Date();

  const summary = wb.addWorksheet('Executive Summary');
  summary.addRow([`${params.company.companyName} — Business Report`]);
  summary.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF0F172A' } };
  summary.addRow([`GSTIN: ${params.company.gstNumber}`, `Generated: ${new Date().toLocaleDateString('en-IN')}`]);
  summary.addRow([]);
  summary.addRow(['Metric', 'Value']);
  styleHeaderRow(summary.getRow(4));

  const totalQuoteVal = params.quotations.reduce((s, q) => s + (q.grandTotal || 0), 0);
  const approvedVal = params.quotations
    .filter((q) => q.status === 'approved' || q.status === 'converted')
    .reduce((s, q) => s + (q.grandTotal || 0), 0);

  summary.addRow(['Total Inquiries', params.inquiries.length]);
  summary.addRow(['Open Inquiries (New/Contacted)', params.inquiries.filter((i) => i.status === 'new' || i.status === 'contacted').length]);
  summary.addRow(['Total Customers', params.customers.length]);
  summary.addRow(['Total Quotations', params.quotations.length]);
  summary.addRow(['Total Quoted Pipeline (INR)', totalQuoteVal]);
  summary.addRow(['Approved / Converted Revenue (INR)', approvedVal]);
  summary.addRow(['Pending Follow-ups', params.followups.filter((f) => f.status === 'pending').length]);
  summary.addRow(['Catalogue Machines', params.machines.length]);
  summary.getCell('B9').numFmt = '#,##0.00';
  summary.getCell('B10').numFmt = '#,##0.00';
  autoFitColumns(summary);

  const inqSheet = wb.addWorksheet('Inquiries');
  inqSheet.addRow(['Ref No.', 'Date', 'Company', 'Contact', 'Business Type', 'Phone', 'City', 'State', 'Machine', 'Qty', 'Status', 'Attachment URL']);
  styleHeaderRow(inqSheet.getRow(1));
  params.inquiries.forEach((i) => {
    inqSheet.addRow([i.refNo, formatTimestamp(i.createdAt), i.companyName, i.customerName, i.businessType, i.phone, i.city, i.state, i.machineName, i.estimatedQuantity, i.status, i.attachmentUrl || '']);
  });
  autoFitColumns(inqSheet);

  const qSheet = wb.addWorksheet('Quotations');
  qSheet.addRow(['Quote No.', 'Date', 'Company', 'Contact', 'Phone', 'Supply Type', 'Taxable (INR)', 'CGST', 'SGST', 'IGST', 'Grand Total (INR)', 'Status']);
  styleHeaderRow(qSheet.getRow(1));
  params.quotations.forEach((q) => {
    qSheet.addRow([q.quoteNumber, q.quoteDate, q.companyName, q.customerName, q.customerPhone, q.supplyType, q.taxableAmount, q.cgstAmount, q.sgstAmount, q.igstAmount, q.grandTotal, q.status]);
  });
  [7, 8, 9, 10, 11].forEach((c) => {
    qSheet.getColumn(c).numFmt = '#,##0.00';
  });
  autoFitColumns(qSheet);

  const cSheet = wb.addWorksheet('Customers');
  cSheet.addRow(['Company', 'Contact', 'Business Type', 'Phone', 'Email', 'GSTIN', 'City', 'State']);
  styleHeaderRow(cSheet.getRow(1));
  params.customers.forEach((c) => {
    cSheet.addRow([c.companyName, c.contactPerson, c.businessType, c.phone, c.email || '', c.gstNumber || '', c.city, c.state]);
  });
  autoFitColumns(cSheet);

  const mSheet = wb.addWorksheet('Catalogue');
  mSheet.addRow(['Model Code', 'Name', 'Category', 'Working Area', 'HSN', 'Base Price (INR)', 'GST %', 'Active']);
  styleHeaderRow(mSheet.getRow(1));
  params.machines.forEach((m) => {
    mSheet.addRow([m.modelCode, m.name, m.category, m.workingArea, m.hsnCode, m.basePrice, m.gstRate, m.isActive ? 'Yes' : 'No']);
  });
  mSheet.getColumn(6).numFmt = '#,##0.00';
  autoFitColumns(mSheet);

  const fSheet = wb.addWorksheet('Follow-ups');
  fSheet.addRow(['Date', 'Time', 'Company', 'Contact', 'Phone', 'Type', 'Priority', 'Status', 'Notes', 'Outcome']);
  styleHeaderRow(fSheet.getRow(1));
  params.followups.forEach((f) => {
    fSheet.addRow([f.scheduledDate, f.scheduledTime || '', f.companyName, f.customerName, f.phone, f.type, f.priority, f.status, f.notes || '', f.outcome || '']);
  });
  autoFitColumns(fSheet);

  const buffer = await wb.xlsx.writeBuffer();
  triggerDownload(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `Kedar_Mechatronics_Full_Report_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

/* ==================== CSV EXPORTER ==================== */

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const lines = [
    headers.map(sanitizeCsvText).join(','),
    ...rows.map((r) => r.map(sanitizeCsvText).join(',')),
  ];
  const csv = '\uFEFF' + lines.join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
}
