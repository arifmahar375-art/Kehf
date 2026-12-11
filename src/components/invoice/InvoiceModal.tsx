import React, { useMemo, useState } from 'react';
import { Download, MessageCircle, PenTool, Printer, X } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BusinessSettings, InvoiceFormat, Sale } from '../../types/erp.ts';
import { formatDateTimeKarachi, formatPKR } from '../../utils/formatters.ts';
import { BarcodeSvg } from '../common/BarcodeSvg.tsx';
import { SimpleQrSvg } from '../common/SimpleQrSvg.tsx';
import { SignatureModal } from '../common/SignatureModal.tsx';
import { useErp } from '../../context/ErpContext.tsx';
import { getHardwareConfig } from '../../lib/hardwareConfig.ts';

interface InvoiceModalProps {
  sale: Sale;
  settings: BusinessSettings;
  onClose: () => void;
}

function numberToWords(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num === 0) return 'Zero';
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const chunkToWords = (val: number): string => {
    if (val === 0) return '';
    if (val < 20) return ones[val];
    if (val < 100) return `${tens[Math.floor(val / 10)]}${val % 10 ? ` ${ones[val % 10]}` : ''}`;
    return `${ones[Math.floor(val / 100)]} Hundred${val % 100 ? ` ${chunkToWords(val % 100)}` : ''}`;
  };

  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const rest = num % 1000;

  if (crore > 0) parts.push(`${chunkToWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${chunkToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${chunkToWords(thousand)} Thousand`);
  if (rest > 0) parts.push(chunkToWords(rest));
  return parts.join(' ');
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ sale, settings, onClose }) => {
  const { lang, mediaMap, customers, storeExtras } = useErp();
  const [format, setFormat] = useState<InvoiceFormat>(settings.defaultInvoiceFormat || 'a4');
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const hwConfig = useMemo(() => getHardwareConfig(), []);

  const attachedImage = mediaMap[`sale_${sale.id}`];
  const signatureSrc = mediaMap['business_signature'] || settings.signatureDataUrl || '';
  const qrPayload = useMemo(
    () =>
      storeExtras.raastId
        ? `RAAST:${storeExtras.raastId}|INV:${sale.invoiceNumber}|AMT:${Math.round(sale.grandTotal)}`
        : '',
    [storeExtras.raastId, sale.invoiceNumber, sale.grandTotal]
  );

  const customerProfile = useMemo(
    () => customers.find((c) => c.id === sale.customerId),
    [customers, sale.customerId]
  );

  const amountWords = useMemo(
    () => `${numberToWords(sale.grandTotal)} Rupees Only`,
    [sale.grandTotal]
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const isThermal = format === '58mm' || format === '80mm';
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format:
        format === '58mm'
          ? [58, 210]
          : format === '80mm'
          ? [80, 230]
          : format === 'a5'
          ? 'a5'
          : 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    let y = isThermal ? 8 : 14;

    if (!isThermal) {
      // VIP Emerald Header Banner
      doc.setFillColor(12, 59, 46);
      doc.rect(0, 0, pageWidth, 32, 'F');
      doc.setFillColor(198, 162, 75);
      doc.rect(0, 32, pageWidth, 1.4, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(17);
      doc.setFont('helvetica', 'bold');
      doc.text(settings.businessName, 14, 13);

      doc.setTextColor(229, 193, 88);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Proprietor: ${settings.ownerName}  |  ${settings.location}`, 14, 19);
      doc.setTextColor(226, 232, 240);
      doc.text(`${settings.email}${settings.phone ? `  |  ${settings.phone}` : ''}`, 14, 24.5);

      doc.setTextColor(229, 193, 88);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(sale.status === 'cancelled' ? 'CANCELLED INVOICE' : 'TAX / SALES INVOICE', pageWidth - 14, 12.5, { align: 'right' });
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.text(sale.invoiceNumber, pageWidth - 14, 18.5, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(formatDateTimeKarachi(sale.occurredAt, settings.timezone), pageWidth - 14, 24.5, { align: 'right' });

      doc.setTextColor(15, 23, 42);
      y = 42;
      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'bold');
      doc.text(`Billed To: ${sale.customerName}`, 14, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      if (customerProfile?.phone) {
        doc.text(`Phone: ${customerProfile.phone}`, 14, y + 4.5);
      }
      doc.text(
        `Cashier: ${sale.cashierName}  |  ${sale.paymentMethod.replace('_', ' ').toUpperCase()} (${sale.paymentStatus.toUpperCase()})`,
        pageWidth - 14,
        y,
        { align: 'right' }
      );
      y += customerProfile?.phone ? 11 : 7;
    } else {
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(settings.businessName, pageWidth / 2, y, { align: 'center' });
      y += 4.5;
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text(`Prop: ${settings.ownerName} | ${settings.location}`, pageWidth / 2, y, { align: 'center' });
      y += 3.5;
      doc.text(`${settings.email} ${settings.phone ? `| ${settings.phone}` : ''}`, pageWidth / 2, y, { align: 'center' });
      y += 5;
      doc.setFontSize(7.5);
      doc.text(`Invoice: ${sale.invoiceNumber}`, 4, y);
      y += 4;
      doc.text(`Date: ${formatDateTimeKarachi(sale.occurredAt, settings.timezone)}`, 4, y);
      y += 4;
      doc.text(`Customer: ${sale.customerName}`, 4, y);
      y += 4;
      doc.text(`Cashier: ${sale.cashierName} | ${sale.paymentMethod.toUpperCase()}`, 4, y);
      y += 4;
    }

    autoTable(doc, {
      startY: y,
      margin: isThermal ? { left: 3, right: 3 } : { left: 14, right: 14 },
      styles: { fontSize: isThermal ? 6.5 : 8.5, cellPadding: isThermal ? 1 : 2.6 },
      headStyles: { fillColor: [12, 59, 46], textColor: [255, 255, 255] },
      alternateRowStyles: isThermal ? undefined : { fillColor: [248, 250, 252] },
      head: isThermal ? [['Item', 'Qty', 'Rate', 'Total']] : [['#', 'Item Description', 'Qty', 'Rate', 'Total']],
      body: sale.items.map((item, i) =>
        isThermal
          ? [item.productName, `${item.quantity}`, `${item.unitPrice.toLocaleString()}`, `${item.lineTotal.toLocaleString()}`]
          : [
              `${i + 1}`,
              `${item.productName}\nSKU: ${item.sku}`,
              `${item.quantity} ${item.unit}`,
              `${item.unitPrice.toLocaleString()}`,
              `${item.lineTotal.toLocaleString()}`,
            ]
      ),
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;
    let ty = finalY + (isThermal ? 5 : 9);
    const xLabel = isThermal ? 4 : pageWidth - 72;
    const xVal = pageWidth - (isThermal ? 4 : 14);

    if (!isThermal) {
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.text('Amount in Words:', 14, ty);
      doc.setFont('helvetica', 'normal');
      doc.text(amountWords, 14, ty + 4.5, { maxWidth: pageWidth - 95 });
    }

    doc.setFontSize(isThermal ? 7.5 : 9.5);
    doc.text('Subtotal:', xLabel, ty);
    doc.text(formatPKR(sale.subtotal, settings.currency), xVal, ty, { align: 'right' });
    ty += 4.5;

    if (sale.discountTotal > 0) {
      doc.text('Discount:', xLabel, ty);
      doc.text(`-${formatPKR(sale.discountTotal, settings.currency)}`, xVal, ty, { align: 'right' });
      ty += 4.5;
    }

    if (sale.taxTotal > 0) {
      doc.text('Tax:', xLabel, ty);
      doc.text(formatPKR(sale.taxTotal, settings.currency), xVal, ty, { align: 'right' });
      ty += 4.5;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isThermal ? 9 : 11);
    doc.text('Grand Total:', xLabel, ty);
    doc.text(formatPKR(sale.grandTotal, settings.currency), xVal, ty, { align: 'right' });
    ty += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isThermal ? 7.5 : 9.5);
    doc.text('Amount Paid:', xLabel, ty);
    doc.text(formatPKR(sale.amountPaid, settings.currency), xVal, ty, { align: 'right' });
    ty += 4.5;

    doc.text('Balance Due:', xLabel, ty);
    doc.text(formatPKR(sale.remainingBalance, settings.currency), xVal, ty, { align: 'right' });
    ty += 10;

    if (!isThermal) {
      if (signatureSrc) {
        try {
          doc.addImage(signatureSrc, 'PNG', 14, ty - 2, 42, 14);
        } catch {
          // Ignore malformed data URI in PDF export
        }
      }
      doc.setDrawColor(148, 163, 184);
      doc.line(14, ty + 14, 68, ty + 14);
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Authorized Signature — ${settings.ownerName}`, 14, ty + 18.5);
      ty += 25;
    }

    doc.setFontSize(isThermal ? 6.5 : 8);
    doc.setTextColor(71, 85, 105);
    doc.text(settings.invoiceFooter || 'Thank you for your business!', pageWidth / 2, ty, {
      align: 'center',
      maxWidth: pageWidth - 14,
    });

    doc.save(`${sale.invoiceNumber}_${format}.pdf`);
  };

  const handleWhatsAppShare = () => {
    const lines = [
      `*${settings.businessName}* (${settings.location})`,
      `Invoice: *${sale.invoiceNumber}*`,
      `Date: ${formatDateTimeKarachi(sale.occurredAt, settings.timezone)}`,
      `Customer: ${sale.customerName}`,
      `----------------`,
      ...sale.items.map((i) => `${i.productName} x${i.quantity} = ${formatPKR(i.lineTotal, settings.currency)}`),
      `----------------`,
      `Subtotal: ${formatPKR(sale.subtotal, settings.currency)}`,
      sale.discountTotal > 0 ? `Discount: -${formatPKR(sale.discountTotal, settings.currency)}` : '',
      sale.taxTotal > 0 ? `Tax: ${formatPKR(sale.taxTotal, settings.currency)}` : '',
      `*Grand Total: ${formatPKR(sale.grandTotal, settings.currency)}*`,
      `Paid: ${formatPKR(sale.amountPaid, settings.currency)}`,
      sale.remainingBalance > 0 ? `Balance Due: ${formatPKR(sale.remainingBalance, settings.currency)}` : 'Status: PAID',
      ``,
      `Thank you for trading with Kahf Traders!`,
    ]
      .filter(Boolean)
      .join('\n');

    const url = `https://wa.me/?text=${encodeURIComponent(lines)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const containerWidthClass =
    format === '58mm'
      ? 'max-w-[270px] text-[11px]'
      : format === '80mm'
      ? 'max-w-[350px] text-xs'
      : format === 'a5'
      ? 'max-w-xl text-xs'
      : 'max-w-3xl text-sm';

  const isThermal = format === '58mm' || format === '80mm';

  const paymentStatusLabel =
    sale.status === 'cancelled'
      ? 'CANCELLED'
      : sale.paymentStatus === 'paid'
      ? 'PAID IN FULL'
      : sale.paymentStatus === 'partial'
      ? 'PARTIAL PAYMENT'
      : 'CREDIT DUE';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-2 sm:p-5">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-700/60 bg-white dark:bg-[#0D131C] shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
              VIP Invoice &mdash; {sale.invoiceNumber}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Format Switcher */}
            <div className="flex items-center rounded-lg bg-slate-100 dark:bg-[#090E14] p-1">
              {(['a4', 'a5', '80mm', '58mm'] as InvoiceFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md uppercase transition cursor-pointer whitespace-nowrap shrink-0 ${
                    format === fmt
                      ? 'bg-[#0C3B2E] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowSignatureModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C6A24B]/60 bg-[#C6A24B]/10 px-3 py-2 text-xs font-semibold text-[#8A6D22] dark:text-[#E5C158] hover:bg-[#C6A24B]/20 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <PenTool className="h-3.5 w-3.5" />
              {signatureSrc ? 'Signature' : 'Add Signature'}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#125240] transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Container — items-start + min-h-0 prevents bottom clipping */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-7 flex justify-center items-start bg-slate-200/80 dark:bg-[#080D14]">
          {isThermal ? (
            /* Commercial Thermal Receipt (58mm / 80mm) */
            <div
              id="kahf-printable-invoice"
              className={`w-full ${containerWidthClass} h-fit shrink-0 bg-white text-slate-900 rounded-lg border border-slate-300 shadow-lg p-4 font-mono mb-4`}
            >
              <div className="text-center border-b border-dashed border-slate-400 pb-3 flex flex-col items-center">
                <img
                  src="/assets/aistudio/image_2a30d315.png"
                  alt="Kahf Traders Logo"
                  className="h-12 w-12 mb-1.5 rounded-full object-cover border border-[#B59449]"
                />
                <h2 className="font-display font-bold text-[#0C3B2E] text-base">{settings.businessName}</h2>
                <p className="text-[10px] text-slate-600">
                  Prop: {settings.ownerName} &middot; {settings.location}
                </p>
                <p className="text-[10px] text-slate-500">
                  {settings.email} {settings.phone ? `· ${settings.phone}` : ''}
                </p>
                {(storeExtras.ntnNumber || storeExtras.fbrPosId) && (
                  <p className="text-[9px] font-mono text-slate-600 mt-0.5">
                    {storeExtras.ntnNumber ? `NTN: ${storeExtras.ntnNumber}` : ''}
                    {storeExtras.ntnNumber && storeExtras.fbrPosId ? ' · ' : ''}
                    {storeExtras.fbrPosId ? `FBR POS: ${storeExtras.fbrPosId}` : ''}
                  </p>
                )}
                <p className="mt-2 font-bold text-[#0C3B2E] uppercase tracking-wider">
                  {sale.status === 'cancelled' ? 'CANCELLED RECEIPT' : 'SALES RECEIPT'}
                </p>
                <p className="font-bold text-slate-900">{sale.invoiceNumber}</p>
                <p className="text-[10px] text-slate-500">{formatDateTimeKarachi(sale.occurredAt, settings.timezone)}</p>
              </div>

              <div className="my-3 space-y-0.5 border-b border-dashed border-slate-400 pb-2.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Customer:</span>
                  <span className="font-semibold text-right">{sale.customerName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Cashier:</span>
                  <span>{sale.cashierName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Payment:</span>
                  <span>
                    {sale.paymentMethod.replace('_', ' ').toUpperCase()} ({sale.paymentStatus.toUpperCase()})
                  </span>
                </div>
              </div>

              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-left text-[10px] uppercase text-slate-600">
                    <th className="py-1.5 pr-1">Item</th>
                    <th className="py-1.5 px-1 text-right">Qty</th>
                    <th className="py-1.5 px-1 text-right">Rate</th>
                    <th className="py-1.5 pl-1 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {sale.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 pr-1 font-medium">{item.productName}</td>
                      <td className="py-1.5 px-1 text-right tabular-nums">{item.quantity}</td>
                      <td className="py-1.5 px-1 text-right tabular-nums">{item.unitPrice.toLocaleString()}</td>
                      <td className="py-1.5 pl-1 text-right font-semibold tabular-nums">
                        {item.lineTotal.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-3 border-t border-dashed border-slate-400 pt-2.5 space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatPKR(sale.subtotal, settings.currency)}</span>
                </div>
                {sale.discountTotal > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span className="tabular-nums">-{formatPKR(sale.discountTotal, settings.currency)}</span>
                  </div>
                )}
                {sale.taxTotal > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax</span>
                    <span className="tabular-nums">{formatPKR(sale.taxTotal, settings.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-1.5 font-bold text-slate-900 text-sm">
                  <span>Grand Total</span>
                  <span className="tabular-nums">{formatPKR(sale.grandTotal, settings.currency)}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Paid</span>
                  <span className="tabular-nums">{formatPKR(sale.amountPaid, settings.currency)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Balance</span>
                  <span className="tabular-nums">{formatPKR(sale.remainingBalance, settings.currency)}</span>
                </div>
              </div>

              {signatureSrc && (
                <div className="mt-4 flex flex-col items-center">
                  <img src={signatureSrc} alt="Signature" className="h-9 object-contain mix-blend-multiply" />
                  <span className="text-[9px] text-slate-500 border-t border-slate-300 pt-0.5 px-3">
                    {settings.ownerName}
                  </span>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-dashed border-slate-400 text-center space-y-2.5 pb-1">
                {storeExtras.showQrOnInvoice && qrPayload && (
                  <div className="flex flex-col items-center py-1">
                    <SimpleQrSvg value={qrPayload} size={74} label={`Raast: ${storeExtras.raastId}`} />
                  </div>
                )}
                <p className="text-[10px] text-slate-600 leading-snug">
                  {settings.invoiceFooter || 'Thank you for shopping at Kahf Traders!'}
                </p>
                {hwConfig.showBarcodeOnReceipt && (
                  <div className="flex justify-center">
                    <BarcodeSvg value={sale.invoiceNumber} height={26} />
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* VIP EXECUTIVE INVOICE LAYOUT (A4 / A5) */
            <div
              id="kahf-printable-invoice"
              className={`w-full ${containerWidthClass} h-fit shrink-0 bg-white text-slate-900 rounded-xl border border-slate-200 shadow-xl overflow-hidden mb-4`}
            >
              {/* Top Luxury Gold Trim */}
              <div className="h-2 bg-gradient-to-r from-[#0C3B2E] via-[#C6A24B] to-[#0C3B2E]" />

              {/* VIP Emerald Executive Banner */}
              <div className="bg-[#0C3B2E] text-white px-7 py-6 border-b-2 border-[#C6A24B] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src="/assets/aistudio/image_2a30d315.png"
                    alt="Kahf Traders Logo"
                    className="h-16 w-16 rounded-full object-cover border-2 border-[#E5C158] bg-white shadow-md shrink-0"
                  />
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                      {settings.businessName}
                    </h2>
                    <p className="text-xs font-medium text-[#E5C158] mt-0.5">
                      Proprietor: {settings.ownerName} &middot; {settings.location}
                    </p>
                    <p className="text-[11px] text-emerald-100/85 mt-0.5">
                      {settings.email} {settings.phone ? `· ${settings.phone}` : ''}
                    </p>
                    {(storeExtras.ntnNumber || storeExtras.fbrPosId) && (
                      <p className="text-[10px] font-mono text-[#E5C158] mt-0.5">
                        {storeExtras.ntnNumber ? `NTN: ${storeExtras.ntnNumber}` : ''}
                        {storeExtras.ntnNumber && storeExtras.fbrPosId ? ' · ' : ''}
                        {storeExtras.fbrPosId ? `FBR POS ID: ${storeExtras.fbrPosId}` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-right ml-auto">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C158]">
                    {sale.status === 'cancelled'
                      ? lang === 'ur'
                        ? 'منسوخ شدہ انوائس / CANCELLED'
                        : 'CANCELLED INVOICE'
                      : lang === 'ur'
                      ? 'فروخت انوائس / SALES INVOICE'
                      : 'TAX / SALES INVOICE'}
                  </p>
                  <p className="font-mono text-xl font-bold text-white tracking-tight mt-0.5 tabular-nums">
                    {sale.invoiceNumber}
                  </p>
                  <p className="text-[11px] text-emerald-100/80 mt-0.5">
                    {formatDateTimeKarachi(sale.occurredAt, settings.timezone)}
                  </p>
                </div>
              </div>

              {/* 3-Column Customer, Cashier & Settlement Strip */}
              <div className="px-7 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Billed To</p>
                  <p className="font-semibold text-slate-900 text-sm mt-0.5">{sale.customerName}</p>
                  {customerProfile?.phone && (
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">{customerProfile.phone}</p>
                  )}
                  {customerProfile?.address && (
                    <p className="text-[11px] text-slate-500">{customerProfile.address}</p>
                  )}
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cashier &amp; Mode</p>
                  <p className="font-semibold text-slate-800 mt-0.5">{sale.cashierName}</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {sale.paymentMethod.replace('_', ' ').toUpperCase()} &middot; {sale.items.length} Line Item(s)
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Settlement Status</p>
                  <p
                    className={`font-display font-bold text-sm mt-0.5 ${
                      sale.status === 'cancelled'
                        ? 'text-rose-700'
                        : sale.paymentStatus === 'paid'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {paymentStatusLabel}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                    {settings.currency} ({settings.timezone})
                  </p>
                </div>
              </div>

              {/* Executive Items Table */}
              <div className="px-7 py-5">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 pl-3 pr-2 text-left rounded-tl-md w-8">#</th>
                      <th className="py-2.5 px-2 text-left">Item Description</th>
                      <th className="py-2.5 px-2 text-right">Qty</th>
                      <th className="py-2.5 px-2 text-right">Rate</th>
                      <th className="py-2.5 px-2 text-right">Disc</th>
                      <th className="py-2.5 pl-2 pr-3 text-right rounded-tr-md">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 border-b border-slate-300">
                    {sale.items.map((item, idx) => (
                      <tr key={idx} className="even:bg-slate-50/70">
                        <td className="py-2.5 pl-3 pr-2 text-xs font-mono text-slate-400 tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <p className="font-semibold text-slate-900">{item.productName}</p>
                          <p className="text-[10px] text-slate-500 font-mono">SKU: {item.sku}</p>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                          {item.quantity} <span className="text-[10px] text-slate-500">{item.unit}</span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                          {item.unitPrice.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500">
                          {item.discountAmount > 0 ? item.discountAmount.toLocaleString() : '—'}
                        </td>
                        <td className="py-2.5 pl-2 pr-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {item.lineTotal.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Bottom Summary Grid: Amount in Words + Totals */}
              <div className="px-7 pb-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-7 space-y-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/90 px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Amount in Words ({settings.currency})
                    </p>
                    <p className="text-xs font-semibold text-slate-800 mt-1">{amountWords}</p>
                  </div>

                  {sale.notes && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs text-slate-700">
                      <span className="font-semibold text-amber-900">Note:</span> {sale.notes}
                    </div>
                  )}

                  <p className="text-[11px] text-slate-600 leading-relaxed pt-1">
                    {settings.invoiceFooter || 'Thank you for shopping at Kahf Traders!'}
                  </p>
                </div>

                <div className="sm:col-span-5 rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span className="font-mono tabular-nums">{formatPKR(sale.subtotal, settings.currency)}</span>
                    </div>
                    {sale.discountTotal > 0 && (
                      <div className="flex justify-between text-rose-600">
                        <span>Discount</span>
                        <span className="font-mono tabular-nums">-{formatPKR(sale.discountTotal, settings.currency)}</span>
                      </div>
                    )}
                    {sale.taxTotal > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Tax</span>
                        <span className="font-mono tabular-nums">{formatPKR(sale.taxTotal, settings.currency)}</span>
                      </div>
                    )}
                  </div>

                  <div className="bg-[#0C3B2E] text-white px-4 py-2.5 flex justify-between items-center font-bold text-sm">
                    <span>Grand Total</span>
                    <span className="font-mono tabular-nums text-[#E5C158]">
                      {formatPKR(sale.grandTotal, settings.currency)}
                    </span>
                  </div>

                  <div className="bg-white px-4 py-2.5 space-y-1.5 text-xs border-t border-slate-200">
                    <div className="flex justify-between text-slate-700">
                      <span>Amount Paid</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatPKR(sale.amountPaid, settings.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span className={sale.remainingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                        Remaining Balance
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          sale.remainingBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatPKR(sale.remainingBalance, settings.currency)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Official Signature, Authority Seal & Barcode Footer */}
              <div className="px-7 py-5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-end justify-between gap-6">
                {/* Signature Slot */}
                <div className="min-w-[210px]">
                  <div className="h-14 flex items-end justify-start mb-1">
                    {signatureSrc ? (
                      <img
                        src={signatureSrc}
                        alt="Authorized Signature"
                        className="max-h-14 max-w-[200px] object-contain mix-blend-multiply"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowSignatureModal(true)}
                        className="print:hidden inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-[11px] font-semibold text-slate-500 hover:border-[#0C3B2E] hover:text-[#0C3B2E] cursor-pointer"
                      >
                        <PenTool className="w-3 h-3" />
                        Upload / Draw Signature
                      </button>
                    )}
                  </div>
                  <div className="border-t border-slate-400 pt-1.5 w-52">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Authorized Signature &mdash; {settings.ownerName}
                    </p>
                  </div>
                </div>

                {/* Official Verification Stamp */}
                <div className="hidden sm:flex items-center justify-center opacity-80 select-none">
                  <svg viewBox="0 0 96 96" className="w-16 h-16 text-[#0C3B2E]">
                    <circle cx="48" cy="48" r="44" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
                    <circle cx="48" cy="48" r="37" fill="none" stroke="#B59449" strokeWidth="1.2" />
                    <text x="48" y="34" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="currentColor" letterSpacing="1">
                      KAHF TRADERS
                    </text>
                    <text x="48" y="51" textAnchor="middle" fontSize="8" fontWeight="800" fill="#B59449" letterSpacing="1.2">
                      VERIFIED
                    </text>
                    <text x="48" y="65" textAnchor="middle" fontSize="6" fontWeight="600" fill="currentColor" letterSpacing="0.8">
                      JAMPUR · PK
                    </text>
                  </svg>
                </div>

                {/* Raast Payment QR + Scannable Barcode */}
                <div className="flex items-end gap-4 pb-0.5">
                  {storeExtras.showQrOnInvoice && qrPayload && (
                    <SimpleQrSvg value={qrPayload} size={78} label={`Raast: ${storeExtras.raastId}`} />
                  )}
                  {hwConfig.showBarcodeOnReceipt && (
                    <div className="flex flex-col items-end justify-end">
                      <BarcodeSvg value={sale.invoiceNumber} height={32} />
                    </div>
                  )}
                </div>
              </div>

              {attachedImage && (
                <div className="px-7 py-4 border-t border-slate-200 bg-white print:hidden">
                  <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    {lang === 'ur' ? 'منسلک رسید / تصویر' : 'Attached Receipt / Order Slip'}
                  </p>
                  <img
                    src={attachedImage}
                    alt="Attached receipt"
                    className="max-h-40 rounded-lg border border-slate-200 object-contain"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showSignatureModal && <SignatureModal onClose={() => setShowSignatureModal(false)} />}
    </div>
  );
};
