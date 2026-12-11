import type {
  BankAccount,
  BusinessSettings,
  CashSession,
  Customer,
  Expense,
  OrderBookEntry,
  Product,
  Purchase,
  Sale,
  Supplier,
} from '../types/erp.ts';
import type { AppLanguage } from './i18n.ts';
import { formatPKR, isSameKarachiDay, isSameKarachiMonth } from '../utils/formatters.ts';

export interface MunshiMetric {
  label: string;
  value: string;
  tone?: 'emerald' | 'amber' | 'rose' | 'slate';
}

export interface MunshiResponse {
  answer: string;
  metrics: MunshiMetric[];
  followUps: string[];
  navigateTo?: 'mart_pos' | 'sales' | 'products' | 'party' | 'expenses' | 'accounts' | 'roznamcha' | 'reports';
}

export interface MunshiSnapshot {
  products: Product[];
  sales: Sale[];
  purchases: Purchase[];
  customers: Customer[];
  suppliers: Supplier[];
  expenses: Expense[];
  bankAccounts: BankAccount[];
  cashSessions: CashSession[];
  orderBook: OrderBookEntry[];
  settings: BusinessSettings;
}

function detectReplyLanguage(query: string, appLang: AppLanguage): AppLanguage {
  if (/[\u0600-\u06FF]/.test(query)) return 'ur';
  if (
    /\b(aaj|kitna|kitni|munafa|fayda|udhaar|khata|baqaya|maal|galla|kharch|kharchay|karobar|bhai|dost|batayen|batao|hisab)\b/i.test(
      query
    )
  ) {
    return 'roman';
  }
  return appLang;
}

export function runMunshiQuery(rawQuery: string, data: MunshiSnapshot, appLang: AppLanguage): MunshiResponse {
  const q = rawQuery.trim().toLowerCase();
  const replyLang = detectReplyLanguage(rawQuery, appLang);
  const curr = data.settings.currency || 'PKR';

  const now = new Date();
  const completedSales = data.sales.filter((s) => s.status === 'completed');
  const todaySalesList = completedSales.filter((s) => isSameKarachiDay(s.occurredAt, now));
  const monthSalesList = completedSales.filter((s) => isSameKarachiMonth(s.occurredAt, now));

  const todayRevenue = todaySalesList.reduce((sum, s) => sum + s.grandTotal, 0);
  const todayCollected = todaySalesList.reduce((sum, s) => sum + s.amountPaid, 0);
  const monthRevenue = monthSalesList.reduce((sum, s) => sum + s.grandTotal, 0);

  const calcCogs = (list: Sale[]) =>
    list.reduce(
      (sum, s) => sum + s.items.reduce((isum, i) => isum + (i.purchasePrice || 0) * i.quantity, 0),
      0
    );

  const todayCogs = calcCogs(todaySalesList);
  const todayExpenses = data.expenses
    .filter((e) => isSameKarachiDay(e.occurredAt, now))
    .reduce((sum, e) => sum + e.amount, 0);
  const monthExpenses = data.expenses
    .filter((e) => isSameKarachiMonth(e.occurredAt, now))
    .reduce((sum, e) => sum + e.amount, 0);

  const todayGrossProfit = todayRevenue - todayCogs;
  const todayNetProfit = todayGrossProfit - todayExpenses;
  const monthGrossProfit = monthRevenue - calcCogs(monthSalesList);
  const monthNetProfit = monthGrossProfit - monthExpenses;

  const totalReceivable = data.customers.reduce((sum, c) => sum + Math.max(0, c.outstandingBalance || 0), 0);
  const totalPayable = data.suppliers.reduce((sum, s) => sum + Math.max(0, s.outstandingBalance || 0), 0);
  const lowStockItems = data.products.filter((p) => p.active !== false && p.stockQuantity <= p.minStockAlert);
  const outOfStockItems = data.products.filter((p) => p.active !== false && p.stockQuantity <= 0);
  const stockValuation = data.products.reduce(
    (sum, p) => sum + Math.max(0, p.stockQuantity) * (p.purchasePrice || 0),
    0
  );
  const openShift = data.cashSessions.find((s) => s.status === 'open');
  const totalCashAndBank = data.bankAccounts.reduce((sum, a) => sum + (a.balance || 0), 0);
  const pendingOrders = data.orderBook.filter((o) => o.status === 'pending' || o.status === 'confirmed');

  // 1. Profit / Munafa
  if (/(profit|margin|munafa|fayda|kamai|منافع|کمائی|نفع)/i.test(q)) {
    const answer =
      replyLang === 'ur'
        ? `آج کی خالص کمائی (اخراجات منہا کر کے) ${formatPKR(todayNetProfit, curr)} ہے، اور اس مہینے کا خالص منافع ${formatPKR(monthNetProfit, curr)} ہے۔`
        : replyLang === 'roman'
        ? `Aaj ka Gross Munafa ${formatPKR(todayGrossProfit, curr)} hai aur kharchay (${formatPKR(todayExpenses, curr)}) nikal kar Net Munafa ${formatPKR(todayNetProfit, curr)} banta hai.`
        : `Today's gross profit is ${formatPKR(todayGrossProfit, curr)} and net profit after ${formatPKR(todayExpenses, curr)} expenses is ${formatPKR(todayNetProfit, curr)}.`;

    return {
      answer,
      metrics: [
        { label: replyLang === 'ur' ? 'آج کا منافع' : 'Today Net Profit', value: formatPKR(todayNetProfit, curr), tone: todayNetProfit >= 0 ? 'emerald' : 'rose' },
        { label: replyLang === 'ur' ? 'ماہانہ خالص منافع' : 'Month Net Profit', value: formatPKR(monthNetProfit, curr), tone: monthNetProfit >= 0 ? 'emerald' : 'rose' },
        { label: replyLang === 'ur' ? 'آج کے اخراجات' : 'Today Expenses', value: formatPKR(todayExpenses, curr), tone: 'amber' },
      ],
      followUps:
        replyLang === 'roman'
          ? ['Aaj ki total sale kya hai?', 'Is mahinay ke kharchay dikhao', 'Top bikne wali items']
          : ['What are today sales?', 'Show monthly expenses', 'Top selling items'],
      navigateTo: 'reports',
    };
  }

  // 2. Udhaar / Khata / Receivables / Payables
  if (/(udhaar|udhar|khata|baqaya|credit|receivable|payable|dena|lena|ادھار|کھاتہ|بقایا|وصولی)/i.test(q)) {
    const topDebtors = [...data.customers]
      .filter((c) => c.outstandingBalance > 0)
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance)
      .slice(0, 3);

    const debtorText =
      topDebtors.length > 0
        ? topDebtors.map((c) => `${c.name} (${formatPKR(c.outstandingBalance, curr)})`).join(', ')
        : replyLang === 'ur'
        ? 'کوئی ادھار باقی نہیں'
        : 'no overdue customers';

    const answer =
      replyLang === 'ur'
        ? `گاہکوں سے کل وصولی (ادھار) ${formatPKR(totalReceivable, curr)} ہے اور سپلائرز کو واجب الادا ${formatPKR(totalPayable, curr)} ہے۔ نمایاں کھاتہ: ${debtorText}۔`
        : replyLang === 'roman'
        ? `Customers par kul Udhaar ${formatPKR(totalReceivable, curr)} banta hai aur Suppliers ko ${formatPKR(totalPayable, curr)} denay hain. Sab se zyada baqaya: ${debtorText}.`
        : `Total customer receivables stand at ${formatPKR(totalReceivable, curr)} and supplier payables are ${formatPKR(totalPayable, curr)}. Top balances: ${debtorText}.`;

    return {
      answer,
      metrics: [
        { label: replyLang === 'ur' ? 'وصول طلب ادھار' : 'Receivable (Lena)', value: formatPKR(totalReceivable, curr), tone: 'amber' },
        { label: replyLang === 'ur' ? 'واجب الادا' : 'Payable (Dena)', value: formatPKR(totalPayable, curr), tone: 'rose' },
        { label: replyLang === 'ur' ? 'ادھار والے گاہک' : 'Credit Accounts', value: `${data.customers.filter((c) => c.outstandingBalance > 0).length}`, tone: 'slate' },
      ],
      followUps:
        replyLang === 'roman'
          ? ['Aaj ki sale kitni hui?', 'Galla / Cash kitna hai?', 'Low stock dikhao']
          : ['Today sales summary', 'Cash drawer status', 'Low stock alerts'],
      navigateTo: 'party',
    };
  }

  // 3. Stock / Inventory / Maal
  if (/(stock|inventory|low|empty|out|maal|expiry|expire|اسٹاک|مال|ختم)/i.test(q)) {
    const previewNames = lowStockItems
      .slice(0, 4)
      .map((p) => `${p.name} (${p.stockQuantity} ${p.unit})`)
      .join(', ');

    const answer =
      lowStockItems.length === 0
        ? replyLang === 'ur'
          ? `ماشاءاللہ تمام ${data.products.length} مصنوعات مناسب مقدار میں موجود ہیں اور کوئی کم اسٹاک الرٹ نہیں ہے۔`
          : replyLang === 'roman'
          ? `Sab ${data.products.length} items ka stock mukammal hai, koi item kam nahi hai. Kul maal ki qeemat ${formatPKR(stockValuation, curr)} hai.`
          : `All ${data.products.length} active products are well stocked with zero low-stock alerts. Total valuation is ${formatPKR(stockValuation, curr)}.`
        : replyLang === 'ur'
        ? `${lowStockItems.length} آئٹمز کا اسٹاک کم ہے (جن میں ${outOfStockItems.length} بالکل ختم ہیں): ${previewNames}۔`
        : replyLang === 'roman'
        ? `${lowStockItems.length} items ka stock kam hai (${outOfStockItems.length} bilkul khatam): ${previewNames}.`
        : `${lowStockItems.length} items are at or below minimum stock (${outOfStockItems.length} out of stock): ${previewNames}.`;

    return {
      answer,
      metrics: [
        { label: replyLang === 'ur' ? 'کل مصنوعات' : 'Active SKUs', value: `${data.products.length}`, tone: 'slate' },
        { label: replyLang === 'ur' ? 'کم اسٹاک' : 'Low Stock Items', value: `${lowStockItems.length}`, tone: lowStockItems.length > 0 ? 'amber' : 'emerald' },
        { label: replyLang === 'ur' ? 'اسٹاک مالیت' : 'Stock Value', value: formatPKR(stockValuation, curr), tone: 'emerald' },
      ],
      followUps:
        replyLang === 'roman'
          ? ['Top bikne wali items batao', 'Udhaar kitna banta hai?', 'Aaj ka munafa']
          : ['Top selling products', 'Customer credit due', 'Today profit'],
      navigateTo: 'products',
    };
  }

  // 4. Cash Drawer / Shift / Galla / Bank
  if (/(cash|drawer|shift|galla|bank|wallet|easypaisa|jazzcash|raast|کیش|گلہ|شفٹ|بینک)/i.test(q)) {
    const answer = openShift
      ? replyLang === 'ur'
        ? `موجودہ شفٹ کھلی ہے (${openShift.cashierName})۔ متوقع کیش گلہ ${formatPKR(openShift.expectedClosing, curr)} ہے اور تمام بینک/کیش اکاؤنٹس میں ${formatPKR(totalCashAndBank, curr)} موجود ہیں۔`
        : replyLang === 'roman'
        ? `Abhi ${openShift.cashierName} ki shift khuli hai. Galla mein expected cash ${formatPKR(openShift.expectedClosing, curr)} hai, aur tamam accounts ka kul balance ${formatPKR(totalCashAndBank, curr)} hai.`
        : `Cash shift is currently OPEN (${openShift.cashierName}). Expected cash in drawer is ${formatPKR(openShift.expectedClosing, curr)}, and combined Cash & Bank balance is ${formatPKR(totalCashAndBank, curr)}.`
      : replyLang === 'ur'
      ? `اس وقت کوئی کیش شفٹ کھلی نہیں ہے۔ تمام کیش و بینک اکاؤنٹس کا مجموعی بیلنس ${formatPKR(totalCashAndBank, curr)} ہے۔`
      : replyLang === 'roman'
      ? `Is waqt koi shift open nahi hai. Header se "Open Shift" dabayein. Kul Cash & Bank balance ${formatPKR(totalCashAndBank, curr)} hai.`
      : `No cash drawer shift is currently open. Combined Cash & Bank treasury balance is ${formatPKR(totalCashAndBank, curr)}.`;

    return {
      answer,
      metrics: [
        {
          label: replyLang === 'ur' ? 'گلہ / متوقع کیش' : openShift ? 'Shift Expected Cash' : 'Shift Status',
          value: openShift ? formatPKR(openShift.expectedClosing, curr) : 'Closed',
          tone: openShift ? 'emerald' : 'amber',
        },
        { label: replyLang === 'ur' ? 'کل کیش اور بینک' : 'Total Treasury', value: formatPKR(totalCashAndBank, curr), tone: 'emerald' },
        { label: replyLang === 'ur' ? 'آج کی نقد وصولی' : 'Today Collected', value: formatPKR(todayCollected, curr), tone: 'slate' },
      ],
      followUps:
        replyLang === 'roman'
          ? ['Aaj ki sale kitni hui?', 'Aaj ke kharchay kitne hue?', 'Udhaar kitna lena hai?']
          : ['Today sales total', 'Today expenses', 'Customer udhaar'],
      navigateTo: 'accounts',
    };
  }

  // 5. Expenses
  if (/(expense|kharch|bill|kiraya|bijli|salary|اخراجات|خرچ|بل)/i.test(q)) {
    const answer =
      replyLang === 'ur'
        ? `آج کے کل اخراجات ${formatPKR(todayExpenses, curr)} اور اس مہینے کے مجموعی اخراجات ${formatPKR(monthExpenses, curr)} ہیں۔`
        : replyLang === 'roman'
        ? `Aaj ke kul kharchay ${formatPKR(todayExpenses, curr)} hain aur is mahinay ab tak ${formatPKR(monthExpenses, curr)} kharch ho chukay hain.`
        : `Today's recorded operating expenses are ${formatPKR(todayExpenses, curr)}, bringing this month's total expenses to ${formatPKR(monthExpenses, curr)}.`;

    return {
      answer,
      metrics: [
        { label: replyLang === 'ur' ? 'آج کے اخراجات' : 'Today Expenses', value: formatPKR(todayExpenses, curr), tone: 'amber' },
        { label: replyLang === 'ur' ? 'ماہانہ اخراجات' : 'Month Expenses', value: formatPKR(monthExpenses, curr), tone: 'rose' },
        { label: replyLang === 'ur' ? 'ماہانہ خالص منافع' : 'Month Net Profit', value: formatPKR(monthNetProfit, curr), tone: monthNetProfit >= 0 ? 'emerald' : 'rose' },
      ],
      followUps:
        replyLang === 'roman'
          ? ['Aaj ka munafa kya hai?', 'Aaj ki sale', 'Galla balance']
          : ['What is net profit?', 'Today sales', 'Cash drawer status'],
      navigateTo: 'expenses',
    };
  }

  // 6. Top selling products
  if (/(top|best|popular|fast|ziyada|zyada|bikne|مشہور|زیادہ)/i.test(q)) {
    const perf = new Map<string, { name: string; qty: number; rev: number }>();
    for (const s of monthSalesList) {
      for (const item of s.items) {
        const cur = perf.get(item.productId) ?? { name: item.productName, qty: 0, rev: 0 };
        cur.qty += item.quantity;
        cur.rev += item.lineTotal;
        perf.set(item.productId, cur);
      }
    }
    const top3 = Array.from(perf.values()).sort((a, b) => b.rev - a.rev).slice(0, 3);

    const answer =
      top3.length === 0
        ? replyLang === 'ur'
          ? 'اس مہینے ابھی تک کوئی فروخت ریکارڈ نہیں ہوئی، پی او ایس سے پہلی رسید بنائیں۔'
          : replyLang === 'roman'
          ? 'Is mahinay abhi tak koi sale record nahi hui. Mart POS se pehla bill banayein.'
          : 'No sales recorded yet this month. Complete a sale in Mart POS to track top movers.'
        : replyLang === 'ur'
        ? `اس مہینے کی سب سے زیادہ فروخت ہونے والی مصنوعات: ${top3.map((x, i) => `${i + 1}. ${x.name} (${x.qty} یونٹ / ${formatPKR(x.rev, curr)})`).join(' ، ')}۔`
        : replyLang === 'roman'
        ? `Is mahinay sab se zyada bikne wali items: ${top3.map((x, i) => `${i + 1}) ${x.name} (${x.qty} qty — ${formatPKR(x.rev, curr)})`).join(', ')}.`
        : `Top selling products this month: ${top3.map((x, i) => `${i + 1}. ${x.name} (${x.qty} sold · ${formatPKR(x.rev, curr)})`).join(' | ')}.`;

    return {
      answer,
      metrics: top3.map((item) => ({
        label: item.name.slice(0, 22),
        value: formatPKR(item.rev, curr),
        tone: 'emerald' as const,
      })),
      followUps:
        replyLang === 'roman'
          ? ['Kam stock wali items dikhao', 'Aaj ki total sale', 'Udhaar balance']
          : ['Low stock items', 'Today sales summary', 'Customer credit'],
      navigateTo: 'sales',
    };
  }

  // 7. Default / Today's Sales & Overall Business Pulse
  const answer =
    replyLang === 'ur'
      ? `آج کل ${todaySalesList.length} بل بنے جن کی مجموعی فروخت ${formatPKR(todayRevenue, curr)} ہے (نقد وصولی ${formatPKR(todayCollected, curr)})۔ زیرِ التواء آرڈرز: ${pendingOrders.length}۔`
      : replyLang === 'roman'
      ? `Aaj ${todaySalesList.length} bills banay hain jin ki kul sale ${formatPKR(todayRevenue, curr)} hai (${formatPKR(todayCollected, curr)} wasool ho chukay). Is mahinay ki kul sale ${formatPKR(monthRevenue, curr)} hai.`
      : `Today's billing stands at ${formatPKR(todayRevenue, curr)} across ${todaySalesList.length} invoice(s), with ${formatPKR(todayCollected, curr)} collected. Month-to-date sales are ${formatPKR(monthRevenue, curr)}.`;

  return {
    answer,
    metrics: [
      { label: replyLang === 'ur' ? 'آج کی فروخت' : "Today's Sales", value: formatPKR(todayRevenue, curr), tone: 'emerald' },
      { label: replyLang === 'ur' ? 'ماہانہ فروخت' : 'Monthly Sales', value: formatPKR(monthRevenue, curr), tone: 'slate' },
      { label: replyLang === 'ur' ? 'کم اسٹاک آئٹمز' : 'Low Stock Alerts', value: `${lowStockItems.length}`, tone: lowStockItems.length > 0 ? 'amber' : 'emerald' },
    ],
    followUps:
      replyLang === 'roman'
        ? ['Aaj ka munafa kitna hai?', 'Udhaar / Khata kitna baqi hai?', 'Galla aur shift status', 'Low stock items batao']
        : ['What is today net profit?', 'How much udhaar is receivable?', 'Check cash shift status', 'Show low stock items'],
    navigateTo: 'sales',
  };
}
