import React from 'react';
import { Volume2, Sparkles } from 'lucide-react';
import DigitalMunimCard from './DigitalMunimCard';
import ManualEntryPad from './ManualEntryPad';
import ActionGrid from './ActionGrid';
import { t, subT } from '../data/i18n';
import { formatINR } from '../utils/storeLogic';

function ExplainButton({ lang, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E2E8F0] hover:border-[#0026FF] hover:bg-[#0026FF]/5 text-xs font-bold text-[#0026FF] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
    >
      <Volume2 className="w-4 h-4 shrink-0" />
      <span>{t('explainThis', lang)}</span>
      <span className="text-slate-400 font-medium truncate">· {subT('explainThis', lang)}</span>
    </button>
  );
}

// Positioned cleanly above top-right border so showing/hiding it NEVER changes card width or height
function ExplainingBadge({ lang, visible }) {
  if (!visible) return null;
  return (
    <span className="absolute -top-2.5 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0026FF] text-white shadow-sm whitespace-nowrap">
      <Sparkles className="w-3 h-3" />
      {t('munimExplaining', lang)}
    </span>
  );
}

export default function NotebookTab({
  lang,
  metrics,
  state,
  highlightedCard,
  speechProps,
  onExplainCard,
  onSampleSale,
  onSampleKhata,
  onLowStockQuery,
  onDayDebrief,
  onTextCommand,
  onSaveEntry,
  onGoKhata,
  onGoStock,
}) {
  const scrollToManual = () => {
    const el = document.getElementById('manual-entry-pad');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const getModeLabel = (mode) => {
    const map = {
      cash_sale: 'modeCashSale',
      upi_sale: 'modeUpiSale',
      khata_credit: 'modeKhataCredit',
      khata_payment: 'modeKhataPayment',
      stock_in: 'modeStockIn',
    };
    return t(map[mode] || 'modeCashSale', lang);
  };

  // Recently added zero-due customers (so voice-created customers like "Anirudh" show visibly right away)
  const recentZeroDueCustomer = state.customers.find(
    (c) => c.due === 0 && c.id.startsWith('cust-') && c.id.length > 8
  );

  const SalesCard = (
    <div
      className={`relative bg-white rounded-2xl p-4 sm:p-5 transition-colors min-w-0 ${
        highlightedCard === 'sales'
          ? 'border-2 border-[#0026FF] ring-4 ring-[#0026FF]/10'
          : 'border border-[#E2E8F0]'
      }`}
    >
      <ExplainingBadge lang={lang} visible={highlightedCard === 'sales'} />

      <div>
        <h3 className="text-sm font-bold text-slate-900 truncate">{t('todaysSales', lang)}</h3>
        <p className="text-[11px] text-slate-400 truncate">{subT('todaysSales', lang)}</p>
      </div>

      <div className="text-3xl font-extrabold text-slate-900 mt-2.5 tracking-tight">
        {formatINR(metrics.todaySales)}
      </div>

      {/* Cash & UPI Horizontal Progress Bars */}
      <div className="mt-4 space-y-2.5">
        <div>
          <div className="flex items-center justify-between text-xs mb-1 gap-2">
            <span className="font-semibold text-slate-700 truncate">
              {t('cash', lang)} <span className="text-slate-400 font-normal">· {subT('cash', lang)}</span>
            </span>
            <span className="font-bold text-slate-900 shrink-0">{formatINR(metrics.cashSales)}</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0026FF] transition-all duration-300"
              style={{ width: `${metrics.cashPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1 gap-2">
            <span className="font-semibold text-slate-700 truncate">
              {t('upi', lang)} <span className="text-slate-400 font-normal">· {subT('upi', lang)}</span>
            </span>
            <span className="font-bold text-slate-900 shrink-0">{formatINR(metrics.upiSales)}</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{ width: `${metrics.upiPct}%` }}
            />
          </div>
        </div>
      </div>

      <ExplainButton lang={lang} onClick={() => onExplainCard('sales')} />
    </div>
  );

  const KhataCard = (
    <div
      className={`relative bg-white rounded-2xl p-4 sm:p-5 transition-colors min-w-0 ${
        highlightedCard === 'khata'
          ? 'border-2 border-[#0026FF] ring-4 ring-[#0026FF]/10'
          : 'border border-[#E2E8F0]'
      }`}
    >
      <ExplainingBadge lang={lang} visible={highlightedCard === 'khata'} />

      <div>
        <h3 className="text-sm font-bold text-slate-900 truncate">{t('khataDue', lang)}</h3>
        <p className="text-[11px] text-slate-400 truncate">{subT('khataDue', lang)}</p>
      </div>

      <div className="flex items-baseline justify-between gap-2 mt-2.5">
        <span className="text-3xl font-extrabold text-[#D97706] tracking-tight">
          {formatINR(metrics.totalKhataDue)}
        </span>
        <button
          type="button"
          onClick={onGoKhata}
          className="text-xs font-bold text-[#0026FF] hover:underline shrink-0 whitespace-nowrap"
        >
          {t('allKhata', lang)}
        </button>
      </div>

      {/* Show newly added zero-due customer banner if one was just created via voice */}
      {recentZeroDueCustomer && (
        <button
          type="button"
          onClick={onGoKhata}
          className="mt-2.5 w-full px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-left flex items-center justify-between gap-2 text-[11px]"
        >
          <span className="font-bold text-[#0026FF] truncate">
            + {recentZeroDueCustomer.name} ({t('settled', lang)})
          </span>
          <span className="font-bold text-slate-700 shrink-0">₹0</span>
        </button>
      )}

      {/* Top 4 Overdue Customers */}
      <div className="mt-3 divide-y divide-slate-100">
        {metrics.topOverdueCustomers.map((c) => (
          <div key={c.id} className="py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 truncate">
                {lang === 'kn' ? c.nameKn : c.name}
              </div>
              <div className="text-[11px] text-slate-400 font-medium truncate">{c.phone}</div>
            </div>
            <div className="text-xs font-extrabold text-[#DC2626] shrink-0">
              {formatINR(c.due)}
            </div>
          </div>
        ))}
      </div>

      <ExplainButton lang={lang} onClick={() => onExplainCard('khata')} />
    </div>
  );

  const LowStockCard = (
    <div
      className={`relative bg-white rounded-2xl p-4 sm:p-5 transition-colors min-w-0 ${
        highlightedCard === 'stock'
          ? 'border-2 border-[#0026FF] ring-4 ring-[#0026FF]/10'
          : 'border border-[#E2E8F0]'
      }`}
    >
      <ExplainingBadge lang={lang} visible={highlightedCard === 'stock'} />

      <div>
        <h3 className="text-sm font-bold text-slate-900 truncate">{t('lowStockRestock', lang)}</h3>
        <p className="text-[11px] text-slate-400 truncate">{subT('lowStockRestock', lang)}</p>
      </div>

      <div className="flex items-baseline justify-between gap-2 mt-2.5">
        <span className="text-3xl font-extrabold text-[#DC2626] tracking-tight">
          {metrics.lowStockCount}
        </span>
        <button
          type="button"
          onClick={onGoStock}
          className="text-xs font-bold text-[#0026FF] hover:underline shrink-0 whitespace-nowrap"
        >
          {t('allStock', lang)}
        </button>
      </div>

      <div className="mt-3.5 divide-y divide-slate-100">
        {metrics.lowStockItems.slice(0, 5).map((item) => {
          const isUrgent = item.status === 'urgent';
          return (
            <div key={item.id} className="py-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 truncate min-w-0">
                {lang === 'kn' ? item.nameKn : item.nameEn}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-bold text-slate-700 whitespace-nowrap">
                  {item.qty} {lang === 'kn' ? item.unitKn : item.unitEn}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                    isUrgent
                      ? 'bg-red-50 text-[#DC2626] border border-red-200'
                      : 'bg-amber-50 text-[#D97706] border border-amber-200'
                  }`}
                >
                  {isUrgent ? t('urgent', lang) : t('low', lang)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <ExplainButton lang={lang} onClick={() => onExplainCard('stock')} />
    </div>
  );

  const ProfitCard = (
    <div
      className={`relative bg-white rounded-2xl p-4 sm:p-5 transition-colors min-w-0 ${
        highlightedCard === 'profit'
          ? 'border-2 border-[#0026FF] ring-4 ring-[#0026FF]/10'
          : 'border border-[#E2E8F0]'
      }`}
    >
      <ExplainingBadge lang={lang} visible={highlightedCard === 'profit'} />

      <div>
        <h3 className="text-sm font-bold text-slate-900 truncate">{t('profitAndMargin', lang)}</h3>
        <p className="text-[11px] text-slate-400 truncate">{subT('profitAndMargin', lang)}</p>
      </div>

      <div className="flex items-center justify-between gap-2 mt-2.5">
        <span className="text-3xl font-extrabold text-[#16A34A] tracking-tight">
          {formatINR(metrics.todayProfit)}
        </span>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#16A34A] border border-emerald-200 whitespace-nowrap shrink-0">
          {metrics.marginPct}% · {t('good', lang)}
        </span>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs mb-1 gap-2">
          <span className="font-semibold text-slate-700 truncate">
            {t('margin', lang)} <span className="text-slate-400 font-normal">· {subT('margin', lang)}</span>
          </span>
          <span className="font-bold text-[#16A34A] shrink-0">{metrics.marginPct}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
            style={{ width: `${Math.min(100, metrics.marginPct)}%` }}
          />
        </div>
      </div>

      <ExplainButton lang={lang} onClick={() => onExplainCard('profit')} />
    </div>
  );

  const partnerBrief =
    lang === 'kn'
      ? `ಇಂದು ${formatINR(metrics.todaySales)} ಮಾರಾಟವಾಗಿದೆ (ನಗದು ${formatINR(metrics.cashSales)}, ಯುಪಿಐ ${formatINR(metrics.upiSales)}). ಲಾಭ ${formatINR(metrics.todayProfit)} ಮತ್ತು ${metrics.lowStockCount} ವಸ್ತುಗಳ ಸ್ಟಾಕ್ ಕಡಿಮೆಯಿದೆ.`
      : `Today's sales stand at ${formatINR(metrics.todaySales)} (${formatINR(metrics.cashSales)} Cash, ${formatINR(metrics.upiSales)} UPI). Estimated profit is ${formatINR(metrics.todayProfit)}, and ${metrics.lowStockCount} items need restocking.`;

  return (
    <div className="space-y-6">
      {/* Fixed-ratio 3-col grid on Desktop (minmax(0, ...) guarantees no text or badge ever changes column width) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,28fr)_minmax(0,40fr)_minmax(0,32fr)] gap-5 items-stretch">
        {/* Left Column on Desktop (Order 2 on Mobile) */}
        <div className="order-2 lg:order-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          {SalesCard}
          {KhataCard}
        </div>

        {/* Center Column on Desktop (Order 1 on Mobile for immediate tap-to-speak) */}
        <div className="order-1 lg:order-2 min-w-0">
          <DigitalMunimCard
            lang={lang}
            speechText={speechProps.speechText}
            isSpeaking={speechProps.isSpeaking}
            isLoadingVoice={speechProps.isLoadingVoice}
            isListening={speechProps.isListening}
            isProcessingSpeech={speechProps.isProcessingSpeech}
            micLevel={speechProps.micLevel}
            activeWordCharIndex={speechProps.activeWordCharIndex}
            customAvatar={speechProps.customAvatar}
            onUploadAvatar={speechProps.onUploadAvatar}
            onResetAvatar={speechProps.onResetAvatar}
            isQrFlipped={speechProps.isQrFlipped}
            onToggleQrFlip={speechProps.onToggleQrFlip}
            shopUpi={speechProps.shopUpi}
            onUpdateShopUpi={speechProps.onUpdateShopUpi}
            onTapSpeak={speechProps.onTapSpeak}
            onListenToggle={speechProps.onListenToggle}
            onPlayAgain={speechProps.onPlayAgain}
            onSampleSale={onSampleSale}
            onSampleKhata={onSampleKhata}
            onLowStockQuery={onLowStockQuery}
            onDayDebrief={onDayDebrief}
            onScrollToManual={scrollToManual}
            onTextCommand={onTextCommand}
          />
        </div>

        {/* Right Column on Desktop (Order 3 on Mobile) */}
        <div className="order-3 min-w-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
          {LowStockCard}
          {ProfitCard}
        </div>
      </div>

      {/* Below the Fold 1: Manual Entry Pad */}
      <ManualEntryPad
        lang={lang}
        stock={state.stock}
        customers={state.customers}
        onSaveEntry={onSaveEntry}
      />

      {/* Below the Fold 2: Today in the notebook */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-6 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {t('todayInNotebook', lang)}
          </h2>
          <p className="text-xs text-slate-500">{subT('todayInNotebook', lang)}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Chronological Entries List */}
          <div className="lg:col-span-7 divide-y divide-slate-100 border border-[#E2E8F0] rounded-xl px-4">
            {state.entries.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">{t('noEntriesYet', lang)}</p>
            ) : (
              state.entries.slice(0, 12).map((entry) => {
                const detail =
                  lang === 'kn' ? entry.itemNameKn || entry.customerName : entry.itemNameEn || entry.customerName;
                return (
                  <div
                    key={entry.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900">{getModeLabel(entry.mode)}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="font-extrabold text-slate-900">{formatINR(entry.amount)}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="text-slate-500">{entry.timeLabel}</span>
                      {detail && (
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {detail} {entry.qty > 0 && entry.itemId ? `× ${entry.qty}` : ''}
                        </div>
                      )}
                    </div>
                    {entry.mode === 'khata_credit' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-[#D97706] border border-amber-200 shrink-0">
                        {t('khataDue', lang)}
                      </span>
                    )}
                    {entry.mode === 'khata_payment' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-[#16A34A] border border-emerald-200 shrink-0">
                        {t('good', lang)}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Your Partner Says Summary Box */}
          <div className="lg:col-span-5 bg-[#F8F9FA] border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{t('yourPartnerSays', lang)}</h3>
                  <p className="text-[11px] text-slate-400">{subT('yourPartnerSays', lang)}</p>
                </div>
                <button
                  type="button"
                  onClick={onDayDebrief}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-[#0026FF] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{t('listen', lang)}</span>
                  <span className="opacity-75 text-[10px]">/ {subT('listen', lang)}</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{partnerBrief}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Below the Fold 3: What to do next */}
      <ActionGrid
        lang={lang}
        actionCards={metrics.actionCards}
        onJumpToStock={() => onGoStock()}
      />
    </div>
  );
}
