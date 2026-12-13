import React, { useState } from 'react';
import { Delete, Check, ChevronDown, ChevronUp, PenLine } from 'lucide-react';
import { t, subT } from '../data/i18n';

const MODES = [
  { id: 'cash_sale', labelKey: 'modeCashSale' },
  { id: 'upi_sale', labelKey: 'modeUpiSale' },
  { id: 'khata_credit', labelKey: 'modeKhataCredit' },
  { id: 'khata_payment', labelKey: 'modeKhataPayment' },
  { id: 'stock_in', labelKey: 'modeStockIn' },
];

export default function ManualEntryPad({ lang, stock, customers, onSaveEntry }) {
  const [mode, setMode] = useState('cash_sale');
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState(customers[0]?.id || '');
  const [showAllItems, setShowAllItems] = useState(false);
  const [qtyStr, setQtyStr] = useState('1');
  const [amountStr, setAmountStr] = useState('');
  const [activeField, setActiveField] = useState('amount'); // 'qty' | 'amount'

  const visibleItems = showAllItems ? stock : stock.filter((i) => i.featured);
  const selectedItem = stock.find((i) => i.id === selectedItemId) || null;

  const getUnitPrice = (item, currentMode) => {
    if (!item) return 0;
    return currentMode === 'stock_in' ? item.buyPrice : item.sellPrice;
  };

  const handleSelectItem = (item) => {
    if (selectedItemId === item.id) {
      setSelectedItemId(null);
      return;
    }
    setSelectedItemId(item.id);
    const q = Math.max(1, Number(qtyStr || 1));
    setQtyStr(String(q));
    setAmountStr(String(Math.round(q * getUnitPrice(item, mode))));
    setActiveField('qty');
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'khata_payment') {
      setSelectedItemId(null);
      setActiveField('amount');
    } else if (selectedItem) {
      const q = Math.max(1, Number(qtyStr || 1));
      setAmountStr(String(Math.round(q * getUnitPrice(selectedItem, nextMode))));
    }
  };

  const handleKeypadPress = (key) => {
    const isQty = activeField === 'qty';
    const current = isQty ? qtyStr : amountStr;

    let nextVal = current;
    if (key === 'BACK') {
      nextVal = current.slice(0, -1);
    } else if (key === '.') {
      if (!current.includes('.')) {
        nextVal = current === '' ? '0.' : current + '.';
      }
    } else {
      nextVal = current === '0' ? key : current + key;
    }

    if (isQty) {
      setQtyStr(nextVal);
      if (selectedItem) {
        const q = Number(nextVal || 0);
        setAmountStr(q > 0 ? String(Math.round(q * getUnitPrice(selectedItem, mode))) : '');
      }
    } else {
      setAmountStr(nextVal);
    }
  };

  const handleClear = () => {
    setQtyStr('1');
    setAmountStr('');
    setSelectedItemId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = Number(amountStr || 0);
    if (numericAmount <= 0) return;

    onSaveEntry({
      mode,
      itemId: selectedItemId,
      qty: Number(qtyStr || 1),
      amount: numericAmount,
      customerId:
        mode === 'khata_credit' || mode === 'khata_payment' ? selectedCustomerId : null,
    });

    setAmountStr('');
    setQtyStr('1');
    setSelectedItemId(null);
    setActiveField('amount');
  };

  const needsCustomer = mode === 'khata_credit' || mode === 'khata_payment';

  return (
    <section
      id="manual-entry-pad"
      className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Ledger Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0026FF]/10 text-[#0026FF] flex items-center justify-center">
            <PenLine className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
              {t('manualEntry', lang)}
            </h2>
            <p className="text-xs text-slate-500">
              {subT('manualEntry', lang)} · {t('manualEntrySub', lang)}
            </p>
          </div>
        </div>
      </div>

      {/* Physical Indian Ledger Page Body with Vertical Red Margin Line */}
      <div className="pl-3 sm:pl-6">
        <div className="ledger-margin-line ledger-paper p-4 sm:p-6">
          {/* 5 Mode Tabs */}
          <div className="flex flex-wrap gap-2 mb-5">
            {MODES.map((m) => {
              const isActive = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeChange(m.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                    isActive
                      ? 'bg-[#0026FF] text-white border-[#0026FF] shadow-sm'
                      : 'bg-white text-slate-700 border-[#E2E8F0] hover:border-slate-400'
                  }`}
                >
                  <span>{t(m.labelKey, lang)}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Side: Customer Picker (if Khata) + Quick-Tap Item Grid */}
            <div className="lg:col-span-7 space-y-4">
              {needsCustomer && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5">
                  <label className="block text-xs font-bold text-amber-900 mb-1.5">
                    {t('selectCustomer', lang)} ({subT('selectCustomer', lang)})
                  </label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'kn' ? c.nameKn : c.name} — ₹{c.due} {t('khataDue', lang)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {mode !== 'khata_payment' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {t('quickTapItems', lang)} ({t('optionalItem', lang)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllItems((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0026FF] hover:underline min-h-[36px] px-2"
                    >
                      <span>{showAllItems ? t('showLessItems', lang) : t('showAll16', lang)}</span>
                      {showAllItems ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* 3 cols desktop, 2 cols mobile */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {visibleItems.map((item) => {
                      const isSelected = selectedItemId === item.id;
                      const unitP = getUnitPrice(item, mode);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectItem(item)}
                          className={`min-h-[56px] p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                            isSelected
                              ? 'bg-[#0026FF]/5 border-2 border-[#0026FF] shadow-sm'
                              : 'bg-white border-[#E2E8F0] hover:border-slate-400'
                          }`}
                        >
                          <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                            {lang === 'kn' ? item.nameKn : item.nameEn}
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 mt-1">
                            ₹{unitP}/{lang === 'kn' ? item.unitKn : item.unitEn}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right Side: Quantity, Amount, Built-in On-Screen Numeric Keypad & Submit */}
            <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3.5 shadow-sm self-start">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {t('quantity', lang)}
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveField('qty')}
                    className={`w-full min-h-[48px] px-3 rounded-xl border text-left font-bold text-lg transition-colors ${
                      activeField === 'qty'
                        ? 'border-2 border-[#0026FF] bg-blue-50/30 text-[#0026FF]'
                        : 'border-[#E2E8F0] bg-slate-50 text-slate-900'
                    }`}
                  >
                    {qtyStr || '0'}
                    {selectedItem ? (
                      <span className="text-xs font-medium text-slate-400 ml-1">
                        {lang === 'kn' ? selectedItem.unitKn : selectedItem.unitEn}
                      </span>
                    ) : null}
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {t('amount', lang)}
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveField('amount')}
                    className={`w-full min-h-[48px] px-3 rounded-xl border text-left font-extrabold text-lg transition-colors ${
                      activeField === 'amount'
                        ? 'border-2 border-[#0026FF] bg-blue-50/30 text-[#0026FF]'
                        : 'border-[#E2E8F0] bg-slate-50 text-slate-900'
                    }`}
                  >
                    ₹{amountStr || '0'}
                  </button>
                </div>
              </div>

              {/* Built-in On-Screen Numeric Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'BACK'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleKeypadPress(key)}
                    className="min-h-[46px] rounded-xl border border-[#E2E8F0] bg-slate-50 hover:bg-slate-100 active:bg-slate-200 font-bold text-base text-slate-800 flex items-center justify-center transition-colors"
                    aria-label={key === 'BACK' ? 'Backspace' : key}
                  >
                    {key === 'BACK' ? <Delete className="w-5 h-5 text-slate-600" /> : key}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  {t('clear', lang)}
                </button>
                <button
                  type="submit"
                  disabled={!amountStr || Number(amountStr) <= 0}
                  className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0026FF] hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>{t('saveEntry', lang)}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
