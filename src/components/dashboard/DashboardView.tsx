import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  BookMarked,
  BookOpen,
  Box,
  Boxes,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  Database,
  FileBarChart2,
  FileSpreadsheet,
  Grid2x2,
  Landmark,
  LayoutGrid,
  Layers,
  PackageCheck,
  PackagePlus,
  Pause,
  PieChart,
  Play,
  Printer,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import {
  formatDateDDMMYYYY,
  formatDateTimeKarachi,
  formatPKR,
  isSameKarachiDay,
  isSameKarachiMonth,
  isSameKarachiYear,
} from '../../utils/formatters.ts';
import type { ModuleKey, NavKey } from '../../types/erp.ts';
import type { TranslationKey } from '../../lib/i18n.ts';
import { Tilt3DCard } from '../common/Tilt3DCard.tsx';

interface KpiCardSpec {
  id: string;
  label: string;
  value: string;
  sub: string;
  gradient: string;
  ring: string;
  icon: React.FC<{ className?: string }>;
  target?: ModuleKey;
  targetNav?: NavKey;
}

export const DashboardView: React.FC<{
  onNavigate: (mod: ModuleKey) => void;
  onNavigateNav?: (nav: NavKey) => void;
}> = ({ onNavigate, onNavigateNav }) => {
  const {
    products,
    sales,
    orderBook,
    purchases,
    returns,
    expenses,
    customers,
    suppliers,
    bankAccounts,
    transactions,
    investments,
    payroll,
    activityLogs,
    syncQueue,
    settings,
    seedStarterCatalog,
    can,
    lang,
    t,
  } = useErp();

  const [chartMode, setChartMode] = useState<'daily' | 'monthly'>('daily');
  const [seeding, setSeeding] = useState(false);
  const [viewMode, setViewMode] = useState<'both' | 'slides' | 'grid'>('both');
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState(1);
  const [autoPlay, setAutoPlay] = useState(true);
  const [isHoveringSlides, setIsHoveringSlides] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNowClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const karachiClock = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'ur' ? 'ur-PK' : 'en-GB', {
        timeZone: settings.timezone || 'Asia/Karachi',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(nowClock),
    [nowClock, lang, settings.timezone]
  );

  const prodCostMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.id, p.purchasePrice || 0);
    }
    return map;
  }, [products]);

  const metrics = useMemo(() => {
    const r2 = (v: number) => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const validSales = sales.filter((s) => s.status === 'completed');
    const saleById = new Map(validSales.map((s) => [s.id, s]));
    const saleReturns = returns.filter((r) => r.kind === 'sale_return');
    const purchaseReturns = returns.filter((r) => r.kind === 'purchase_return');

    const retGross = (r: typeof returns[number]) =>
      r.items.length > 0 ? r.items.reduce((a, it) => a + it.amount, 0) : r.refundAmount;

    const saleReturnsToday = saleReturns
      .filter((r) => isSameKarachiDay(r.occurredAt))
      .reduce((acc, r) => acc + retGross(r), 0);
    const saleReturnsMonth = saleReturns
      .filter((r) => isSameKarachiMonth(r.occurredAt))
      .reduce((acc, r) => acc + retGross(r), 0);
    const saleReturnsYear = saleReturns
      .filter((r) => isSameKarachiYear(r.occurredAt))
      .reduce((acc, r) => acc + retGross(r), 0);
    const saleReturnsAll = saleReturns.reduce((acc, r) => acc + retGross(r), 0);
    const saleReturnsRefunded = saleReturns.reduce((acc, r) => acc + r.refundAmount, 0);
    const purchaseReturnsAll = purchaseReturns.reduce((acc, r) => acc + retGross(r), 0);

    const todaySales = r2(
      Math.max(
        0,
        validSales
          .filter((s) => isSameKarachiDay(s.occurredAt))
          .reduce((acc, s) => acc + s.grandTotal, 0) - saleReturnsToday
      )
    );
    const monthlySales = r2(
      Math.max(
        0,
        validSales
          .filter((s) => isSameKarachiMonth(s.occurredAt))
          .reduce((acc, s) => acc + s.grandTotal, 0) - saleReturnsMonth
      )
    );
    const yearlySales = r2(
      Math.max(
        0,
        validSales
          .filter((s) => isSameKarachiYear(s.occurredAt))
          .reduce((acc, s) => acc + s.grandTotal, 0) - saleReturnsYear
      )
    );
    const rawTotalSales = validSales.reduce((acc, s) => acc + s.grandTotal, 0);
    const rawTotalTax = validSales.reduce((acc, s) => acc + (s.taxTotal || 0), 0);
    const totalSales = r2(Math.max(0, rawTotalSales - saleReturnsAll));
    const totalRevenue = r2(
      Math.max(0, validSales.reduce((acc, s) => acc + s.amountPaid, 0) - saleReturnsRefunded)
    );

    let rawCogs = 0;
    for (const s of validSales) {
      for (const item of s.items) {
        const unitCost = item.purchasePrice > 0 ? item.purchasePrice : prodCostMap.get(item.productId) ?? 0;
        rawCogs += unitCost * item.quantity;
      }
    }
    let returnedCogs = 0;
    let preTaxSaleReturns = 0;
    for (const r of saleReturns) {
      const gross = retGross(r);
      const origSale = saleById.get(r.referenceId);
      const preTaxRatio =
        origSale && origSale.grandTotal > 0
          ? Math.max(0, origSale.grandTotal - (origSale.taxTotal || 0)) / origSale.grandTotal
          : 1;
      preTaxSaleReturns += gross * preTaxRatio;
      for (const item of r.items) {
        const origItemCost = origSale?.items.find((i) => i.productId === item.productId)?.purchasePrice;
        const unitCost =
          origItemCost && origItemCost > 0 ? origItemCost : prodCostMap.get(item.productId) ?? 0;
        returnedCogs += unitCost * item.quantity;
      }
    }

    const totalCogs = Math.max(0, rawCogs - returnedCogs);
    const netPreTaxSales = Math.max(0, rawTotalSales - rawTotalTax - preTaxSaleReturns);
    const grossProfit = r2(netPreTaxSales - totalCogs);
    const totalExpenses = r2(expenses.reduce((acc, e) => acc + e.amount, 0));
    const netProfit = r2(grossProfit - totalExpenses);
    const totalPurchases = r2(
      Math.max(
        0,
        purchases.filter((p) => p.status !== 'cancelled').reduce((acc, p) => acc + p.grandTotal, 0) -
          purchaseReturnsAll
      )
    );

    const inventoryValue = r2(
      products.reduce((acc, p) => acc + Math.max(0, p.stockQuantity) * p.purchasePrice, 0)
    );
    const lowStockCount = products.filter(
      (p) => p.stockQuantity > 0 && p.stockQuantity <= p.minStockAlert
    ).length;
    const outOfStockCount = products.filter((p) => p.stockQuantity <= 0).length;

    const customerReceivables = r2(
      customers.reduce((acc, c) => acc + Math.max(0, c.outstandingBalance), 0)
    );
    const supplierPayables = r2(
      suppliers.reduce((acc, s) => acc + Math.max(0, s.outstandingBalance), 0)
    );

    const cashInHand = r2(
      bankAccounts.filter((a) => a.type === 'cash').reduce((acc, a) => acc + a.balance, 0)
    );
    const bankBalances = r2(
      bankAccounts.filter((a) => a.type !== 'cash').reduce((acc, a) => acc + a.balance, 0)
    );

    const pendingTransactions = sales.filter(
      (s) => s.status === 'held' || (s.status === 'completed' && s.remainingBalance > 0)
    ).length;

    const activeOrders = orderBook.filter((o) => o.status === 'pending' || o.status === 'confirmed');
    const activeOrdersTotal = r2(activeOrders.reduce((acc, o) => acc + o.totalAmount, 0));

    const netInvestment = r2(
      investments.reduce((acc, i) => acc + (i.kind === 'invest' ? i.amount : -i.amount), 0)
    );
    const totalPayroll = r2(payroll.reduce((acc, p) => acc + p.netPaid, 0));
    const todayTx = transactions.filter((tx) => isSameKarachiDay(tx.occurredAt));
    const todayRoznamchaNet = r2(
      todayTx.reduce((acc, tx) => acc + (tx.direction === 'in' ? tx.amount : -tx.amount), 0)
    );

    return {
      todaySales,
      totalSales,
      monthlySales,
      yearlySales,
      totalRevenue,
      grossProfit,
      netProfit,
      totalExpenses,
      totalPurchases,
      totalCustomers: customers.length,
      totalSuppliers: suppliers.length,
      totalProducts: products.length,
      inventoryValue,
      lowStockCount,
      outOfStockCount,
      customerReceivables,
      supplierPayables,
      cashInHand,
      bankBalances,
      pendingTransactions,
      offlineSyncCount: syncQueue.length,
      activeOrdersCount: activeOrders.length,
      activeOrdersTotal,
      netInvestment,
      totalPayroll,
      todayRoznamchaNet,
    };
  }, [sales, returns, orderBook, expenses, purchases, products, prodCostMap, customers, suppliers, bankAccounts, investments, payroll, transactions, syncQueue]);

  const kpiCards: KpiCardSpec[] = useMemo(
    () => [
      // Slide 1: Sales & Billing
      {
        id: 'today_sales',
        label: t('kpi_todaySales'),
        value: formatPKR(metrics.todaySales, settings.currency),
        sub: t('kpi_todaySalesSub'),
        gradient: 'from-emerald-600 via-emerald-700 to-teal-800',
        ring: 'border-emerald-400/40',
        icon: ShoppingCart,
        target: 'pos',
      },
      {
        id: 'total_sales',
        label: t('kpi_totalSales'),
        value: formatPKR(metrics.totalSales, settings.currency),
        sub: `${sales.filter((s) => s.status === 'completed').length} ${lang === 'ur' ? 'مکمل بل' : 'completed invoices'}`,
        gradient: 'from-blue-600 via-blue-700 to-indigo-800',
        ring: 'border-blue-400/40',
        icon: Receipt,
        target: 'sales',
      },
      {
        id: 'monthly_sales',
        label: t('kpi_monthlySales'),
        value: formatPKR(metrics.monthlySales, settings.currency),
        sub: t('kpi_monthlySalesSub'),
        gradient: 'from-violet-600 via-purple-700 to-indigo-900',
        ring: 'border-violet-400/40',
        icon: TrendingUp,
        target: 'reports',
      },
      {
        id: 'yearly_sales',
        label: t('kpi_yearlySales'),
        value: formatPKR(metrics.yearlySales, settings.currency),
        sub: t('kpi_yearlySalesSub'),
        gradient: 'from-amber-500 via-orange-600 to-amber-800',
        ring: 'border-amber-300/45',
        icon: FileSpreadsheet,
        target: 'reports',
      },
      // Slide 2: Profit & Cashflow
      {
        id: 'total_revenue',
        label: t('kpi_totalRevenue'),
        value: formatPKR(metrics.totalRevenue, settings.currency),
        sub: t('kpi_totalRevenueSub'),
        gradient: 'from-cyan-600 via-sky-700 to-blue-800',
        ring: 'border-cyan-400/40',
        icon: Wallet,
        target: 'accounting',
      },
      {
        id: 'gross_profit',
        label: t('kpi_grossProfit'),
        value: formatPKR(metrics.grossProfit, settings.currency),
        sub: t('kpi_grossProfitSub'),
        gradient: 'from-teal-600 via-emerald-700 to-green-800',
        ring: 'border-teal-400/40',
        icon: TrendingUp,
        target: 'reports',
      },
      {
        id: 'net_profit',
        label: t('kpi_netProfit'),
        value: formatPKR(metrics.netProfit, settings.currency),
        sub: t('kpi_netProfitSub'),
        gradient:
          metrics.netProfit >= 0
            ? 'from-[#0C3B2E] via-emerald-700 to-[#146B52]'
            : 'from-rose-600 via-red-700 to-rose-900',
        ring: 'border-[#E5C158]/50',
        icon: metrics.netProfit >= 0 ? TrendingUp : TrendingDown,
        target: 'accounting',
      },
      {
        id: 'total_expenses',
        label: t('kpi_totalExpenses'),
        value: formatPKR(metrics.totalExpenses, settings.currency),
        sub: `${expenses.length} ${lang === 'ur' ? 'واؤچرز' : 'recorded vouchers'}`,
        gradient: 'from-rose-600 via-pink-700 to-rose-900',
        ring: 'border-rose-400/40',
        icon: CreditCard,
        target: 'expenses',
      },
      // Slide 3: Inventory & Treasury
      {
        id: 'inventory_value',
        label: t('kpi_inventoryValue'),
        value: formatPKR(metrics.inventoryValue, settings.currency),
        sub: `${metrics.totalProducts} ${lang === 'ur' ? 'موجود اشیاء' : 'active SKUs'}`,
        gradient: 'from-indigo-600 via-blue-700 to-slate-800',
        ring: 'border-indigo-400/40',
        icon: Boxes,
        target: 'inventory',
      },
      {
        id: 'total_purchases',
        label: t('kpi_totalPurchases'),
        value: formatPKR(metrics.totalPurchases, settings.currency),
        sub: `${purchases.length} ${lang === 'ur' ? 'خریداری بل' : 'supplier bills'}`,
        gradient: 'from-fuchsia-600 via-purple-700 to-violet-900',
        ring: 'border-fuchsia-400/40',
        icon: ShoppingBag,
        target: 'purchases',
      },
      {
        id: 'cash_hand',
        label: t('kpi_cashInHand'),
        value: formatPKR(metrics.cashInHand, settings.currency),
        sub: t('kpi_cashInHandSub'),
        gradient: 'from-emerald-500 via-green-600 to-emerald-800',
        ring: 'border-emerald-300/45',
        icon: Banknote,
        target: 'accounting',
      },
      {
        id: 'bank_balances',
        label: t('kpi_bankBalances'),
        value: formatPKR(metrics.bankBalances, settings.currency),
        sub: t('kpi_bankBalancesSub'),
        gradient: 'from-sky-600 via-cyan-700 to-teal-800',
        ring: 'border-sky-400/40',
        icon: Landmark,
        target: 'accounting',
      },
      // Slide 4: Ledgers, Stock & Sync
      {
        id: 'cust_rec',
        label: t('kpi_customerReceivables'),
        value: formatPKR(metrics.customerReceivables, settings.currency),
        sub: `${metrics.totalCustomers} ${lang === 'ur' ? 'رجسٹرڈ گاہک' : 'registered clients'}`,
        gradient: 'from-amber-600 via-yellow-700 to-orange-800',
        ring: 'border-amber-300/45',
        icon: Users,
        target: 'customers',
      },
      {
        id: 'sup_pay',
        label: t('kpi_supplierPayables'),
        value: formatPKR(metrics.supplierPayables, settings.currency),
        sub: `${metrics.totalSuppliers} ${lang === 'ur' ? 'سپلائرز' : 'active vendors'}`,
        gradient: 'from-orange-600 via-red-600 to-rose-800',
        ring: 'border-orange-400/40',
        icon: Truck,
        target: 'suppliers',
      },
      {
        id: 'low_out_stock',
        label: t('kpi_lowOutStock'),
        value: `${metrics.lowStockCount} / ${metrics.outOfStockCount}`,
        sub: t('kpi_lowOutStockSub'),
        gradient:
          metrics.lowStockCount + metrics.outOfStockCount > 0
            ? 'from-amber-500 via-rose-600 to-red-800'
            : 'from-teal-600 via-emerald-700 to-teal-900',
        ring: 'border-amber-300/45',
        icon: PackageCheck,
        target: 'inventory',
      },
      {
        id: 'pending_sync',
        label: t('kpi_pendingSync'),
        value: `${metrics.pendingTransactions} / ${metrics.offlineSyncCount}`,
        sub: t('kpi_pendingSyncSub'),
        gradient: 'from-slate-700 via-indigo-800 to-slate-900',
        ring: 'border-indigo-400/40',
        icon: RefreshCw,
        target: 'devices',
      },
      // Row 5: Orders, Capital, HR & Roznamcha
      {
        id: 'order_book',
        label: t('kpi_orderBook'),
        value: formatPKR(metrics.activeOrdersTotal, settings.currency),
        sub: `${metrics.activeOrdersCount} ${t('kpi_orderBookSub')}`,
        gradient: 'from-sky-600 via-blue-700 to-cyan-800',
        ring: 'border-sky-400/40',
        icon: ClipboardList,
        target: 'sales',
        targetNav: 'order_book',
      },
      {
        id: 'net_investment',
        label: t('kpi_netInvestment'),
        value: formatPKR(metrics.netInvestment, settings.currency),
        sub: t('kpi_netInvestmentSub'),
        gradient: 'from-violet-600 via-fuchsia-700 to-purple-900',
        ring: 'border-violet-400/40',
        icon: TrendingUp,
        target: 'accounting',
        targetNav: 'investment',
      },
      {
        id: 'staff_payroll',
        label: t('kpi_payroll'),
        value: formatPKR(metrics.totalPayroll, settings.currency),
        sub: t('kpi_payrollSub'),
        gradient: 'from-slate-700 via-teal-800 to-emerald-900',
        ring: 'border-teal-400/40',
        icon: Users,
        target: 'employees',
        targetNav: 'hr',
      },
      {
        id: 'roznamcha_today',
        label: t('kpi_roznamchaToday'),
        value: formatPKR(metrics.todayRoznamchaNet, settings.currency),
        sub: t('kpi_roznamchaTodaySub'),
        gradient: 'from-[#0C3B2E] via-emerald-800 to-teal-900',
        ring: 'border-[#E5C158]/45',
        icon: BookOpen,
        target: 'accounting',
        targetNav: 'roznamcha',
      },
    ],
    [metrics, settings.currency, sales, expenses.length, purchases.length, lang, t]
  );

  const slides = useMemo(
    () => [
      { id: 'sales', title: t('slide_sales'), cards: kpiCards.slice(0, 4) },
      { id: 'profit', title: t('slide_profit'), cards: kpiCards.slice(4, 8) },
      { id: 'inventory', title: t('slide_inventory'), cards: kpiCards.slice(8, 12) },
      { id: 'balances', title: t('slide_balances'), cards: kpiCards.slice(12, 16) },
      { id: 'enterprise', title: t('slide_enterprise'), cards: kpiCards.slice(16, 20) },
    ],
    [kpiCards, t]
  );

  useEffect(() => {
    if ((viewMode !== 'slides' && viewMode !== 'both') || !autoPlay || isHoveringSlides) return;
    const interval = window.setInterval(() => {
      setSlideDirection(1);
      setSlideIndex((prev) => (prev + 1) % slides.length);
    }, 5200);
    return () => window.clearInterval(interval);
  }, [viewMode, autoPlay, isHoveringSlides, slides.length]);

  const goToSlide = (nextIdx: number) => {
    const normalized = (nextIdx + slides.length) % slides.length;
    setSlideDirection(nextIdx >= slideIndex ? 1 : -1);
    setSlideIndex(normalized);
  };

  const trendData = useMemo(() => {
    const map = new Map<string, { label: string; sales: number; profit: number; expenses: number }>();
    const validSales = sales.filter((s) => s.status === 'completed');
    const saleById = new Map(validSales.map((s) => [s.id, s]));
    const saleReturns = returns.filter((r) => r.kind === 'sale_return');
    const r2 = (v: number) => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;

    if (chartMode === 'daily') {
      for (let i = 9; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400_000);
        const key = formatDateDDMMYYYY(d);
        map.set(key, { label: key.slice(0, 5), sales: 0, profit: 0, expenses: 0 });
      }
      for (const s of validSales) {
        const key = formatDateDDMMYYYY(s.occurredAt);
        const row = map.get(key);
        if (row) {
          const cogs = s.items.reduce(
            (a, i) => a + (i.purchasePrice > 0 ? i.purchasePrice : prodCostMap.get(i.productId) ?? 0) * i.quantity,
            0
          );
          const preTax = Math.max(0, s.grandTotal - (s.taxTotal || 0));
          row.sales = r2(row.sales + s.grandTotal);
          row.profit = r2(row.profit + (preTax - cogs));
        }
      }
      for (const r of saleReturns) {
        const key = formatDateDDMMYYYY(r.occurredAt);
        const row = map.get(key);
        if (row) {
          const gross = r.items.length > 0 ? r.items.reduce((a, it) => a + it.amount, 0) : r.refundAmount;
          const origSale = saleById.get(r.referenceId);
          const preTaxRatio =
            origSale && origSale.grandTotal > 0
              ? Math.max(0, origSale.grandTotal - (origSale.taxTotal || 0)) / origSale.grandTotal
              : 1;
          const retCogs = r.items.reduce(
            (a, it) => a + (prodCostMap.get(it.productId) ?? 0) * it.quantity,
            0
          );
          row.sales = r2(Math.max(0, row.sales - gross));
          row.profit = r2(row.profit - (gross * preTaxRatio - retCogs));
        }
      }
      for (const e of expenses) {
        const key = formatDateDDMMYYYY(e.occurredAt);
        const row = map.get(key);
        if (row) row.expenses = r2(row.expenses + e.amount);
      }
    } else {
      for (const s of validSales) {
        const key = formatDateDDMMYYYY(s.occurredAt).slice(3);
        const existing = map.get(key) ?? { label: key, sales: 0, profit: 0, expenses: 0 };
        const cogs = s.items.reduce(
          (a, i) => a + (i.purchasePrice > 0 ? i.purchasePrice : prodCostMap.get(i.productId) ?? 0) * i.quantity,
          0
        );
        const preTax = Math.max(0, s.grandTotal - (s.taxTotal || 0));
        existing.sales = r2(existing.sales + s.grandTotal);
        existing.profit = r2(existing.profit + (preTax - cogs));
        map.set(key, existing);
      }
      for (const r of saleReturns) {
        const key = formatDateDDMMYYYY(r.occurredAt).slice(3);
        const existing = map.get(key);
        if (existing) {
          const gross = r.items.length > 0 ? r.items.reduce((a, it) => a + it.amount, 0) : r.refundAmount;
          const origSale = saleById.get(r.referenceId);
          const preTaxRatio =
            origSale && origSale.grandTotal > 0
              ? Math.max(0, origSale.grandTotal - (origSale.taxTotal || 0)) / origSale.grandTotal
              : 1;
          const retCogs = r.items.reduce(
            (a, it) => a + (prodCostMap.get(it.productId) ?? 0) * it.quantity,
            0
          );
          existing.sales = r2(Math.max(0, existing.sales - gross));
          existing.profit = r2(existing.profit - (gross * preTaxRatio - retCogs));
          map.set(key, existing);
        }
      }
      for (const e of expenses) {
        const key = formatDateDDMMYYYY(e.occurredAt).slice(3);
        const existing = map.get(key) ?? { label: key, sales: 0, profit: 0, expenses: 0 };
        existing.expenses = r2(existing.expenses + e.amount);
        map.set(key, existing);
      }
    }
    return Array.from(map.values());
  }, [sales, returns, expenses, prodCostMap, chartMode]);

  const productPerfData = useMemo(() => {
    const perf = new Map<string, { name: string; revenue: number; units: number }>();
    for (const s of sales.filter((x) => x.status === 'completed')) {
      for (const item of s.items) {
        const cur = perf.get(item.productId) ?? {
          name: item.productName.length > 18 ? `${item.productName.slice(0, 18)}...` : item.productName,
          revenue: 0,
          units: 0,
        };
        cur.revenue += item.lineTotal;
        cur.units += item.quantity;
        perf.set(item.productId, cur);
      }
    }
    for (const r of returns.filter((x) => x.kind === 'sale_return')) {
      for (const item of r.items) {
        const cur = perf.get(item.productId);
        if (cur) {
          cur.revenue = Math.max(0, cur.revenue - item.amount);
          cur.units = Math.max(0, cur.units - item.quantity);
        }
      }
    }
    return Array.from(perf.values())
      .filter((p) => p.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [sales, returns]);

  const recentSales = useMemo(
    () =>
      [...sales]
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .slice(0, 6),
    [sales]
  );

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedStarterCatalog();
    } finally {
      setSeeding(false);
    }
  };

  const renderColorful3DCard = (card: KpiCardSpec) => {
    const Icon = card.icon;
    return (
      <Tilt3DCard
        key={card.id}
        onClick={() => {
          if (card.targetNav && onNavigateNav) {
            if (!card.target || can(card.target, 'view')) onNavigateNav(card.targetNav);
          } else if (card.target && can(card.target, 'view')) {
            onNavigate(card.target);
          }
        }}
        className={`rounded-2xl bg-gradient-to-br ${card.gradient} border ${card.ring} p-4 sm:p-5 text-white`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white/85 truncate">{card.label}</p>
            <p className="mt-2 font-mono text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight text-white drop-shadow-sm">
              {card.value}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-white/18 backdrop-blur-xs border border-white/25 flex items-center justify-center shadow-lg shrink-0">
            <Icon className="w-5 h-5 text-white" />
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-white/15 flex items-center justify-between text-[11px] text-white/80">
          <span className="truncate">{card.sub}</span>
          {card.target && <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-80" />}
        </div>
      </Tilt3DCard>
    );
  };

  const quickModules: {
    nav: NavKey;
    mod: ModuleKey;
    labelKey: TranslationKey;
    icon: React.FC<{ className?: string }>;
    color: string;
  }[] = [
    { nav: 'mart_pos', mod: 'pos', labelKey: 'nav_mart_pos', icon: ShoppingCart, color: 'text-sky-600 dark:text-sky-400 bg-sky-500/10' },
    { nav: 'classic_pos', mod: 'pos', labelKey: 'nav_classic_pos', icon: Grid2x2, color: 'text-blue-600 dark:text-blue-400 bg-blue-500/10' },
    { nav: 'sales', mod: 'sales', labelKey: 'nav_sales', icon: Receipt, color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10' },
    { nav: 'party', mod: 'customers', labelKey: 'nav_party', icon: Users, color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10' },
    { nav: 'order_book', mod: 'sales', labelKey: 'nav_order_book', icon: ClipboardList, color: 'text-sky-600 dark:text-sky-300 bg-sky-500/10' },
    { nav: 'products', mod: 'inventory', labelKey: 'nav_products', icon: Boxes, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' },
    { nav: 'stock', mod: 'inventory', labelKey: 'nav_stock', icon: Box, color: 'text-teal-600 dark:text-teal-400 bg-teal-500/10' },
    { nav: 'order_stock', mod: 'purchases', labelKey: 'nav_order_stock', icon: ClipboardCheck, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' },
    { nav: 'barcode_labels', mod: 'inventory', labelKey: 'nav_barcode_labels', icon: Printer, color: 'text-teal-600 dark:text-teal-400 bg-teal-500/10' },
    { nav: 'purchases', mod: 'purchases', labelKey: 'nav_purchases', icon: PackagePlus, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' },
    { nav: 'accounts', mod: 'accounting', labelKey: 'nav_accounts', icon: Landmark, color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10' },
    { nav: 'expenses', mod: 'expenses', labelKey: 'nav_expenses', icon: PieChart, color: 'text-rose-600 dark:text-rose-400 bg-rose-500/10' },
    { nav: 'investment', mod: 'accounting', labelKey: 'nav_investment', icon: TrendingUp, color: 'text-violet-600 dark:text-violet-400 bg-violet-500/10' },
    { nav: 'roznamcha', mod: 'accounting', labelKey: 'nav_roznamcha', icon: BookOpen, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' },
    { nav: 'ledger_book', mod: 'accounting', labelKey: 'nav_ledger_book', icon: BookMarked, color: 'text-green-600 dark:text-green-400 bg-green-500/10' },
    { nav: 'hr', mod: 'employees', labelKey: 'nav_hr', icon: Users, color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10' },
    { nav: 'reports', mod: 'reports', labelKey: 'nav_reports', icon: FileBarChart2, color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10' },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Onboarding Banner if Empty Catalog */}
      {products.length === 0 && can('inventory', 'create') && (
        <div className="rounded-2xl border border-[#C6A24B]/45 bg-gradient-to-r from-[#0C3B2E] via-[#135340] to-[#0C3B2E] p-5 text-white card-3d-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Database className="h-5 w-5 text-[#E5C158] mt-0.5 shrink-0" />
            <div>
              <h3 className="font-display text-sm font-bold">{t('dashWelcomeTitle')}</h3>
              <p className="mt-1 text-xs text-emerald-100/85 max-w-2xl">{t('dashWelcomeDesc')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="btn-3d inline-flex items-center gap-2 rounded-xl bg-[#C6A24B] px-4 py-2 text-xs font-bold text-[#090E14] hover:bg-[#d8b45a] transition cursor-pointer whitespace-nowrap"
            >
              <PackagePlus className="h-3.5 w-3.5" />
              {seeding ? t('loadingCatalog') : t('loadStarterCatalog')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pos')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer whitespace-nowrap"
            >
              {t('openPos')}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 3D Slideshow Control Bar + Live PKT Clock */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-3.5 card-3d-surface flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white text-xs font-semibold shadow-sm">
            <Clock className="w-3.5 h-3.5 text-[#E5C158]" />
            <span className="font-mono tabular-nums">{karachiClock} PKT</span>
          </div>

          {(viewMode === 'slides' || viewMode === 'both') && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                    slideIndex === idx
                      ? 'bg-gradient-to-r from-[#C6A24B] to-[#E5C158] text-[#090E14] shadow-md'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {idx + 1}. {s.title}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(viewMode === 'slides' || viewMode === 'both') && (
            <>
              <button
                type="button"
                onClick={() => setAutoPlay((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  autoPlay
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                }`}
              >
                {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{autoPlay ? t('autoPlayOn') : t('autoPlayOff')}</span>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => goToSlide(slideIndex - 1)}
                  className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label={t('prevSlide')}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => goToSlide(slideIndex + 1)}
                  className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label={t('nextSlide')}
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          <div className="flex items-center rounded-xl bg-slate-100 dark:bg-[#090E14] p-1">
            <button
              type="button"
              onClick={() => setViewMode('both')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                viewMode === 'both'
                  ? 'bg-[#0C3B2E] text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {t('slidesAndAll')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('slides')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                viewMode === 'slides'
                  ? 'bg-[#0C3B2E] text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              {t('slideView')}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#0C3B2E] text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              {t('gridView')}
            </button>
          </div>
        </div>
      </div>

      {/* Colorful 3D KPI Slideshow (active in 'both' & 'slides') */}
      {(viewMode === 'slides' || viewMode === 'both') && (
        <div
          className="perspective-1200 relative overflow-hidden py-1"
          onMouseEnter={() => setIsHoveringSlides(true)}
          onMouseLeave={() => setIsHoveringSlides(false)}
        >
          <AnimatePresence mode="wait" custom={slideDirection}>
            <motion.div
              key={slides[slideIndex].id}
              custom={slideDirection}
              initial={{
                opacity: 0,
                x: slideDirection > 0 ? 70 : -70,
                rotateY: slideDirection > 0 ? 14 : -14,
                scale: 0.96,
              }}
              animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
              exit={{
                opacity: 0,
                x: slideDirection > 0 ? -70 : 70,
                rotateY: slideDirection > 0 ? -14 : 14,
                scale: 0.96,
              }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 preserve-3d"
            >
              {slides[slideIndex].cards.map((card) => renderColorful3DCard(card))}
            </motion.div>
          </AnimatePresence>

          {/* Slide Dots Progress */}
          <div className="mt-4 flex items-center justify-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToSlide(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  slideIndex === idx
                    ? 'w-8 bg-gradient-to-r from-[#0C3B2E] to-[#C6A24B]'
                    : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                }`}
                aria-label={s.title}
              />
            ))}
          </div>
        </div>
      )}

      {/* Compact All 20 Metrics Strip when in Slides + All mode, OR Full 20-Card 3D Grid in Grid mode */}
      {viewMode === 'both' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-4 card-3d-surface">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {t('allMetricsSnapshot')}
            </h3>
            <span className="text-[11px] font-mono text-slate-400">20 / 20</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    if (card.targetNav && onNavigateNav) {
                      if (!card.target || can(card.target, 'view')) onNavigateNav(card.targetNav);
                    } else if (card.target && can(card.target, 'view')) {
                      onNavigate(card.target);
                    }
                  }}
                  className={`group rounded-xl bg-gradient-to-br ${card.gradient} p-3 text-start text-white shadow-sm hover:scale-[1.02] transition cursor-pointer`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-semibold text-white/85 truncate">{card.label}</span>
                    <Icon className="w-3.5 h-3.5 text-white/85 shrink-0" />
                  </div>
                  <p className="mt-1 font-mono text-sm font-extrabold tabular-nums truncate">{card.value}</p>
                  <p className="text-[10px] text-white/75 truncate mt-0.5">{card.sub}</p>
                </button>
              );
            })}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => renderColorful3DCard(card))}
        </div>
      ) : null}

      {/* All Modules Quick Launchpad + Cash & Bank Accounts Live Balances */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {onNavigateNav && (
          <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 card-3d-surface">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3.5">
              {t('quickModulesTitle')}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {quickModules
                .filter((qm) => can(qm.mod, 'view'))
                .map((qm) => {
                  const QIcon = qm.icon;
                  return (
                    <button
                      key={qm.nav}
                      type="button"
                      onClick={() => onNavigateNav(qm.nav)}
                      className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1119] p-3 text-center hover:border-[#C6A24B] hover:bg-white dark:hover:bg-slate-800/60 transition cursor-pointer"
                    >
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${qm.color}`}>
                        <QIcon className="w-4 h-4" />
                      </span>
                      <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 leading-tight line-clamp-1">
                        {t(qm.labelKey)}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        <div className={`${onNavigateNav ? '' : 'xl:col-span-3'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 card-3d-surface`}>
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t('accountsOverviewTitle')}
            </h3>
            <button
              type="button"
              onClick={() => (onNavigateNav ? onNavigateNav('accounts') : onNavigate('accounting'))}
              className="text-xs font-semibold text-[#0C3B2E] dark:text-[#E5C158] hover:underline cursor-pointer"
            >
              {t('nav_accounts')}
            </button>
          </div>
          <div className="space-y-2.5">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1119] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">{acc.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    {acc.type.replace('_', ' ')} {acc.accountNumber ? `· ${acc.accountNumber}` : ''}
                  </p>
                </div>
                <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0 ml-2">
                  {formatPKR(acc.balance, settings.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row (3D Elevated Panels) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Revenue, Profit & Expense Chart */}
        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 card-3d-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {t('chartSalesTitle')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('chartSalesSub')}</p>
            </div>
            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-[#090E14] p-1">
              <button
                type="button"
                onClick={() => setChartMode('daily')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                  chartMode === 'daily'
                    ? 'bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('last10Days')}
              </button>
              <button
                type="button"
                onClick={() => setChartMode('monthly')}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                  chartMode === 'monthly'
                    ? 'bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t('monthly')}
              </button>
            </div>
          </div>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C6A24B" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#C6A24B" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94A3B8" />
                <YAxis tick={{ fontSize: 11 }} stroke="#94A3B8" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Area type="monotone" dataKey="sales" name="Sales (PKR)" stroke="#10B981" fill="url(#salesGrad)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="profit" name="Gross Profit (PKR)" stroke="#C6A24B" fill="url(#profitGrad)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="expenses" name="Expenses (PKR)" stroke="#F43F5E" fill="transparent" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Products Performance */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 card-3d-surface">
          <div className="mb-4">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t('productPerfTitle')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('productPerfSub')}</p>
          </div>
          {productPerfData.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400">
              <p>Complete your first POS sale to view product performance analytics.</p>
              <button
                type="button"
                onClick={() => onNavigate('pos')}
                className="btn-3d mt-3 rounded-xl bg-gradient-to-r from-[#0C3B2E] to-[#145945] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {t('openPos')}
              </button>
            </div>
          ) : (
            <div className="h-72 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={productPerfData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis type="number" tick={{ fontSize: 10 }} stroke="#94A3B8" />
                  <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 10 }} stroke="#94A3B8" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                  />
                  <Bar dataKey="revenue" name="Revenue (PKR)" fill="#10B981" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions + Recent Activities + Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] overflow-hidden card-3d-surface">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-emerald-500/5 via-transparent to-amber-500/5">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t('recentInvoices')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-semibold text-[#0C3B2E] dark:text-[#E5C158] hover:underline cursor-pointer"
            >
              {t('viewAllSales')}
            </button>
          </div>
          {recentSales.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No sales recorded yet. Launch the POS Terminal to create your first invoice.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1520] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Invoice</th>
                    <th className="px-4 py-2.5 font-medium">Customer</th>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {recentSales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 dark:text-white">
                        {s.invoiceNumber}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{s.customerName}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                        {formatDateTimeKarachi(s.occurredAt, settings.timezone)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300 capitalize">
                        {s.paymentStatus} {s.offlineCreated ? '· Offline' : ''}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatPKR(s.grandTotal, settings.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Activities & Low Stock Watch */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] p-5 space-y-5 card-3d-surface">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {t('lowStockWatch')}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-semibold text-[#0C3B2E] dark:text-[#E5C158] hover:underline cursor-pointer"
              >
                {t('short_stock')}
              </button>
            </div>
            {products.filter((p) => p.stockQuantity <= p.minStockAlert).length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">All catalog products are above minimum stock levels.</p>
            ) : (
              <div className="space-y-2">
                {products
                  .filter((p) => p.stockQuantity <= p.minStockAlert)
                  .slice(0, 4)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-amber-300/60 dark:border-amber-900/40 bg-gradient-to-r from-amber-50 to-orange-50/50 dark:from-amber-950/30 dark:to-orange-950/20 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">{p.name}</span>
                      </div>
                      <span className="font-mono font-semibold text-amber-700 dark:text-amber-300 shrink-0 ml-2">
                        {p.stockQuantity} {p.unit}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
              {t('recentActivityLog')}
            </h3>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <RefreshCw className="h-3.5 w-3.5" />
                Staff actions will appear here in real time.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activityLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="text-xs border-b border-slate-100 dark:border-slate-800/70 pb-2 last:border-0 last:pb-0">
                    <p className="font-medium text-slate-800 dark:text-slate-200">
                      {log.action} <span className="text-slate-400">&middot; {log.userName}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{log.details}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
