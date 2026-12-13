import React from 'react';
import { AlertCircle, Clock, Lightbulb } from 'lucide-react';
import { t, subT } from '../data/i18n';

export default function ActionGrid({ lang, actionCards, onJumpToStock }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {t('whatToDoNext', lang)}
          </h2>
          <p className="text-xs text-slate-500">{subT('whatToDoNext', lang)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {actionCards.map((card) => {
          let badgeClasses = 'bg-slate-100 text-slate-700 border-slate-200';
          let Icon = Lightbulb;
          let iconColor = 'text-slate-500';

          if (card.badgeType === 'urgent') {
            badgeClasses = 'bg-red-50 text-[#DC2626] border-red-200';
            Icon = AlertCircle;
            iconColor = 'text-[#DC2626]';
          } else if (card.badgeType === 'soon') {
            badgeClasses = 'bg-amber-50 text-[#D97706] border-amber-200';
            Icon = Clock;
            iconColor = 'text-[#D97706]';
          }

          return (
            <div
              key={card.id}
              onClick={() => card.itemId && onJumpToStock && onJumpToStock(card.itemId)}
              className={`bg-white border border-[#E2E8F0] rounded-2xl p-4 flex items-start gap-3.5 transition-all ${
                card.itemId && onJumpToStock ? 'cursor-pointer hover:border-[#0026FF]/40' : ''
              }`}
            >
              <div className="mt-0.5 shrink-0">
                <Icon className={`w-5 h-5 ${iconColor}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${badgeClasses}`}
                  >
                    {lang === 'kn' ? card.badgeKn : card.badgeEn}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === 'kn' ? card.titleKn : card.titleEn}
                  </h3>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                  {lang === 'kn' ? card.descKn : card.descEn}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
