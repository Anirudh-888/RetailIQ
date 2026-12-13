import React, { useState } from 'react';
import { Phone, IndianRupee, X, Plus, ArrowDownLeft, ArrowUpRight, UserPlus } from 'lucide-react';
import { t, subT } from '../data/i18n';
import { formatINR } from '../utils/storeLogic';

export default function KhataTab({ lang, customers, totalKhataDue, onSaveEntry, onAddCustomer }) {
  const [selectedId, setSelectedId] = useState(null);
  const [drawerMode, setDrawerMode] = useState('payment'); // 'payment' | 'credit'
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newUpi, setNewUpi] = useState('');
  const [newDue, setNewDue] = useState('');

  const selectedCustomer = customers.find((c) => c.id === selectedId) || null;

  const openCustomerDrawer = (customer) => {
    setSelectedId(customer.id);
    setDrawerMode('payment');
    setTxAmount(customer.due > 0 ? String(customer.due) : '');
    setTxNote('');
  };

  const handleCustomerTxSubmit = (e) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amt = Number(txAmount || 0);
    if (amt <= 0) return;

    onSaveEntry({
      mode: drawerMode === 'payment' ? 'khata_payment' : 'khata_credit',
      itemId: null,
      qty: 1,
      amount: amt,
      customerId: selectedCustomer.id,
      note: txNote.trim() || (drawerMode === 'payment' ? 'Counter repayment' : 'Khata credit'),
    });

    setTxAmount('');
    setTxNote('');
  };

  const handleAddCustomerSubmit = (e) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    onAddCustomer({
      name: newName.trim(),
      phone: newPhone.trim(),
      upiId: newUpi.trim(),
      due: Math.max(0, Number(newDue || 0)),
    });
    setNewName('');
    setNewPhone('');
    setNewUpi('');
    setNewDue('');
    setShowAddModal(false);
  };

  const sortedCustomers = [...customers].sort((a, b) => b.due - a.due);

  return (
    <div className="space-y-5">
      {/* Top Total Due Summary Card */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('totalDue', lang)} · {subT('totalDue', lang)}
          </p>
          <div className="flex items-baseline gap-3 mt-1">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#D97706] tracking-tight">
              {formatINR(totalKhataDue)}
            </h1>
            <span className="text-xs font-semibold text-slate-500">
              ({customers.filter((c) => c.due > 0).length} / {customers.length} {t('customersCount', lang)})
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0026FF] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t('addCustomer', lang)}</span>
        </button>
      </div>

      {/* Customer List */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
        <div className="divide-y divide-[#E2E8F0]">
          {sortedCustomers.map((customer) => {
            const isSelected = selectedId === customer.id;
            const isOverdue = customer.due > 0;
            const lastPaidText =
              customer.lastPaidDaysAgo === 0
                ? t('today', lang)
                : `${t('lastPaid', lang)} ${customer.lastPaidDaysAgo} ${t('daysAgo', lang)}`;

            return (
              <button
                key={customer.id}
                type="button"
                onClick={() => openCustomerDrawer(customer)}
                className={`w-full text-left px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors min-h-[72px] ${
                  isSelected
                    ? 'bg-blue-50/80 ring-1 ring-inset ring-[#0026FF]'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm sm:text-base font-bold text-slate-900">
                      {lang === 'kn' ? customer.nameKn : customer.name}
                    </span>
                    <span className="text-xs text-slate-400">
                      {lang === 'kn' ? customer.name : customer.nameKn}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {customer.phone}
                    </span>
                    {customer.upiId && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]">
                        UPI: {customer.upiId}
                      </span>
                    )}
                    <span>{lastPaidText}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      isOverdue
                        ? 'bg-red-50 text-[#DC2626] border-red-200'
                        : 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                    }`}
                  >
                    {isOverdue ? t('overdue', lang) : t('settled', lang)}
                  </span>

                  <span
                    className={`text-lg font-extrabold min-w-[78px] text-right ${
                      isOverdue ? 'text-[#DC2626]' : 'text-[#16A34A]'
                    }`}
                  >
                    {formatINR(customer.due)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Customer Detail Drawer / Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex justify-end"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="p-5 border-b border-[#E2E8F0] flex items-start justify-between gap-3 bg-slate-50">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {lang === 'kn' ? selectedCustomer.nameKn : selectedCustomer.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedCustomer.phone}
                  {selectedCustomer.upiId ? ` · ${selectedCustomer.upiId}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="w-10 h-10 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-center text-slate-500 hover:text-slate-900"
                aria-label={t('close', lang)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Balance Banner */}
            <div className="p-5 border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {t('khataDue', lang)}
                </span>
                <div
                  className={`text-3xl font-extrabold mt-0.5 ${
                    selectedCustomer.due > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {formatINR(selectedCustomer.due)}
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  selectedCustomer.due > 0
                    ? 'bg-red-50 text-[#DC2626] border-red-200'
                    : 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                }`}
              >
                {selectedCustomer.due > 0 ? t('overdue', lang) : t('settled', lang)}
              </span>
            </div>

            {/* Action Tabs: Record Payment vs Add Credit */}
            <div className="p-5 border-b border-[#E2E8F0] space-y-3.5 bg-slate-50/50">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerMode('payment');
                    setTxAmount(selectedCustomer.due > 0 ? String(selectedCustomer.due) : '');
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors ${
                    drawerMode === 'payment'
                      ? 'bg-[#16A34A] text-white border-[#16A34A]'
                      : 'bg-white text-slate-700 border-[#E2E8F0]'
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>{t('recordPayment', lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerMode('credit');
                    setTxAmount('');
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors ${
                    drawerMode === 'credit'
                      ? 'bg-[#0026FF] text-white border-[#0026FF]'
                      : 'bg-white text-slate-700 border-[#E2E8F0]'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>{t('addCredit', lang)}</span>
                </button>
              </div>

              <form onSubmit={handleCustomerTxSubmit} className="space-y-2.5">
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder={t('amount', lang)}
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm font-bold text-slate-900 focus:outline-none focus:border-[#0026FF]"
                  />
                </div>
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder={t('noteOptional', lang)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-slate-900 focus:outline-none focus:border-[#0026FF]"
                />
                <button
                  type="submit"
                  className={`w-full min-h-[46px] rounded-xl text-white text-sm font-bold shadow-sm transition-colors ${
                    drawerMode === 'payment'
                      ? 'bg-[#16A34A] hover:bg-emerald-700'
                      : 'bg-[#0026FF] hover:bg-blue-700'
                  }`}
                >
                  {drawerMode === 'payment' ? t('recordPayment', lang) : t('addCredit', lang)}
                </button>
              </form>
            </div>

            {/* Transaction History */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('customerHistory', lang)}
              </h3>
              <div className="divide-y divide-slate-100">
                {selectedCustomer.history.map((h) => {
                  const isPay = h.type === 'payment';
                  return (
                    <div key={h.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-800">
                          {lang === 'kn' ? h.labelKn : h.labelEn}
                        </div>
                        <div className="text-[11px] text-slate-400">{h.dateLabel}</div>
                      </div>
                      <span
                        className={`text-sm font-extrabold ${
                          isPay ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }`}
                      >
                        {isPay ? '-' : '+'}
                        {formatINR(h.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-white border border-[#E2E8F0] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{t('addCustomer', lang)}</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-9 h-9 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomerSubmit} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Customer Name *"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm"
              />
              <input
                type="text"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone Number *"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm"
              />
              <input
                type="text"
                value={newUpi}
                onChange={(e) => setNewUpi(e.target.value)}
                placeholder="UPI ID (optional)"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm"
              />
              <input
                type="number"
                min="0"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                placeholder="Opening Balance ₹ (optional)"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E2E8F0] text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#0026FF] text-white font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{t('addCustomer', lang)}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
