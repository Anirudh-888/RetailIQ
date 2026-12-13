import React from 'react';
import { Volume2, Square, ArrowRight } from 'lucide-react';
import { t, subT } from '../data/i18n';
import { formatINR } from '../utils/storeLogic';

export default function DaySummaryTab({
  lang,
  metrics,
  debriefScript,
  isSpeaking,
  onListenDebrief,
  onStopSpeaking,
  onGoKhata,
  onGoStock,
}) {
  const topUrgentNames = metrics.lowStockItems
    .slice(0, 3)
    .map((i) => (lang === 'kn' ? i.nameKn : i.nameEn))
    .join(', ');

  const topOverdueNames = metrics.topOverdueCustomers
    .slice(0, 2)
    .map((c) => `${lang === 'kn' ? c.nameKn : c.name} (${formatINR(c.due)})`)
    .join(', ');

  const lines =
    lang === 'kn'
      ? [
          `ಇಂದಿನ ಮಾರಾಟ: ${formatINR(metrics.todaySales)} (ನಗದು ${formatINR(metrics.cashSales)} · ಯುಪಿಐ ${formatINR(metrics.upiSales)})`,
          `ಇಂದು ನೀಡಿದ ಖಾತಾ ಉಧಾರ: ${formatINR(metrics.khataCreditToday)} | ವಸೂಲಿ: ${formatINR(metrics.khataCollectedToday)}`,
          `ಪ್ರಮುಖ ಖಾತಾ ನೆನಪುಗಳು: ${topOverdueNames || 'ಯಾವುದೂ ಇಲ್ಲ'}`,
          `ತುರ್ತು ಮರುಪೂರಣ (${metrics.lowStockCount} ವಸ್ತುಗಳು): ${topUrgentNames || 'ಎಲ್ಲವೂ ಉತ್ತಮ'}`,
          `ಅಂದಾಜು ಲಾಭ ಮತ್ತು ಮಾರ್ಜಿನ್: ${formatINR(metrics.todayProfit)} (${metrics.marginPct}%)`,
        ]
      : [
          `Today's sales total: ${formatINR(metrics.todaySales)} (Cash ${formatINR(metrics.cashSales)} · UPI ${formatINR(metrics.upiSales)})`,
          `Khata credit given today: ${formatINR(metrics.khataCreditToday)} | Collected: ${formatINR(metrics.khataCollectedToday)}`,
          `Top Khata reminders: ${topOverdueNames || 'None pending'}`,
          `Urgent restocks (${metrics.lowStockCount} items): ${topUrgentNames || 'All healthy'}`,
          `Estimated profit & margin: ${formatINR(metrics.todayProfit)} (${metrics.marginPct}%)`,
        ];

  return (
    <div className="space-y-6">
      {/* Top "Your partner says" Card */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {t('yourPartnerSays', lang)}
            </h1>
            <p className="text-xs text-slate-500">
              {subT('yourPartnerSays', lang)} · {t('dailyBriefing', lang)}
            </p>
          </div>

          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onListenDebrief}
            className={`min-h-[44px] px-5 py-2 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition-colors ${
              isSpeaking
                ? 'bg-[#0A0A0A] text-white'
                : 'bg-[#0026FF] hover:bg-blue-700 text-white'
            }`}
          >
            {isSpeaking ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{t('stop', lang)}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>{t('listen', lang)}</span>
                <span className="opacity-80">/ {subT('listen', lang)}</span>
              </>
            )}
          </button>
        </div>

        {/* Crisp Line-by-Line Daily Briefing */}
        <ul className="space-y-2.5 bg-[#F8F9FA] border border-[#E2E8F0] rounded-xl p-4">
          {lines.map((line, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-800">
              <span className="w-2 h-2 rounded-full bg-[#0026FF] mt-1.5 shrink-0" />
              <span className="font-medium leading-relaxed">{line}</span>
            </li>
          ))}
        </ul>

        {/* Spoken-Script Paragraph Below */}
        <div className="pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            {t('spokenBriefingScript', lang)}
          </span>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed italic">
            “{debriefScript}”
          </p>
        </div>
      </div>

      {/* 2x2 Responsive KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Today's Sales */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
          <div className="text-sm font-bold text-slate-900">{t('todaysSales', lang)}</div>
          <div className="text-[11px] text-slate-400">{subT('todaysSales', lang)}</div>
          <div className="text-3xl font-extrabold text-slate-900 mt-3">
            {formatINR(metrics.todaySales)}
          </div>
          <div className="mt-3 flex items-center gap-4 text-xs font-semibold text-slate-600">
            <span>
              {t('cash', lang)}: <strong className="text-[#0026FF]">{formatINR(metrics.cashSales)}</strong>
            </span>
            <span>
              {t('upi', lang)}: <strong className="text-sky-600">{formatINR(metrics.upiSales)}</strong>
            </span>
          </div>
        </div>

        {/* 2. Khata Due */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">{t('khataDue', lang)}</div>
                <div className="text-[11px] text-slate-400">{subT('khataDue', lang)}</div>
              </div>
              <button
                type="button"
                onClick={onGoKhata}
                className="min-h-[36px] px-2.5 text-xs font-bold text-[#0026FF] hover:underline inline-flex items-center gap-1"
              >
                <span>{t('allKhata', lang).replace(' →', '')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-3xl font-extrabold text-[#D97706] mt-3">
              {formatINR(metrics.totalKhataDue)}
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            {topOverdueNames}
          </p>
        </div>

        {/* 3. Low Stock */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">{t('lowStockRestock', lang)}</div>
                <div className="text-[11px] text-slate-400">{subT('lowStockRestock', lang)}</div>
              </div>
              <button
                type="button"
                onClick={onGoStock}
                className="min-h-[36px] px-2.5 text-xs font-bold text-[#0026FF] hover:underline inline-flex items-center gap-1"
              >
                <span>{t('allStock', lang).replace(' →', '')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-3xl font-extrabold text-[#DC2626] mt-3">
              {metrics.lowStockCount}
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            {topUrgentNames || t('healthy', lang)}
          </p>
        </div>

        {/* 4. Profit and Margin */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
          <div className="text-sm font-bold text-slate-900">{t('profitAndMargin', lang)}</div>
          <div className="text-[11px] text-slate-400">{subT('profitAndMargin', lang)}</div>
          <div className="flex items-center gap-3 mt-3">
            <span className="text-3xl font-extrabold text-[#16A34A]">
              {formatINR(metrics.todayProfit)}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-[#16A34A] border border-emerald-200">
              {metrics.marginPct}% · {t('good', lang)}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden mt-4">
            <div
              className="h-full rounded-full bg-[#16A34A] transition-all duration-300"
              style={{ width: `${Math.min(100, metrics.marginPct)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
