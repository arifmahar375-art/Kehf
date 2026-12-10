import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useErp } from '../../context/ErpContext.tsx';
import {
  formatDateTimeKarachi,
  formatPKR,
  isSameKarachiDay,
  isSameKarachiMonth,
  isSameKarachiYear,
} from '../../utils/formatters.ts';

type ReportType =
  | 'daily_sales'
  | 'weekly_sales'
  | 'monthly_sales'
  | 'yearly_sales'
  | 'pnl'
  | 'expenses'
  | 'purchases'
  | 'inventory'
  | 'low_stock'
  | 'product_sales'
  | 'customer_sales'
  | 'employee_sales'
  | 'suppliers'
  | 'tax'
  | 'payments'
  | 'outstanding'
  | 'cash_closing'
  | 'offline_tx'
  | 'sync_reports';

const REPORT_LIST: { id: ReportType; label: string }[] = [
  { id: 'daily_sales', label: 'Daily Sales' },
  { id: 'weekly_sales', label: 'Weekly Sales' },
  { id: 'monthly_sales', label: 'Monthly Sales' },
  { id: 'yearly_sales', label: 'Yearly Sales' },
  { id: 'pnl', label: 'Profit & Loss' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'inventory', label: 'Inventory Valuation' },
  { id: 'low_stock', label: 'Low Stock' },
  { id: 'product_sales', label: 'Product-wise Sales' },
  { id: 'customer_sales', label: 'Customer-wise Sales' },
  { id: 'employee_sales', label: 'Employee-wise Sales' },
  { id: 'suppliers', label: 'Supplier Reports' },
  { id: 'tax', label: 'Tax Reports' },
  { id: 'payments', label: 'Payment Reports' },
  { id: 'outstanding', label: 'Outstanding Balances' },
  { id: 'cash_closing', label: 'Cash Closing Reports' },
  { id: 'offline_tx', label: 'Offline Transactions' },
  { id: 'sync_reports', label: 'Synchronization Reports' },
];

export const ReportsView: React.FC = () => {
  const {
    sales,
    purchases,
    expenses,
    products,
    customers,
    suppliers,
    payments,
    cashSessions,
    syncLogs,
    settings,
  } = useErp();

  const [reportType, setReportType] = useState<ReportType>('daily_sales');

  const tableData = useMemo((): { title: string; columns: string[]; rows: (string | number)[][] } => {
    const validSales = sales.filter((s) => s.status === 'completed');
    const weekAgo = Date.now() - 7 * 86400_000;

    switch (reportType) {
      case 'daily_sales': {
        const list = validSales.filter((s) => isSameKarachiDay(s.occurredAt));
        return {
          title: 'Daily Sales Report (Today)',
          columns: ['Invoice #', 'Date', 'Customer', 'Cashier', 'Method', 'Total (PKR)'],
          rows: list.map((s) => [s.invoiceNumber, formatDateTimeKarachi(s.occurredAt), s.customerName, s.cashierName, s.paymentMethod, s.grandTotal]),
        };
      }
      case 'weekly_sales': {
        const list = validSales.filter((s) => new Date(s.occurredAt).getTime() >= weekAgo);
        return {
          title: 'Weekly Sales Report (Last 7 Days)',
          columns: ['Invoice #', 'Date', 'Customer', 'Method', 'Paid (PKR)', 'Total (PKR)'],
          rows: list.map((s) => [s.invoiceNumber, formatDateTimeKarachi(s.occurredAt), s.customerName, s.paymentMethod, s.amountPaid, s.grandTotal]),
        };
      }
      case 'monthly_sales': {
        const list = validSales.filter((s) => isSameKarachiMonth(s.occurredAt));
        return {
          title: 'Monthly Sales Report',
          columns: ['Invoice #', 'Date', 'Customer', 'Status', 'Total (PKR)'],
          rows: list.map((s) => [s.invoiceNumber, formatDateTimeKarachi(s.occurredAt), s.customerName, s.paymentStatus, s.grandTotal]),
        };
      }
      case 'yearly_sales': {
        const list = validSales.filter((s) => isSameKarachiYear(s.occurredAt));
        return {
          title: 'Yearly Sales Report',
          columns: ['Invoice #', 'Date', 'Customer', 'Total (PKR)'],
          rows: list.map((s) => [s.invoiceNumber, formatDateTimeKarachi(s.occurredAt), s.customerName, s.grandTotal]),
        };
      }
      case 'pnl': {
        const rev = validSales.reduce((a, s) => a + s.grandTotal, 0);
        const cogs = validSales.reduce((a, s) => a + s.items.reduce((x, i) => x + (i.purchasePrice || 0) * i.quantity, 0), 0);
        const exp = expenses.reduce((a, e) => a + e.amount, 0);
        return {
          title: 'Profit & Loss Summary',
          columns: ['Line Item', 'Amount (PKR)'],
          rows: [
            ['Gross Sales Revenue', rev],
            ['Cost of Goods Sold (COGS)', -cogs],
            ['Gross Profit', rev - cogs],
            ['Operating Expenses', -exp],
            ['Net Profit', rev - cogs - exp],
          ],
        };
      }
      case 'expenses':
        return {
          title: 'Expense Report',
          columns: ['Date', 'Category', 'Description', 'Method', 'Amount (PKR)'],
          rows: expenses.map((e) => [formatDateTimeKarachi(e.occurredAt), e.categoryName, e.description, e.paymentMethod, e.amount]),
        };
      case 'purchases':
        return {
          title: 'Purchase Orders Report',
          columns: ['PO #', 'Date', 'Supplier', 'Status', 'Paid (PKR)', 'Total (PKR)'],
          rows: purchases.map((p) => [p.poNumber, formatDateTimeKarachi(p.occurredAt), p.supplierName, p.status, p.amountPaid, p.grandTotal]),
        };
      case 'inventory':
        return {
          title: 'Inventory Valuation Report',
          columns: ['SKU', 'Product', 'Category', 'Qty', 'Cost (PKR)', 'Retail (PKR)', 'Stock Value (PKR)'],
          rows: products.map((p) => [p.sku, p.name, p.categoryName, p.stockQuantity, p.purchasePrice, p.retailPrice, p.stockQuantity * p.purchasePrice]),
        };
      case 'low_stock':
        return {
          title: 'Low & Out of Stock Report',
          columns: ['SKU', 'Product', 'Current Qty', 'Min Alert', 'Unit'],
          rows: products
            .filter((p) => p.stockQuantity <= p.minStockAlert)
            .map((p) => [p.sku, p.name, p.stockQuantity, p.minStockAlert, p.unit]),
        };
      case 'product_sales': {
        const map = new Map<string, { name: string; qty: number; rev: number }>();
        for (const s of validSales) {
          for (const i of s.items) {
            const cur = map.get(i.productId) ?? { name: i.productName, qty: 0, rev: 0 };
            cur.qty += i.quantity;
            cur.rev += i.lineTotal;
            map.set(i.productId, cur);
          }
        }
        return {
          title: 'Product-wise Sales Report',
          columns: ['Product', 'Units Sold', 'Total Revenue (PKR)'],
          rows: Array.from(map.values()).map((x) => [x.name, x.qty, x.rev]),
        };
      }
      case 'customer_sales': {
        const map = new Map<string, { name: string; count: number; total: number }>();
        for (const s of validSales) {
          const cur = map.get(s.customerId) ?? { name: s.customerName, count: 0, total: 0 };
          cur.count += 1;
          cur.total += s.grandTotal;
          map.set(s.customerId, cur);
        }
        return {
          title: 'Customer-wise Sales Report',
          columns: ['Customer', 'Invoices', 'Total Billed (PKR)'],
          rows: Array.from(map.values()).map((x) => [x.name, x.count, x.total]),
        };
      }
      case 'employee_sales': {
        const map = new Map<string, { name: string; count: number; total: number }>();
        for (const s of validSales) {
          const cur = map.get(s.cashierUid) ?? { name: s.cashierName, count: 0, total: 0 };
          cur.count += 1;
          cur.total += s.grandTotal;
          map.set(s.cashierUid, cur);
        }
        return {
          title: 'Employee-wise Sales Performance',
          columns: ['Employee / Cashier', 'Invoices Processed', 'Total Sales (PKR)'],
          rows: Array.from(map.values()).map((x) => [x.name, x.count, x.total]),
        };
      }
      case 'suppliers':
        return {
          title: 'Supplier Summary Report',
          columns: ['Supplier', 'Company', 'Phone', 'Total Purchased (PKR)', 'Payable (PKR)'],
          rows: suppliers.map((s) => [s.name, s.company || '—', s.phone, s.totalPurchased, s.outstandingBalance]),
        };
      case 'tax':
        return {
          title: 'Tax Collection Report',
          columns: ['Invoice #', 'Date', 'Subtotal (PKR)', 'Tax Collected (PKR)', 'Grand Total (PKR)'],
          rows: validSales.map((s) => [s.invoiceNumber, formatDateTimeKarachi(s.occurredAt), s.subtotal, s.taxTotal, s.grandTotal]),
        };
      case 'payments':
        return {
          title: 'Payments & Collections Report',
          columns: ['Date', 'Party Type', 'Party Name', 'Method', 'Amount (PKR)'],
          rows: payments.map((p) => [formatDateTimeKarachi(p.occurredAt), p.partyType, p.partyName, p.paymentMethod, p.amount]),
        };
      case 'outstanding':
        return {
          title: 'Outstanding Customer & Supplier Balances',
          columns: ['Type', 'Party Name', 'Phone', 'Balance Due (PKR)'],
          rows: [
            ...customers.filter((c) => c.outstandingBalance > 0).map((c) => ['Customer Receivable', c.name, c.phone, c.outstandingBalance]),
            ...suppliers.filter((s) => s.outstandingBalance > 0).map((s) => ['Supplier Payable', s.name, s.phone, s.outstandingBalance]),
          ],
        };
      case 'cash_closing':
        return {
          title: 'Cash Closing Sessions Report',
          columns: ['Cashier', 'Opened', 'Opening (PKR)', 'Cash Sales (PKR)', 'Expected (PKR)', 'Actual (PKR)', 'Status'],
          rows: cashSessions.map((c) => [
            c.cashierName,
            formatDateTimeKarachi(c.openedAt),
            c.openingBalance,
            c.cashSalesTotal,
            c.expectedClosing,
            c.actualClosing ?? '—',
            c.status,
          ]),
        };
      case 'offline_tx':
        return {
          title: 'Offline Created Transactions Report',
          columns: ['Invoice #', 'Date', 'Customer', 'Device ID', 'Total (PKR)', 'Sync Status'],
          rows: sales
            .filter((s) => s.offlineCreated)
            .map((s) => [s.invoiceNumber, formatDateTimeKarachi(s.occurredAt), s.customerName, s.deviceId, s.grandTotal, s.syncStatus || 'synced']),
        };
      case 'sync_reports':
        return {
          title: 'Multi-Device Synchronization Logs',
          columns: ['Date', 'Device', 'Synced', 'Conflicts', 'Status', 'Details'],
          rows: syncLogs.map((l) => [formatDateTimeKarachi(l.occurredAt), l.deviceName, l.syncedCount, l.conflictCount, l.status, l.details]),
        };
    }
  }, [reportType, sales, expenses, purchases, products, customers, suppliers, payments, cashSessions, syncLogs]);

  const exportPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`${settings.businessName} — ${tableData.title}`, 14, 16);
    doc.setFontSize(9);
    doc.text(`Generated: ${formatDateTimeKarachi(new Date())} | ${settings.location}`, 14, 22);
    autoTable(doc, {
      startY: 28,
      head: [tableData.columns],
      body: tableData.rows,
      headStyles: { fillColor: [12, 59, 46] },
      styles: { fontSize: 8 },
    });
    doc.save(`KahfTraders_${reportType}.pdf`);
  };

  const exportExcel = () => {
    const ws = XLSX.utils.aoa_to_sheet([tableData.columns, ...tableData.rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `KahfTraders_${reportType}.xlsx`);
  };

  const exportCsv = () => {
    const csvRows = [tableData.columns, ...tableData.rows].map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    );
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KahfTraders_${reportType}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Report Selector Sidebar */}
      <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] p-2.5 space-y-1">
        <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Report Center (19)
        </p>
        <div className="max-h-[70vh] overflow-y-auto space-y-0.5">
          {REPORT_LIST.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setReportType(r.id)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                reportType === r.id
                  ? 'bg-[#0C3B2E] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Report Table & Export */}
      <div className="lg:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C28] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{tableData.title}</h3>
            <p className="text-xs text-slate-500">{tableData.rows.length} record(s)</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C3B2E] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={exportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Excel
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
              <tr>
                {tableData.columns.map((col) => (
                  <th key={col} className="px-4 py-3 font-medium whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {tableData.rows.length === 0 ? (
                <tr>
                  <td colSpan={tableData.columns.length} className="px-4 py-10 text-center text-slate-500">
                    No records available for this report period.
                  </td>
                </tr>
              ) : (
                tableData.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5 font-mono tabular-nums">
                        {typeof cell === 'number' && tableData.columns[cIdx]?.includes('PKR')
                          ? formatPKR(cell, settings.currency)
                          : String(cell)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
