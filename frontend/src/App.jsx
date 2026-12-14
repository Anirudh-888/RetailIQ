import React, { useState, useEffect, useMemo } from 'react';
import HeaderNav from './components/HeaderNav';
import NotebookTab from './components/NotebookTab';
import KhataTab from './components/KhataTab';
import StockTab from './components/StockTab';
import DaySummaryTab from './components/DaySummaryTab';
import FooterBar from './components/FooterBar';
import { createInitialShopState } from './data/seedData';
import {
  loadShopState,
  saveShopState,
  loadLearnedAliases,
  saveLearnedAliases,
  computeDashboardMetrics,
  applyTransaction,
  generateSpeechScripts,
  processMunimInput,
  formatINR,
} from './utils/storeLogic';
import { useSpeech } from './hooks/useSpeech';

const AVATAR_STORAGE_KEY = 'retailiq_custom_avatar_v1';
const SHOP_UPI_STORAGE_KEY = 'retailiq_shop_upi_v1';

export default function App() {
  const [lang, setLang] = useState(() => {
    return localStorage.getItem('retailiq_lang') || 'en';
  });
  const [activeTab, setActiveTab] = useState('notebook');
  const [shopState, setShopState] = useState(() => loadShopState());
  const [learnedAliases, setLearnedAliases] = useState(() => loadLearnedAliases());
  const [customAvatar, setCustomAvatar] = useState(() => {
    return localStorage.getItem(AVATAR_STORAGE_KEY) || '';
  });
  const [isQrFlipped, setIsQrFlipped] = useState(false);
  const [shopUpi, setShopUpi] = useState(() => {
    try {
      const raw = localStorage.getItem(SHOP_UPI_STORAGE_KEY);
      return raw ? JSON.parse(raw) : { shopName: 'RetailIQ Kirana', upiId: 'retailiq.shop@okaxis' };
    } catch {
      return { shopName: 'RetailIQ Kirana', upiId: 'retailiq.shop@okaxis' };
    }
  });
  const [highlightedCard, setHighlightedCard] = useState(null);
  const [speechOverride, setSpeechOverride] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  const metrics = useMemo(() => computeDashboardMetrics(shopState), [shopState]);
  const scripts = useMemo(
    () => generateSpeechScripts(metrics, shopState, lang),
    [metrics, shopState, lang]
  );

  const speechText = speechOverride || scripts.greeting;

  const {
    isSpeaking,
    isLoadingVoice,
    isListening,
    isProcessingSpeech,
    micLevel,
    activeWordCharIndex,
    speak,
    stopSpeaking,
    prewarmScripts,
    startListening,
    stopListening,
  } = useSpeech(lang);

  // Background pre-warm all card explanations, debrief, and instant confirmation lead-ins
  useEffect(() => {
    prewarmScripts(
      [
        scripts.greeting,
        scripts.sales,
        scripts.khata,
        scripts.stock,
        scripts.profit,
        scripts.debrief,
        lang === 'kn' ? 'ದಾಖಲಿಸಲಾಗಿದೆ.' : 'Recorded.',
        lang === 'kn' ? 'ಖಾತಾ ಪಾವತಿ ಜಮಾ ಆಗಿದೆ.' : 'Payment recorded.',
        lang === 'kn' ? 'ಹೊಸ ಸ್ಟಾಕ್ ಸೇರಿಸಲಾಗಿದೆ.' : 'Stock updated.',
      ],
      lang
    );
  }, [scripts, lang, prewarmScripts]);

  useEffect(() => {
    saveShopState(shopState);
  }, [shopState]);

  useEffect(() => {
    saveLearnedAliases(learnedAliases);
  }, [learnedAliases]);

  useEffect(() => {
    localStorage.setItem('retailiq_lang', lang);
    setSpeechOverride(null);
  }, [lang]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3400);
  };

  const speakWithHighlight = (text, cardKey = null) => {
    setSpeechOverride(text);
    setHighlightedCard(cardKey);
    speak(text, lang, () => {
      setHighlightedCard(null);
    });
  };

  const handleExplainCard = (cardKey) => {
    const text = scripts[cardKey] || scripts.greeting;
    speakWithHighlight(text, cardKey);
  };

  const handleUploadAvatar = (dataUrl) => {
    setCustomAvatar(dataUrl);
    try {
      localStorage.setItem(AVATAR_STORAGE_KEY, dataUrl);
      showToast(lang === 'kn' ? 'ಏಜೆಂಟ್ ಫೋಟೋ ಬದಲಾಯಿಸಲಾಗಿದೆ' : 'Agent photo updated!');
    } catch {
      showToast(lang === 'kn' ? 'ಫೋಟೋ ತುಂಬಾ ದೊಡ್ಡದಾಗಿದೆ' : 'Photo updated for this session (too large for localStorage)');
    }
  };

  const handleResetAvatar = () => {
    setCustomAvatar('');
    localStorage.removeItem(AVATAR_STORAGE_KEY);
    showToast(lang === 'kn' ? 'ಮೂಲ ಫೋಟೋ ಮರುಸ್ಥಾಪಿಸಲಾಗಿದೆ' : 'Restored default Munim photo');
  };

  const handleUpdateShopUpi = (nextUpi) => {
    setShopUpi(nextUpi);
    try {
      localStorage.setItem(SHOP_UPI_STORAGE_KEY, JSON.stringify(nextUpi));
    } catch {
      // ignore
    }
    showToast(lang === 'kn' ? 'ಯುಪಿಐ QR ವಿವರ ಉಳಿಸಲಾಗಿದೆ' : 'Shopkeeper UPI QR updated!');
  };

  const handleSaveEntry = (tx, baseStateOverride = null) => {
    const sourceState = baseStateOverride || shopState;
    const nextState = applyTransaction(sourceState, tx);
    setShopState(nextState);

    const nextMetrics = computeDashboardMetrics(nextState);
    const item = tx.itemId ? nextState.stock.find((i) => i.id === tx.itemId) : null;
    const cust = tx.customerId ? nextState.customers.find((c) => c.id === tx.customerId) : null;

    const itemLabel = item ? (lang === 'kn' ? item.nameKn : item.nameEn) : '';
    const custLabel = cust ? (lang === 'kn' ? cust.nameKn : cust.name) : '';

    let confirmMsg = '';
    if (tx.mode === 'khata_credit') {
      confirmMsg =
        lang === 'kn'
          ? `ದಾಖಲಿಸಲಾಗಿದೆ. ${custLabel} ಖಾತೆಗೆ ${Math.round(tx.amount)} ರೂಪಾಯಿ ಉಧಾರ ಬರೆದಿದ್ದೇನೆ. ಒಟ್ಟು ಬಾಕಿ ${Math.round(nextMetrics.totalKhataDue)} ರೂಪಾಯಿ.`
          : `Recorded. ${formatINR(tx.amount)} Khata credit for ${custLabel}. Total Khata due is now ${formatINR(nextMetrics.totalKhataDue)}.`;
      speakWithHighlight(confirmMsg, 'khata');
    } else if (tx.mode === 'khata_payment') {
      const remainingDue = cust ? Math.round(cust.due) : 0;
      confirmMsg =
        lang === 'kn'
          ? `ಖಾತಾ ಪಾವತಿ ಜಮಾ ಆಗಿದೆ. ${custLabel} ಅವರಿಂದ ${Math.round(tx.amount)} ರೂಪಾಯಿ ಕಡಿಮೆ ಮಾಡಲಾಗಿದೆ. ಉಳಿದ ಬಾಕಿ ${remainingDue} ರೂಪಾಯಿ.`
          : `Payment recorded. Removed ${formatINR(tx.amount)} credit for ${custLabel}. Remaining due is ${formatINR(remainingDue)}.`;
      speakWithHighlight(confirmMsg, 'khata');
    } else if (tx.mode === 'stock_in') {
      confirmMsg =
        lang === 'kn'
          ? `ಹೊಸ ಸ್ಟಾಕ್ ಸೇರಿಸಲಾಗಿದೆ. ${itemLabel || 'ಸಾಮಾನು'} (${Math.round(tx.amount)} ರೂಪಾಯಿ).`
          : `Stock updated. Added${itemLabel ? ` ${itemLabel}` : ''} (${formatINR(tx.amount)}).`;
      speakWithHighlight(confirmMsg, 'stock');
    } else {
      confirmMsg =
        lang === 'kn'
          ? `ದಾಖಲಿಸಲಾಗಿದೆ. ${Math.round(tx.amount)} ರೂಪಾಯಿ ಮಾರಾಟ${itemLabel ? ` (${itemLabel})` : ''}. ಇವತ್ತಿನ ಒಟ್ಟು ಮಾರಾಟ ${Math.round(nextMetrics.todaySales)} ರೂಪಾಯಿ.`
          : `Recorded. ${formatINR(tx.amount)} ${tx.mode === 'upi_sale' ? 'UPI' : 'Cash'} sale${itemLabel ? ` for ${itemLabel}` : ''}. Today's sales are now ${formatINR(nextMetrics.todaySales)}.`;
      speakWithHighlight(confirmMsg, 'sales');
    }

    showToast(confirmMsg);
  };

  const handleSampleSale = () => {
    const onion = shopState.stock.find((i) => i.id === 'onion');
    handleSaveEntry({
      mode: 'upi_sale',
      itemId: onion ? onion.id : 'nandini-milk',
      qty: 2,
      amount: onion ? onion.sellPrice * 2 : 54,
      customerId: null,
    });
  };

  const handleSampleKhata = () => {
    const ramesh = shopState.customers.find((c) => c.id === 'cust-2') || shopState.customers[0];
    const rice = shopState.stock.find((i) => i.id === 'sona-masoori');
    handleSaveEntry({
      mode: 'khata_credit',
      itemId: rice ? rice.id : null,
      qty: 2,
      amount: rice ? rice.sellPrice * 2 : 120,
      customerId: ramesh.id,
    });
  };

  const handleLowStockQuery = () => {
    speakWithHighlight(scripts.stock, 'stock');
  };

  const handleDayDebrief = () => {
    speakWithHighlight(scripts.debrief, 'profit');
  };

  const buildNewCustomerRecord = (cust) => ({
    id: `cust-${Date.now()}`,
    name: cust.name,
    nameKn: cust.nameKn || cust.name,
    phone: cust.phone || 'Not added',
    upiId: cust.upiId || '',
    due: Number(cust.due || 0),
    lastPaidDaysAgo: Number(cust.due || 0) > 0 ? 1 : 0,
    history:
      Number(cust.due || 0) > 0
        ? [
            {
              id: `ch-${Date.now()}`,
              type: 'credit',
              amount: Number(cust.due),
              labelEn: 'Opening balance',
              labelKn: 'ಆರಂಭಿಕ ಬಾಕಿ',
              dateLabel: 'Today',
            },
          ]
        : [],
  });

  const processNaturalCommand = (transcript) => {
    const parsed = processMunimInput(transcript, shopState, metrics, lang, learnedAliases);
    if (!parsed) return;

    if (parsed.kind === 'show_qr') {
      setActiveTab('notebook');
      setIsQrFlipped(true);
      const msg =
        lang === 'kn'
          ? 'ಇಲ್ಲಿ ನಿಮ್ಮ ಅಂಗಡಿಯ ಯುಪಿಐ QR ಕೋಡ್ ಇದೆ. ಗ್ರಾಹಕರು ಇದನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಪಾವತಿಸಬಹುದು.'
          : `Here is your shop UPI QR code for ${shopUpi.upiId}. Customers can scan and pay directly.`;
      speakWithHighlight(msg, null);
      return;
    }

    if (parsed.kind === 'navigate') {
      setActiveTab(parsed.tab);
      const tabNames = {
        notebook: { en: 'Notebook', kn: 'ನೋಟ್‌ಬುಕ್' },
        khata: { en: 'Khata book', kn: 'ಖಾತಾ ಪುಸ್ತಕ' },
        stock: { en: 'Stock', kn: 'ಸ್ಟಾಕ್' },
        summary: { en: 'Day summary', kn: 'ದಿನದ ಸಾರಾಂಶ' },
      };
      const label = tabNames[parsed.tab][lang];
      const msg = lang === 'kn' ? `${label} ತೆರೆಯಲಾಗಿದೆ.` : `Opened ${label}.`;
      speakWithHighlight(msg, parsed.tab === 'khata' ? 'khata' : parsed.tab === 'stock' ? 'stock' : null);
      return;
    }

    if (parsed.kind === 'set_lang') {
      const nextL = parsed.targetLang;
      setLang(nextL);
      const msg =
        nextL === 'kn'
          ? 'ಸರಿ, ಇನ್ನು ಮುಂದೆ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ.'
          : 'Okay, switched to English.';
      setSpeechOverride(msg);
      speak(msg, nextL);
      return;
    }

    if (parsed.kind === 'reset_demo') {
      handleResetDemo();
      return;
    }

    if (parsed.kind === 'create_customer') {
      const newCust = buildNewCustomerRecord(parsed);
      const nextState = {
        ...shopState,
        customers: [newCust, ...shopState.customers],
      };
      setShopState(nextState);
      const msg =
        lang === 'kn'
          ? `ದಾಖಲಿಸಲಾಗಿದೆ. ${newCust.name} ಅವರನ್ನು ಖಾತಾ ಪುಸ್ತಕಕ್ಕೆ ಸೇರಿಸಲಾಗಿದೆ${
              newCust.due > 0 ? ` (${Math.round(newCust.due)} ರೂಪಾಯಿ ಬಾಕಿ)` : ''
            }.`
          : `Customer ${newCust.name} has been created and added to your Khata book${
              newCust.due > 0 ? ` with ${formatINR(newCust.due)} due` : ''
            }.`;
      speakWithHighlight(msg, 'khata');
      showToast(msg);
      return;
    }

    if (parsed.kind === 'create_product') {
      const newItem = {
        id: `item-${Date.now()}`,
        nameEn: parsed.name,
        nameKn: parsed.name,
        unitEn: parsed.unitEn,
        unitKn: parsed.unitKn,
        buyPrice: parsed.buyPrice,
        sellPrice: parsed.sellPrice,
        qty: parsed.qty,
        target: Math.max(15, parsed.qty * 2),
        featured: false,
        aliases: [parsed.name.toLowerCase()],
      };
      setShopState((prev) => ({
        ...prev,
        stock: [newItem, ...prev.stock],
      }));
      const msg =
        lang === 'kn'
          ? `ಹೊಸ ಸ್ಟಾಕ್ ಸೇರಿಸಲಾಗಿದೆ. ${newItem.nameEn} (${newItem.qty} ${newItem.unitKn}, ಬೆಲೆ ${newItem.sellPrice} ರೂಪಾಯಿ).`
          : `Added ${newItem.nameEn} to stock (${newItem.qty} ${newItem.unitEn} at ₹${newItem.sellPrice}).`;
      speakWithHighlight(msg, 'stock');
      showToast(msg);
      return;
    }

    if (parsed.kind === 'update_product') {
      handleUpdateStockItem(parsed.item.id, parsed.updates);
      const itemName = lang === 'kn' ? parsed.item.nameKn : parsed.item.nameEn;
      const msg =
        lang === 'kn'
          ? `${itemName} ವಿವರಗಳನ್ನು ${parsed.value} ಕ್ಕೆ ಬದಲಾಯಿಸಲಾಗಿದೆ.`
          : `Updated ${itemName} ${parsed.field === 'qty' ? 'stock' : 'price'} to ${
              parsed.field === 'qty' ? parsed.value : formatINR(parsed.value)
            }.`;
      speakWithHighlight(msg, 'stock');
      return;
    }

    if (parsed.kind === 'learn') {
      setLearnedAliases((prev) => ({
        ...prev,
        [parsed.customWord.toLowerCase()]: parsed.item.id,
      }));
      speakWithHighlight(parsed.reply, 'stock');
      showToast(parsed.reply);
      return;
    }

    if (parsed.kind === 'answer') {
      speakWithHighlight(parsed.reply, parsed.highlightCard);
      return;
    }

    if (parsed.kind === 'query') {
      if (parsed.target === 'stock') handleLowStockQuery();
      else if (parsed.target === 'khata') handleExplainCard('khata');
      else if (parsed.target === 'sales') handleExplainCard('sales');
      else if (parsed.target === 'profit') handleExplainCard('profit');
      else handleDayDebrief();
      return;
    }

    if (parsed.kind === 'transaction') {
      if (parsed.newCustomerName) {
        const newCust = buildNewCustomerRecord({ name: parsed.newCustomerName, due: 0 });
        const stateWithCust = {
          ...shopState,
          customers: [newCust, ...shopState.customers],
        };
        handleSaveEntry({ ...parsed.tx, customerId: newCust.id }, stateWithCust);
      } else {
        handleSaveEntry(parsed.tx);
      }
      return;
    }

    const fallbackMsg =
      lang === 'kn'
        ? `"${transcript}" ಅರ್ಥವಾಗಲಿಲ್ಲ. "ಅನಿರುದ್ಧ್ ಗ್ರಾಹಕ ಸೇರಿಸು", "ಟೊಮೇಟೊ ಎಷ್ಟಿದೆ?", ಅಥವಾ "2 ಕೆಜಿ ಈರುಳ್ಳಿ ನಗದು" ಎಂದು ಕೇಳಿ.`
        : `Heard "${transcript}". Try saying "Create customer Anirudh", "Anirudh khata 150", "Tomato stock?", or "2 kg onion cash".`;
    speakWithHighlight(fallbackMsg, null);
  };

  const handleTapSpeak = () => {
    if (isListening) {
      stopListening();
      return;
    }
    startListening(
      (transcript) => {
        showToast(lang === 'kn' ? `ಕೇಳಿಸಿದ್ದು: "${transcript}"` : `Heard: "${transcript}"`);
        processNaturalCommand(transcript);
      },
      (errCode) => {
        let msg = '';
        if (errCode === 'permission-denied') {
          msg =
            lang === 'kn'
              ? 'ದಯವಿಟ್ಟು ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ (Allow Microphone) ನೀಡಿ.'
              : 'Microphone permission was blocked. Please click Allow Microphone in your browser address bar.';
        } else if (errCode === 'no-speech') {
          msg =
            lang === 'kn'
              ? 'ಯಾವುದೇ ಮಾತು ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮೈಕ್ ಹತ್ತಿರ ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ.'
              : 'Could not hear clearly. Please tap the mic and speak closer to your microphone.';
        } else {
          msg =
            lang === 'kn'
              ? 'ಮೈಕ್ ಆಡಿಯೋ ಪಡೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಕೆಳಗಿನ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ ಕೇಳಬಹುದು.'
              : 'Voice recognition could not connect. Check mic permissions or type your question in the box below.';
        }
        setSpeechOverride(msg);
        showToast(msg);
      }
    );
  };

  const handleListenToggle = () => {
    if (isSpeaking) {
      stopSpeaking();
      setHighlightedCard(null);
    } else {
      speakWithHighlight(speechText, highlightedCard);
    }
  };

  const handleUpdateStockItem = (itemId, updates) => {
    setShopState((prev) => ({
      ...prev,
      stock: prev.stock.map((item) => (item.id === itemId ? { ...item, ...updates } : item)),
    }));
    showToast(lang === 'kn' ? 'ಸ್ಟಾಕ್ ವಿವರಗಳು ಉಳಿಸಲಾಗಿದೆ' : 'Stock item updated');
  };

  const handleAddCustomer = (cust) => {
    const newCust = {
      id: `cust-${Date.now()}`,
      name: cust.name,
      nameKn: cust.name,
      phone: cust.phone,
      upiId: cust.upiId || '',
      due: cust.due,
      lastPaidDaysAgo: cust.due > 0 ? 1 : 0,
      history:
        cust.due > 0
          ? [
              {
                id: `ch-${Date.now()}`,
                type: 'credit',
                amount: cust.due,
                labelEn: 'Opening balance',
                labelKn: 'ಆರಂಭಿಕ ಬಾಕಿ',
                dateLabel: 'Today',
              },
            ]
          : [],
    };
    setShopState((prev) => ({
      ...prev,
      customers: [newCust, ...prev.customers],
    }));
    showToast(lang === 'kn' ? 'ಹೊಸ ಗ್ರಾಹಕರನ್ನು ಸೇರಿಸಲಾಗಿದೆ' : `Added ${cust.name} to Khata`);
  };

  const handleResetDemo = () => {
    stopSpeaking();
    const fresh = createInitialShopState();
    setShopState(fresh);
    setSpeechOverride(null);
    setHighlightedCard(null);
    showToast(lang === 'kn' ? 'ಡೆಮೊ ಡೇಟಾ ಮರುಹೊಂದಿಸಲಾಗಿದೆ' : 'Shop demo data reset');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-slate-900 mobile-bottom-safe">
      <HeaderNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        lang={lang}
        setLang={setLang}
        onResetDemo={handleResetDemo}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-6">
        {activeTab === 'notebook' && (
          <NotebookTab
            lang={lang}
            metrics={metrics}
            state={shopState}
            highlightedCard={highlightedCard}
            speechProps={{
              speechText,
              isSpeaking,
              isLoadingVoice,
              isListening,
              isProcessingSpeech,
              micLevel,
              activeWordCharIndex,
              customAvatar,
              onUploadAvatar: handleUploadAvatar,
              onResetAvatar: handleResetAvatar,
              isQrFlipped,
              onToggleQrFlip: () => setIsQrFlipped((v) => !v),
              shopUpi,
              onUpdateShopUpi: handleUpdateShopUpi,
              onTapSpeak: handleTapSpeak,
              onListenToggle: handleListenToggle,
              onPlayAgain: () => speakWithHighlight(speechText, highlightedCard),
            }}
            onExplainCard={handleExplainCard}
            onSampleSale={handleSampleSale}
            onSampleKhata={handleSampleKhata}
            onLowStockQuery={handleLowStockQuery}
            onDayDebrief={handleDayDebrief}
            onTextCommand={processNaturalCommand}
            onSaveEntry={handleSaveEntry}
            onGoKhata={() => setActiveTab('khata')}
            onGoStock={() => setActiveTab('stock')}
          />
        )}

        {activeTab === 'khata' && (
          <KhataTab
            lang={lang}
            customers={shopState.customers}
            totalKhataDue={metrics.totalKhataDue}
            onSaveEntry={handleSaveEntry}
            onAddCustomer={handleAddCustomer}
          />
        )}

        {activeTab === 'stock' && (
          <StockTab
            lang={lang}
            stock={shopState.stock}
            actionCards={metrics.actionCards}
            onUpdateStockItem={handleUpdateStockItem}
          />
        )}

        {activeTab === 'summary' && (
          <DaySummaryTab
            lang={lang}
            metrics={metrics}
            debriefScript={scripts.debrief}
            isSpeaking={isSpeaking}
            onListenDebrief={handleDayDebrief}
            onStopSpeaking={() => {
              stopSpeaking();
              setHighlightedCard(null);
            }}
            onGoKhata={() => setActiveTab('khata')}
            onGoStock={() => setActiveTab('stock')}
          />
        )}
      </main>

      <FooterBar lang={lang} />

      {/* Subtle Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm bg-[#0A0A0A] text-white text-xs sm:text-sm font-semibold px-4 py-3 rounded-xl shadow-xl border border-neutral-700">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
