import React from 'react';
import { t } from '../data/i18n';

export default function FooterBar({ lang }) {
  return (
    <footer className="mt-10 border-t border-[#E2E8F0] bg-white py-5 px-4">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-slate-900">RetailIQ</span>
          <span className="text-slate-300">|</span>
          <span>{t('footerPrivacyEn', lang)}</span>
        </div>
        <div className="text-slate-500 font-medium">{t('footerPrivacyKn', lang)}</div>
      </div>
    </footer>
  );
}
