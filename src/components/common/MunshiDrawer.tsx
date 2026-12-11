import React, { useMemo, useState } from 'react';
import { ArrowRight, MessageSquareText, Send, Sparkles, WifiOff, X } from 'lucide-react';
import { useErp } from '../../context/ErpContext.tsx';
import { runMunshiQuery, type MunshiResponse } from '../../lib/munshiEngine.ts';
import type { NavKey } from '../../types/erp.ts';

interface MunshiDrawerProps {
  onClose: () => void;
  onNavigate: (nav: NavKey) => void;
}

interface ChatTurn {
  id: string;
  query: string;
  response: MunshiResponse;
}

export const MunshiDrawer: React.FC<MunshiDrawerProps> = ({ onClose, onNavigate }) => {
  const {
    products,
    sales,
    purchases,
    customers,
    suppliers,
    expenses,
    bankAccounts,
    cashSessions,
    orderBook,
    settings,
    lang,
    isOnline,
  } = useErp();

  const [input, setInput] = useState('');

  const snapshot = useMemo(
    () => ({
      products,
      sales,
      purchases,
      customers,
      suppliers,
      expenses,
      bankAccounts,
      cashSessions,
      orderBook,
      settings,
    }),
    [products, sales, purchases, customers, suppliers, expenses, bankAccounts, cashSessions, orderBook, settings]
  );

  const [history, setHistory] = useState<ChatTurn[]>(() => [
    {
      id: 'welcome',
      query: lang === 'ur' ? 'آج کا کاروباری خلاصہ' : lang === 'roman' ? 'Aaj ka hisab kitaab' : 'Today business summary',
      response: runMunshiQuery(
        lang === 'ur' ? 'آج کی سیل' : lang === 'roman' ? 'aaj ki sale' : 'today sales',
        snapshot,
        lang
      ),
    },
  ]);

  const quickPrompts =
    lang === 'ur'
      ? ['آج کی فروخت کتنی ہے؟', 'آج کا خالص منافع', 'ادھار / بقایا کتنا ہے؟', 'کم اسٹاک آئٹمز', 'گلہ اور کیش شفٹ']
      : lang === 'roman'
      ? ['Aaj ki sale kitni hui?', 'Aaj ka munafa batao', 'Udhaar kitna baqi hai?', 'Kam stock items dikhao', 'Galla aur shift status']
      : ['Today sales summary', 'What is today net profit?', 'Total customer udhaar', 'Show low stock items', 'Cash drawer status'];

  const submitQuery = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const response = runMunshiQuery(trimmed, snapshot, lang);
    setHistory((prev) => [
      ...prev,
      { id: `${Date.now()}_${Math.random()}`, query: trimmed, response },
    ]);
    setInput('');
  };

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-black/55 backdrop-blur-xs print:hidden">
      <div className="w-full max-w-md bg-white dark:bg-[#101720] h-full flex flex-col border-s border-slate-200 dark:border-slate-800 shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0C3B2E] to-[#145945] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-[#E5C158]/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#E5C158]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold tracking-tight flex items-center gap-2">
                <span>Munshi Business Assistant</span>
              </h2>
              <p className="text-[11px] text-emerald-100/85 truncate flex items-center gap-1.5">
                {!isOnline && <WifiOff className="w-3 h-3 shrink-0 text-[#E5C158]" />}
                <span>
                  {lang === 'ur'
                    ? 'آف لائن بھی 100% فعال · اردو / Roman / English'
                    : lang === 'roman'
                    ? 'Offline bhi 100% kaam karta hai · Urdu / Roman / English'
                    : '100% Offline Ready · English, Roman Urdu & اردو'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Close Munshi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Chips */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1018] flex items-center gap-2 overflow-x-auto shrink-0">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => submitQuery(prompt)}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#131C28] border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#C6A24B] whitespace-nowrap cursor-pointer shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Conversation Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {history.map((turn) => (
            <div key={turn.id} className="space-y-2.5">
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#0C3B2E] text-white px-3.5 py-2 text-xs font-medium shadow-xs">
                  {turn.query}
                </div>
              </div>

              <div className="rounded-2xl rounded-tl-sm bg-slate-50 dark:bg-[#131C28] border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <MessageSquareText className="w-4 h-4 text-[#C6A24B] shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100">{turn.response.answer}</p>
                </div>

                {turn.response.metrics.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {turn.response.metrics.map((m) => (
                      <div
                        key={m.label}
                        className="rounded-xl bg-white dark:bg-[#090E14] border border-slate-200 dark:border-slate-800 p-2"
                      >
                        <p className="text-[10px] text-slate-500 truncate">{m.label}</p>
                        <p
                          className={`text-xs font-bold font-mono tabular-nums mt-0.5 truncate ${
                            m.tone === 'emerald'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : m.tone === 'rose'
                              ? 'text-rose-600 dark:text-rose-400'
                              : m.tone === 'amber'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {m.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {turn.response.followUps.slice(0, 2).map((fu) => (
                      <button
                        key={fu}
                        type="button"
                        onClick={() => submitQuery(fu)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#090E14] border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#C6A24B] cursor-pointer"
                      >
                        {fu}
                      </button>
                    ))}
                  </div>
                  {turn.response.navigateTo && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(turn.response.navigateTo!);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0C3B2E] dark:text-[#E5C158] hover:underline cursor-pointer"
                    >
                      <span>Open Module</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(input);
          }}
          className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101720] flex items-center gap-2 shrink-0 pb-[calc(0.875rem+env(safe-area-inset-bottom))]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === 'ur'
                ? 'پوچھیں: آج کی سیل، منافع، ادھار، اسٹاک...'
                : lang === 'roman'
                ? 'Puchain: aaj ki sale, munafa, udhaar, stock...'
                : 'Ask: today sales, profit, udhaar, low stock...'
            }
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#090E14] px-3.5 py-2.5 text-xs"
          />
          <button
            type="submit"
            className="p-2.5 rounded-xl bg-[#0C3B2E] hover:bg-[#145945] text-white cursor-pointer shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Send query"
          >
            <Send className="w-4 h-4 text-[#E5C158]" />
          </button>
        </form>
      </div>
    </div>
  );
};
