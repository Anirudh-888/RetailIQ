import React from 'react';
import { BookOpen, Users, Package, BarChart3, RotateCcw } from 'lucide-react';
import { t, subT } from '../data/i18n';

const TABS = [
  { id: 'notebook', labelKey: 'tabNotebook', icon: BookOpen },
  { id: 'khata', labelKey: 'tabKhata', icon: Users },
  { id: 'stock', labelKey: 'tabStock', icon: Package },
  { id: 'summary', labelKey: 'tabSummary', icon: BarChart3 },
];

export default function HeaderNav({ activeTab, setActiveTab, lang, setLang, onResetDemo }) {
  return (
    <>
      {/* Sticky Top Header (Desktop & Mobile) */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Left: RetailIQ Logo + Red/Black Ledger Icon */}
          <button
            type="button"
            onClick={() => setActiveTab('notebook')}
            className="flex items-center gap-2.5 text-left focus:outline-none min-h-[44px]"
          >
            <div className="w-10 h-10 rounded-xl bg-[#0A0A0A] flex items-center justify-center relative shadow-sm shrink-0 overflow-hidden">
              {/* Red spine accent on black ledger icon */}
              <div className="absolute left-0 top-0 bottom-0 w-2 bg-[#DC2626]" />
              <BookOpen className="w-5 h-5 text-white ml-1" strokeWidth={2.2} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                  {t('appName', lang)}
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500 leading-none">
                {lang === 'en' ? 'Digital Munim · ಡಿಜಿಟಲ್ ಮುನೀಮ್' : 'ಡಿಜಿಟಲ್ ಮುನೀಮ್ · Digital Munim'}
              </p>
            </div>
          </button>

          {/* Center: Desktop 4-Tab Navigation */}
          <nav className="hidden lg:flex items-center h-full gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative h-full px-4 flex items-center gap-2 transition-colors ${
                    isActive
                      ? 'text-[#0026FF]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2.4 : 2} />
                  <div className="text-left">
                    <div className={`text-sm leading-tight ${isActive ? 'font-bold' : 'font-semibold'}`}>
                      {t(tab.labelKey, lang)}
                    </div>
                    <div className="text-[10px] text-slate-400 leading-tight">
                      {subT(tab.labelKey, lang)}
                    </div>
                  </div>
                  {isActive && (
                    <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t-full bg-[#0026FF]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Segmented Language Toggle + Reset Demo */}
          <div className="flex items-center gap-2">
            <div
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-[#E2E8F0]"
              role="group"
              aria-label="Language toggle"
            >
              <button
                type="button"
                onClick={() => setLang('kn')}
                className={`px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold transition-all ${
                  lang === 'kn'
                    ? 'bg-[#0026FF] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ಕನ್ನಡ
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold transition-all ${
                  lang === 'en'
                    ? 'bg-[#0026FF] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={onResetDemo}
              title={t('resetDemo', lang)}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E2E8F0] text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E2E8F0] shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-4">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative min-h-[56px] py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-[#0026FF]' : 'text-slate-500'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-3 right-3 h-[3px] rounded-b-full bg-[#0026FF]" />
                )}
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                <span className={`text-[11px] leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {t(tab.labelKey, lang)}
                </span>
                <span className="text-[9px] text-slate-400 leading-none truncate max-w-full">
                  {subT(tab.labelKey, lang)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
