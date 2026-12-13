import React, { useState } from 'react';
import { Pencil, X, Check } from 'lucide-react';
import ActionGrid from './ActionGrid';
import { t, subT } from '../data/i18n';
import { getItemMarginPct, getItemStatus } from '../utils/storeLogic';

export default function StockTab({ lang, stock, actionCards, onUpdateStockItem }) {
  const [editingItem, setEditingItem] = useState(null);
  const [qty, setQty] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [target, setTarget] = useState('');

  const openEditor = (item) => {
    setEditingItem(item);
    setQty(String(item.qty));
    setBuyPrice(String(item.buyPrice));
    setSellPrice(String(item.sellPrice));
    setTarget(String(item.target));
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!editingItem) return;
    onUpdateStockItem(editingItem.id, {
      qty: Math.max(0, Number(qty || 0)),
      buyPrice: Math.max(1, Number(buyPrice || 1)),
      sellPrice: Math.max(1, Number(sellPrice || 1)),
      target: Math.max(1, Number(target || 1)),
    });
    setEditingItem(null);
  };

  // Sort urgent -> low -> healthy
  const statusOrder = { urgent: 0, low: 1, healthy: 2 };
  const sortedStock = [...stock].sort((a, b) => {
    const sa = getItemStatus(a);
    const sb = getItemStatus(b);
    if (statusOrder[sa] !== statusOrder[sb]) {
      return statusOrder[sa] - statusOrder[sb];
    }
    return a.qty / a.target - b.qty / b.target;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
            {t('stockTitle', lang)}
          </h1>
          <p className="text-xs text-slate-500">
            {subT('stockTitle', lang)} · 16 items
          </p>
        </div>
      </div>

      {/* 16 Kirana Stock Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sortedStock.map((item) => {
          const status = getItemStatus(item);
          const marginPct = getItemMarginPct(item);
          const pct = Math.min(100, Math.round((item.qty / Math.max(1, item.target)) * 100));

          let qtyColor = 'text-[#16A34A]';
          let barColor = 'bg-[#16A34A]';
          let badgeClass = 'bg-emerald-50 text-[#16A34A] border-emerald-200';
          let badgeLabel = t('healthy', lang);

          if (status === 'urgent') {
            qtyColor = 'text-[#DC2626]';
            barColor = 'bg-[#DC2626]';
            badgeClass = 'bg-red-50 text-[#DC2626] border-red-200';
            badgeLabel = t('urgent', lang);
          } else if (status === 'low') {
            qtyColor = 'text-[#D97706]';
            barColor = 'bg-[#D97706]';
            badgeClass = 'bg-amber-50 text-[#D97706] border-amber-200';
            badgeLabel = t('low', lang);
          }

          return (
            <div
              key={item.id}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {lang === 'kn' ? item.nameKn : item.nameEn}
                    </h3>
                    <span className="text-xs text-slate-400">
                      {lang === 'kn' ? item.nameEn : item.nameKn}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    ₹{item.buyPrice} → ₹{item.sellPrice} / {lang === 'kn' ? item.unitKn : item.unitEn}{' '}
                    <span className="text-slate-300">·</span>{' '}
                    <span className={marginPct < 10 ? 'text-[#DC2626] font-bold' : 'text-slate-700 font-semibold'}>
                      {marginPct}% {t('margin', lang)}
                    </span>
                  </p>
                </div>

                {/* Right-aligned bold color-coded qty + badge */}
                <div className="text-right shrink-0 flex flex-col items-end gap-1">
                  <div className={`text-xl font-extrabold leading-none ${qtyColor}`}>
                    {item.qty}{' '}
                    <span className="text-xs font-semibold">
                      {lang === 'kn' ? item.unitKn : item.unitEn}
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}>
                    {badgeLabel}
                  </span>
                </div>
              </div>

              {/* Stock Progress Bar & Edit Button */}
              <div className="flex items-center gap-3 pt-1">
                <div className="flex-1">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                    <span>
                      {item.qty} / {item.target} {lang === 'kn' ? item.unitKn : item.unitEn}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.max(item.qty > 0 ? 6 : 0, pct)}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openEditor(item)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E2E8F0] hover:border-[#0026FF] hover:text-[#0026FF] text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t('edit', lang)}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* What to do next Action Grid */}
      <ActionGrid lang={lang} actionCards={actionCards} />

      {/* Edit Stock Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setEditingItem(null)}
        >
          <div
            className="bg-white border border-[#E2E8F0] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {lang === 'kn' ? editingItem.nameKn : editingItem.nameEn}
                </h3>
                <p className="text-xs text-slate-500">{t('editStockItem', lang)}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="w-9 h-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('currentStock', lang)} ({lang === 'kn' ? editingItem.unitKn : editingItem.unitEn})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm font-bold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('reorderTarget', lang)}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm font-bold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('buyPrice', lang)}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm font-bold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    {t('sellPrice', lang)}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm font-bold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#0026FF] hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>{t('saveChanges', lang)}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
