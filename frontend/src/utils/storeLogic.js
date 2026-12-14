import { createInitialShopState } from '../data/seedData.js';

export const STORAGE_KEY = 'retailiq_digital_munim_v2';
export const ALIAS_STORAGE_KEY = 'retailiq_learned_aliases_v1';

export function loadShopState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialShopState();
    const parsed = JSON.parse(raw);
    if (!parsed.stock || !parsed.customers || !parsed.entries) {
      return createInitialShopState();
    }
    return parsed;
  } catch {
    return createInitialShopState();
  }
}

export function saveShopState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function loadLearnedAliases() {
  try {
    const raw = localStorage.getItem(ALIAS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLearnedAliases(aliases) {
  try {
    localStorage.setItem(ALIAS_STORAGE_KEY, JSON.stringify(aliases));
  } catch {
    // ignore
  }
}

export function getItemStatus(item) {
  const ratio = item.target > 0 ? item.qty / item.target : 1;
  if (item.qty === 0 || ratio <= 0.25) return 'urgent';
  if (ratio <= 0.6) return 'low';
  return 'healthy';
}

export function getItemMarginPct(item) {
  if (!item.sellPrice || item.sellPrice <= 0) return 0;
  return Math.round(((item.sellPrice - item.buyPrice) / item.sellPrice) * 100);
}

export function formatINR(num) {
  const val = Number(num || 0);
  return `₹${val.toLocaleString('en-IN', {
    maximumFractionDigits: val % 1 === 0 ? 0 : 2,
  })}`;
}

export function computeDashboardMetrics(state) {
  let cashSales = 0;
  let upiSales = 0;
  let khataCreditToday = 0;
  let khataCollectedToday = 0;
  let totalProfit = 0;
  let stockInSpend = 0;

  for (const e of state.entries) {
    if (e.mode === 'cash_sale') {
      cashSales += e.amount;
      totalProfit += e.profit ?? Math.round(e.amount * 0.2);
    } else if (e.mode === 'upi_sale') {
      upiSales += e.amount;
      totalProfit += e.profit ?? Math.round(e.amount * 0.2);
    } else if (e.mode === 'khata_credit') {
      khataCreditToday += e.amount;
      totalProfit += e.profit ?? Math.round(e.amount * 0.2);
    } else if (e.mode === 'khata_payment') {
      khataCollectedToday += e.amount;
    } else if (e.mode === 'stock_in') {
      stockInSpend += e.amount;
    }
  }

  const todaySales = cashSales + upiSales;
  const totalSalesAllModes = cashSales + upiSales + khataCreditToday;
  const cashPct = todaySales > 0 ? Math.round((cashSales / todaySales) * 100) : 0;
  const upiPct = todaySales > 0 ? Math.round((upiSales / todaySales) * 100) : 0;

  const marginPct =
    totalSalesAllModes > 0
      ? Math.min(100, Math.round((totalProfit / totalSalesAllModes) * 100))
      : 0;

  // Khata customers sorted by due descending
  const customersSorted = [...state.customers].sort((a, b) => b.due - a.due);
  const totalKhataDue = state.customers.reduce((acc, c) => acc + Number(c.due || 0), 0);
  const topOverdueCustomers = customersSorted.filter((c) => c.due > 0).slice(0, 4);

  // Stock analysis
  const enrichedStock = state.stock.map((item) => ({
    ...item,
    status: getItemStatus(item),
    marginPct: getItemMarginPct(item),
    ratio: item.target > 0 ? item.qty / item.target : 1,
  }));

  const urgencyOrder = { urgent: 0, low: 1, healthy: 2 };
  const lowStockItems = enrichedStock
    .filter((item) => item.status === 'urgent' || item.status === 'low')
    .sort((a, b) => {
      if (urgencyOrder[a.status] !== urgencyOrder[b.status]) {
        return urgencyOrder[a.status] - urgencyOrder[b.status];
      }
      return a.ratio - b.ratio;
    });

  // Dynamic "What to do next" recommendations
  const actionCards = [];

  const tomato = enrichedStock.find((i) => i.id === 'tomato');
  if (tomato && tomato.status === 'urgent') {
    actionCards.push({
      id: 'act-tomato',
      badgeType: 'urgent',
      badgeEn: 'Urgent',
      badgeKn: 'ತುರ್ತು',
      titleEn: `Restock ${tomato.nameEn}`,
      titleKn: `${tomato.nameKn} ತರಿಸಿ`,
      descEn: `Only ${tomato.qty} ${tomato.unitEn} left (target ${tomato.target} ${tomato.unitEn}). Buy today to avoid losing daily kitchen orders.`,
      descKn: `ಕೇವಲ ${tomato.qty} ${tomato.unitKn} ಉಳಿದಿದೆ (ಗುರಿ ${tomato.target} ${tomato.unitKn}). ದೈನಂದಿನ ಗ್ರಾಹಕರನ್ನು ಕಳೆದುಕೊಳ್ಳದಿರಲು ಇಂದೇ ತರಿಸಿ.`,
      itemId: tomato.id,
    });
  }

  const otherUrgent = lowStockItems.filter((i) => i.status === 'urgent' && i.id !== 'tomato');
  for (const item of otherUrgent.slice(0, tomato?.status === 'urgent' ? 1 : 2)) {
    actionCards.push({
      id: `act-urg-${item.id}`,
      badgeType: 'urgent',
      badgeEn: 'Urgent',
      badgeKn: 'ತುರ್ತು',
      titleEn: `Restock ${item.nameEn}`,
      titleKn: `${item.nameKn} ತರಿಸಿ`,
      descEn: `${item.qty} ${item.unitEn} left out of ${item.target} ${item.unitEn}. Reorder soon before stock runs out.`,
      descKn: `${item.target} ${item.unitKn} ನಲ್ಲಿ ಕೇವಲ ${item.qty} ${item.unitKn} ಇದೆ. ಖಾಲಿಯಾಗುವ ಮುನ್ನ ಮರುಪೂರಣ ಮಾಡಿ.`,
      itemId: item.id,
    });
  }

  const onion = enrichedStock.find((i) => i.id === 'onion');
  if (onion && (onion.status === 'low' || onion.status === 'urgent')) {
    actionCards.push({
      id: 'act-onion',
      badgeType: 'soon',
      badgeEn: 'Soon',
      badgeKn: 'ಶೀಘ್ರ',
      titleEn: `Restock ${onion.nameEn}`,
      titleKn: `${onion.nameKn} ತರಿಸಿ`,
      descEn: `${onion.qty} ${onion.unitEn} in stock (target ${onion.target} ${onion.unitEn}). Plan purchase on next mandi trip.`,
      descKn: `${onion.qty} ${onion.unitKn} ಸ್ಟಾಕ್ ಇದೆ (ಗುರಿ ${onion.target} ${onion.unitKn}). ಮುಂದಿನ ಖರೀದಿಯಲ್ಲಿ ಸೇರಿಸಿ.`,
      itemId: onion.id,
    });
  }

  const milk = enrichedStock.find((i) => i.id === 'nandini-milk');
  if (milk && (milk.status === 'low' || milk.status === 'urgent')) {
    actionCards.push({
      id: 'act-milk-restock',
      badgeType: 'soon',
      badgeEn: 'Soon',
      badgeKn: 'ಶೀಘ್ರ',
      titleEn: `Restock ${milk.nameEn}`,
      titleKn: `${milk.nameKn} ತರಿಸಿ`,
      descEn: `${milk.qty} / ${milk.target} ${milk.unitEn} remaining. Confirm tomorrow morning's dairy crate.`,
      descKn: `${milk.qty} / ${milk.target} ${milk.unitKn} ಉಳಿದಿದೆ. ನಾಳೆ ಬೆಳಗಿನ ಹಾಲಿನ ಕ್ರೇಟ್ ಖಚಿತಪಡಿಸಿ.`,
      itemId: milk.id,
    });
  }

  const thinMarginItem = enrichedStock.find((i) => i.marginPct < 10);
  if (thinMarginItem) {
    actionCards.push({
      id: `act-margin-${thinMarginItem.id}`,
      badgeType: 'urgent',
      badgeEn: 'Urgent',
      badgeKn: 'ತುರ್ತು',
      titleEn: `Thin margin on ${thinMarginItem.nameEn}`,
      titleKn: `${thinMarginItem.nameKn} ಮಾರ್ಜಿನ್ ಕಡಿಮೆ`,
      descEn: `₹${thinMarginItem.buyPrice} buy vs ₹${thinMarginItem.sellPrice} sell (${thinMarginItem.marginPct}%). Pair with biscuits or bread to lift basket profit.`,
      descKn: `₹${thinMarginItem.buyPrice} ಖರೀದಿ ಮತ್ತು ₹${thinMarginItem.sellPrice} ಮಾರಾಟ (${thinMarginItem.marginPct}%). ಲಾಭ ಹೆಚ್ಚಿಸಲು ಬಿಸ್ಕೆಟ್ ಜೊತೆ ಮಾರಾಟ ಮಾಡಿ.`,
      itemId: thinMarginItem.id,
    });
  }

  const turmeric = enrichedStock.find((i) => i.id === 'turmeric');
  if (turmeric && turmeric.slowMoving) {
    actionCards.push({
      id: 'act-turmeric',
      badgeType: 'tip',
      badgeEn: 'Tip',
      badgeKn: 'ಸಲಹೆ',
      titleEn: 'Turmeric powder not moving',
      titleKn: 'ಅರಿಶಿನ ಪುಡಿ ನಿಧಾನವಾಗಿ ಮಾರಾಟವಾಗುತ್ತಿದೆ',
      descEn: `${turmeric.qty} packets sitting on shelf. Place near cooking oil counter to speed up sales.`,
      descKn: `${turmeric.qty} ಪ್ಯಾಕೆಟ್ ಹಾಗೇ ಇದೆ. ವೇಗವಾಗಿ ಮಾರಾಟವಾಗಲು ಅಡುಗೆ ಎಣ್ಣೆ ಬಳಿ ಇಡಿ.`,
      itemId: turmeric.id,
    });
  }

  actionCards.push({
    id: 'act-bundle',
    badgeType: 'tip',
    badgeEn: 'Tip',
    badgeKn: 'ಸಲಹೆ',
    titleEn: 'Bundle tea with sugar',
    titleKn: 'ಚಹಾ ಪುಡಿ ಮತ್ತು ಸಕ್ಕರೆ ಕಾಂಬೊ',
    descEn: 'Offer ₹5 off when customers buy Tea powder + 1 kg Sugar together to boost repeat morning visits.',
    descKn: 'ಚಹಾ ಪುಡಿ ಮತ್ತು 1 ಕೆ.ಜಿ ಸಕ್ಕರೆ ಜೊತೆಯಾಗಿ ತೆಗೆದುಕೊಳ್ಳುವವರಿಗೆ ₹5 ರಿಯಾಯಿತಿ ನೀಡಿ.',
  });

  return {
    todaySales,
    cashSales,
    upiSales,
    cashPct,
    upiPct,
    khataCreditToday,
    khataCollectedToday,
    todayProfit: totalProfit,
    marginPct,
    stockInSpend,
    totalKhataDue,
    topOverdueCustomers,
    lowStockItems,
    lowStockCount: lowStockItems.length,
    enrichedStock,
    actionCards,
  };
}

export function applyTransaction(prevState, tx) {
  const { mode, itemId, qty, amount, customerId, note } = tx;
  const parsedQty = Math.max(0, Number(qty || 0));
  const parsedAmount = Math.max(0, Number(amount || 0));
  if (parsedAmount <= 0) return prevState;

  const nextStock = prevState.stock.map((i) => ({ ...i }));
  const nextCustomers = prevState.customers.map((c) => ({
    ...c,
    history: [...c.history],
  }));

  let matchedItem = itemId ? nextStock.find((i) => i.id === itemId) : null;
  let calculatedProfit = Math.round(parsedAmount * 0.2);

  if (matchedItem) {
    if (mode === 'cash_sale' || mode === 'upi_sale' || mode === 'khata_credit') {
      const effectiveQty = parsedQty > 0 ? parsedQty : Math.max(1, Math.round(parsedAmount / matchedItem.sellPrice));
      matchedItem.qty = Math.max(0, Number((matchedItem.qty - effectiveQty).toFixed(2)));
      const unitMargin = matchedItem.sellPrice - matchedItem.buyPrice;
      calculatedProfit = Math.max(0, Math.round(unitMargin * effectiveQty));
    } else if (mode === 'stock_in') {
      const effectiveQty = parsedQty > 0 ? parsedQty : Math.max(1, Math.round(parsedAmount / matchedItem.buyPrice));
      matchedItem.qty = Number((matchedItem.qty + effectiveQty).toFixed(2));
      calculatedProfit = 0;
    }
  } else if (mode === 'khata_payment' || mode === 'stock_in') {
    calculatedProfit = 0;
  }

  let customerObj = customerId ? nextCustomers.find((c) => c.id === customerId) : null;
  if (customerObj) {
    if (mode === 'khata_credit') {
      customerObj.due = Number((customerObj.due + parsedAmount).toFixed(2));
      customerObj.history.unshift({
        id: `ch-${Date.now()}`,
        type: 'credit',
        amount: parsedAmount,
        labelEn: matchedItem
          ? `${matchedItem.nameEn}${parsedQty ? ` (${parsedQty} ${matchedItem.unitEn})` : ''}`
          : note || 'Khata credit',
        labelKn: matchedItem
          ? `${matchedItem.nameKn}${parsedQty ? ` (${parsedQty} ${matchedItem.unitKn})` : ''}`
          : note || 'ಖಾತಾ ಉಧಾರ',
        dateLabel: 'Today',
      });
    } else if (mode === 'khata_payment') {
      customerObj.due = Math.max(0, Number((customerObj.due - parsedAmount).toFixed(2)));
      customerObj.lastPaidDaysAgo = 0;
      customerObj.history.unshift({
        id: `ch-${Date.now()}`,
        type: 'payment',
        amount: parsedAmount,
        labelEn: note || 'Khata repayment',
        labelKn: note || 'ಖಾತಾ ಪಾವತಿ',
        dateLabel: 'Today',
      });
    }
  }

  const now = new Date();
  const timeLabel = now.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const newEntry = {
    id: `entry-${Date.now()}`,
    mode,
    amount: parsedAmount,
    profit: calculatedProfit,
    qty: parsedQty || 1,
    itemId: matchedItem ? matchedItem.id : null,
    itemNameEn: matchedItem ? matchedItem.nameEn : note || null,
    itemNameKn: matchedItem ? matchedItem.nameKn : note || null,
    customerId: customerObj ? customerObj.id : null,
    customerName: customerObj ? customerObj.name : null,
    timeLabel,
  };

  return {
    stock: nextStock,
    customers: nextCustomers,
    entries: [newEntry, ...prevState.entries],
  };
}

function speakableRupees(amount) {
  return Math.round(Number(amount || 0));
}

export function generateSpeechScripts(metrics, state, lang) {
  const isKn = lang === 'kn';
  const topCustomer = metrics.topOverdueCustomers[0];
  const secondCustomer = metrics.topOverdueCustomers[1];
  const topUrgent = metrics.lowStockItems.slice(0, 3);

  const greeting = isKn
    ? 'ನಮಸ್ಕಾರ, ನಾನು ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಮುನೀಮ್. ವ್ಯಾಪಾರ, ಖಾತಾ ಬಾಕಿ ಅಥವಾ ಸ್ಟಾಕ್ ಬಗ್ಗೆ ಮೈಕ್ ಒತ್ತಿ ನೇರವಾಗಿ ಕೇಳಿ.'
    : 'ನಮಸ್ಕಾರ. I am your Digital Munim. Tap the mic and tell me a sale, udhaar or new stock, or ask me any question about your shop.';

  const sales = isKn
    ? `ಇವತ್ತು ಒಟ್ಟು ${speakableRupees(metrics.todaySales)} ರೂಪಾಯಿ ವ್ಯಾಪಾರ ಆಗಿದೆ. ಇದರಲ್ಲಿ ನಗದು ${speakableRupees(metrics.cashSales)} ರೂಪಾಯಿ ಮತ್ತು ಯುಪಿಐ ${speakableRupees(metrics.upiSales)} ರೂಪಾಯಿ ಬಂದಿದೆ. ಜೊತೆಗೆ ${speakableRupees(metrics.khataCreditToday)} ರೂಪಾಯಿ ಖಾತಾ ಉಧಾರ ಕೊಟ್ಟಿದ್ದೀರಿ.`
    : `Today's total sales are ${formatINR(metrics.todaySales)}. Cash is ${formatINR(metrics.cashSales)} and UPI is ${formatINR(metrics.upiSales)}. Plus ${formatINR(metrics.khataCreditToday)} was recorded on Khata credit today.`;

  const khata = isKn
    ? `ಗ್ರಾಹಕರಿಂದ ಒಟ್ಟು ${speakableRupees(metrics.totalKhataDue)} ರೂಪಾಯಿ ಖಾತಾ ಬಾಕಿ ಬರಬೇಕಿದೆ. ${
        topCustomer ? `ಮೊದಲಿಗೆ ${topCustomer.nameKn} ಅವರಿಂದ ${speakableRupees(topCustomer.due)} ರೂಪಾಯಿ` : ''
      }${secondCustomer ? ` ಮತ್ತು ${secondCustomer.nameKn} ಅವರಿಂದ ${speakableRupees(secondCustomer.due)} ರೂಪಾಯಿ ಬಾಕಿ ಇದೆ.` : '.'} ಅವರಿಗೆ ಇವತ್ತೇ ನೆನಪಿಸುವುದು ಒಳ್ಳೆಯದು.`
    : `Total Khata due across your shop is ${formatINR(metrics.totalKhataDue)}. ${
        topCustomer ? `Highest due is from ${topCustomer.name} at ${formatINR(topCustomer.due)}` : ''
      }${secondCustomer ? `, followed by ${secondCustomer.name} at ${formatINR(secondCustomer.due)}.` : '.'} Send a gentle reminder today.`;

  const stockListEn = topUrgent
    .map((i) => `${i.nameEn} (${i.qty} ${i.unitEn})`)
    .join(', ');
  const stockListKn = topUrgent
    .map((i) => `${i.nameKn}, ${i.qty} ${i.unitKn}`)
    .join(', ');

  const stock = isKn
    ? `ಅಂಗಡಿಯಲ್ಲಿ ${metrics.lowStockCount} ಸಾಮಾನುಗಳ ಸ್ಟಾಕ್ ಕಡಿಮೆ ಆಗಿದೆ. ಮುಖ್ಯವಾಗಿ ${stockListKn || 'ಯಾವುದೂ ಇಲ್ಲ'} ಬೇಗ ತರಿಸಬೇಕಾಗಿದೆ.`
    : `You currently have ${metrics.lowStockCount} low or urgent stock items. Priority restocks needed: ${stockListEn || 'none'}.`;

  const profit = isKn
    ? `ಇವತ್ತಿನ ಅಂದಾಜು ಲಾಭ ${speakableRupees(metrics.todayProfit)} ರೂಪಾಯಿ, ಮಾರ್ಜಿನ್ ಶೇಕಡಾ ${metrics.marginPct} ಇದೆ. ವ್ಯಾಪಾರ ಚೆನ್ನಾಗಿ ನಡೆಯುತ್ತಿದೆ.`
    : `Your estimated profit today is ${formatINR(metrics.todayProfit)} with a ${metrics.marginPct}% margin. Overall shop health looks good.`;

  const debrief = isKn
    ? `ಇವತ್ತಿನ ಪೂರ್ತಿ ಸಾರಾಂಶ: ಒಟ್ಟು ಮಾರಾಟ ${speakableRupees(metrics.todaySales)} ರೂಪಾಯಿ, ಲಾಭ ${speakableRupees(metrics.todayProfit)} ರೂಪಾಯಿ. ಗ್ರಾಹಕರ ಖಾತಾ ಬಾಕಿ ${speakableRupees(metrics.totalKhataDue)} ರೂಪಾಯಿ ಇದೆ, ಮತ್ತು ${metrics.lowStockCount} ವಸ್ತುಗಳನ್ನು ತಕ್ಷಣ ತರಿಸಬೇಕು.`
    : `End of day debrief: Today's sales reached ${formatINR(metrics.todaySales)} with an estimated profit of ${formatINR(metrics.todayProfit)} (${metrics.marginPct}% margin). Total Khata pending is ${formatINR(metrics.totalKhataDue)}, and ${metrics.lowStockCount} items need restocking soon.`;

  return { greeting, sales, khata, stock, profit, debrief };
}

// Convert Kannada numerals (೦-೯) and common Kannada number words to ASCII digits
function normalizeKannadaNumbers(text) {
  const knDigits = { '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4', '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9' };
  let out = text.replace(/[೦-೯]/g, (d) => knDigits[d] || d);

  const wordMap = {
    'ಒಂದು': '1',
    'ಎರಡು': '2',
    'ಮೂರು': '3',
    'ನಾಲ್ಕು': '4',
    'ಐದು': '5',
    'ಆರು': '6',
    'ಏಳು': '7',
    'ಎಂಟು': '8',
    'ಒಂಬತ್ತು': '9',
    'ಹತ್ತು': '10',
    'ಇಪ್ಪತ್ತು': '20',
    'ಐವತ್ತು': '50',
    'ನೂರು': '100',
    'ondu': '1',
    'eradu': '2',
    'mooru': '3',
    'nalku': '4',
    'aidu': '5',
    'hatthu': '10',
  };
  for (const [word, digit] of Object.entries(wordMap)) {
    out = out.replace(new RegExp(`(^|\\s)${word}(?=\\s|$)`, 'gi'), `$1${digit}`);
  }
  return out;
}

function findMatchingItem(text, lower, stock, learnedAliases = {}) {
  // 1. Check learned aliases first
  for (const [phrase, itemId] of Object.entries(learnedAliases)) {
    if (lower.includes(phrase.toLowerCase())) {
      const found = stock.find((i) => i.id === itemId);
      if (found) return found;
    }
  }
  // 2. Check built-in item names & aliases (longest match wins so "sunflower oil" beats "oil")
  let bestMatch = null;
  let bestLen = 0;
  for (const item of stock) {
    const candidates = [item.nameEn, item.nameKn, ...(item.aliases || [])];
    for (const c of candidates) {
      if (!c) continue;
      const cl = c.toLowerCase();
      if ((lower.includes(cl) || text.includes(c)) && cl.length > bestLen) {
        bestMatch = item;
        bestLen = cl.length;
      }
    }
  }
  return bestMatch;
}

function findMatchingCustomer(text, lower, customers) {
  return customers.find((c) => {
    const firstName = c.name.split(' ')[0].toLowerCase();
    return (
      lower.includes(c.name.toLowerCase()) ||
      lower.includes(firstName) ||
      (c.nameKn && text.includes(c.nameKn))
    );
  });
}

function toTitleCase(str) {
  return (str || '')
    .trim()
    .split(/\s+/)
    .map((w) => (/^[a-z]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

function cleanPersonName(raw) {
  let name = (raw || '')
    .replace(/\b(to|in|into|the|for|with|and|a|an|please|sir|munim|book|khata|katha|kata|account|customer|new|named|called|name|due|balance|credit|udhaar|phone|mobile|number|upi)\b/gi, ' ')
    .replace(/(ಕ್ರಿಯೇಟ್|ಆಡ್|ನ್ಯೂ|ಓಪನ್|ಮೇಕ್|ಕಸ್ಟಮರ್|ಅಕೌಂಟ್|ನೇಮ್|ಬುಕ್|ಎ|ಹೊಸ|ಗ್ರಾಹಕ|ಗ್ರಾಹಕರನ್ನು|ಗ್ರಾಹಕರ|ಹೆಸರಿನಲ್ಲಿ|ಹೆಸರಲ್ಲಿ|ಹೆಸರು|ಅವರ|ಅನ್ನು|ಪುಸ್ತಕಕ್ಕೆ|ಖಾತಾ|ಖಾತೆಗೆ|ಖಾತೆ|ಸೇರಿಸು|ಸೇರಿಸಿ|ಮಾಡು|ಮಾಡಿ|ತೆರೆ|ತೆರೆಯಿರಿ|ಉಧಾರ|ಬಾಕಿ)/g, ' ')
    .replace(/\s+(ಗೆ|ನ|ಅಲ್ಲಿ|ನಲ್ಲಿ)\b/g, ' ')
    .replace(/[₹.,:!?'"0-9೦-೯-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return name.length >= 2 ? toTitleCase(name) : '';
}

function extractPhoneAndUpi(text) {
  const digits = text.replace(/\s+/g, '').match(/(?:\+91)?([6-9]\d{9})/);
  const phone = digits ? `${digits[1].slice(0, 5)} ${digits[1].slice(5)}` : 'Not added';
  const upiMatch = text.match(/\b([a-zA-Z0-9._-]+@[a-zA-Z0-9]+)\b/);
  const upiId = upiMatch ? upiMatch[1] : '';
  return { phone, upiId };
}

function extractCreateCustomerCommand(original, normalized, lower) {
  // Pattern 1: English "create/add/open/make [a/new] customer [named] <name> ..."
  const enCust = normalized.match(
    /(?:create|add|open|register|make|new)\s+(?:a\s+|an\s+|new\s+)?(?:customer|khata|katha|kata|account)(?:\s+(?:named|called|name))?\s+(.+)$/i
  );
  // Pattern 2: English "add/create <name> to/in khata/katha [book]"
  const enToKhata = normalized.match(
    /(?:add|create|put|register)\s+(.+?)\s+(?:to|in|into|on)\s+(?:the\s+)?(?:khata|katha|kata)(?:\s+book)?(.*)$/i
  );
  // Pattern 3: Kannada / Kannada-phonetic English:
  // e.g. "ಕ್ರಿಯೇಟ್ ಎ ಕಸ್ಟಮರ್ ಅನಿರುದ್ಧ್", "ಹೊಸ ಗ್ರಾಹಕ ಕಿರಣ್ ಸೇರಿಸಿ"
  const knAfter = normalized.match(
    /^(?:(?:ಕ್ರಿಯೇಟ್|ಆಡ್|ನ್ಯೂ|ಓಪನ್|ಹೊಸ)\s+(?:ಎ\s+)?)?(?:ಗ್ರಾಹಕ|ಗ್ರಾಹಕರನ್ನು|ಕಸ್ಟಮರ್|ಖಾತಾ|ಖಾತೆ|ಅಕೌಂಟ್)(?:\s+(?:ಹೆಸರು|ನೇಮ್))?\s+(.+?)(?:\s+(?:ಸೇರಿಸು|ಸೇರಿಸಿ|ಮಾಡು|ಮಾಡಿ|ತೆರೆ|ತೆರೆಯಿರಿ|ಕ್ರಿಯೇಟ್|ಆಡ್))?$/
  );
  // Pattern 4: Kannada "<name> ಹೊಸ ಗ್ರಾಹಕ ಸೇರಿಸು" / "<name> ಕಸ್ಟಮರ್ ಆಡ್ ಮಾಡು" / "<name> ಹೆಸರಲ್ಲಿ ಖಾತಾ ತೆರೆ"
  const knBefore = normalized.match(
    /^(.+?)\s+(?:(?:ಅವರ|ಅನ್ನು|ಗೆ|ನ)\s+)?(?:(?:ಹೊಸ|ನ್ಯೂ)\s+)?(?:ಗ್ರಾಹಕ|ಗ್ರಾಹಕರನ್ನು|ಕಸ್ಟಮರ್|ಖಾತಾ|ಖಾತೆಗೆ|ಖಾತೆ|ಅಕೌಂಟ್|ಹೆಸರಿನಲ್ಲಿ|ಹೆಸರಲ್ಲಿ)(.*)$/
  );

  // Guard: avoid firing when user is asking a question like "who is in khata" or "khata due"
  if (
    /(\bhow\b|\bwhat\b|\bwho\b|\bdue\b|\bowe\b|\bshow\b|\bopen\b\s+(?:khata|katha|book)$)/i.test(lower) &&
    !/(create|add|new|register|make|ಸೇರಿಸ|ಮಾಡು|ತೆರೆ|ಕ್ರಿಯೇಟ್|ಆಡ್)/i.test(lower)
  ) {
    return null;
  }

  let candidate = '';
  let tail = normalized;
  if (enCust) {
    candidate = enCust[1];
    tail = enCust[1];
  } else if (enToKhata) {
    candidate = enToKhata[1];
    tail = `${enToKhata[1]} ${enToKhata[2] || ''}`;
  } else if (
    knAfter &&
    /(ಸೇರಿಸು|ಸೇರಿಸಿ|ಮಾಡು|ಮಾಡಿ|ತೆರೆ|ತೆರೆಯಿರಿ|ಕ್ರಿಯೇಟ್|ಆಡ್|ಹೊಸ\s+ಗ್ರಾಹಕ|ನ್ಯೂ\s+ಕಸ್ಟಮರ್|ಕಸ್ಟಮರ್)/.test(normalized)
  ) {
    candidate = knAfter[1];
    tail = normalized;
  } else if (
    knBefore &&
    /(ಸೇರಿಸು|ಸೇರಿಸಿ|ಮಾಡು|ಮಾಡಿ|ತೆರೆ|ತೆರೆಯಿರಿ|ಕ್ರಿಯೇಟ್|ಆಡ್|ಓಪನ್|ಹೊಸ\s+ಗ್ರಾಹಕ|ಕಸ್ಟಮರ್)/.test(normalized)
  ) {
    candidate = knBefore[1];
    tail = normalized;
  } else {
    return null;
  }

  // Strip phone, upi, and opening due before extracting name
  const { phone, upiId } = extractPhoneAndUpi(tail);
  const stripPhoneUpi = (s) =>
    s
      .replace(/\b[a-zA-Z0-9._-]+@[a-zA-Z0-9]+\b/g, ' ')
      .replace(/(?:\+91)?[\s-]*[6-9]\d{4}[\s-]*\d{5}/g, ' ');

  const withoutPhoneUpi = stripPhoneUpi(candidate);
  const tailWithoutPhoneUpi = stripPhoneUpi(tail);

  const dueMatch =
    tailWithoutPhoneUpi.match(/(?:due|balance|credit|udhaar|opening|rs|₹|ಬಾಕಿ|ಉಧಾರ|ರೂಪಾಯಿ)\s*(\d+(?:\.\d+)?)/i) ||
    tailWithoutPhoneUpi.match(/(\d+(?:\.\d+)?)\s*(?:due|balance|credit|udhaar|rs|₹|ಬಾಕಿ|ಉಧಾರ|ರೂಪಾಯಿ)/i);
  const due = dueMatch ? Math.max(0, Number(dueMatch[1])) : 0;

  const name = cleanPersonName(withoutPhoneUpi);
  if (!name) return null;

  return {
    kind: 'create_customer',
    name,
    phone,
    upiId,
    due,
  };
}

function extractAddProductCommand(normalized, lower) {
  const matchEn = normalized.match(
    /(?:create|add)\s+(?:a\s+|new\s+)?(?:item|product|stock\s+item)\s+(?:named\s+|called\s+)?(.+)$/i
  );
  const matchKn = normalized.match(
    /(?:ಹೊಸ\s+)?(?:ವಸ್ತು|ಸಾಮಾನು)\s+(.+?)(?:\s+(?:ಸೇರಿಸು|ಸೇರಿಸಿ))?$/
  );
  if (!matchEn && !matchKn) return null;

  const body = (matchEn ? matchEn[1] : matchKn[1]).trim();
  const buyMatch = body.match(/(?:buy|cost|purchase)\s*(?:price)?\s*(?:at|is|of|₹|rs)?\s*(\d+(?:\.\d+)?)/i);
  const sellMatch = body.match(/(?:sell|selling|price|rate|mrp|ಬೆಲೆ)\s*(?:at|is|of|₹|rs)?\s*(\d+(?:\.\d+)?)/i);
  const qtyMatch = body.match(/(?:qty|quantity|stock|ಸ್ಟಾಕ್)\s*(?:is|of)?\s*(\d+(?:\.\d+)?)/i);

  const unitMatch = body.match(/\b(kg|packet|packets|litre|litres|piece|pieces|box|bottle)\b/i);
  const unitEn = unitMatch
    ? unitMatch[1].toLowerCase().replace(/s$/, '')
    : 'packet';
  const unitKnMap = { kg: 'ಕೆ.ಜಿ', packet: 'ಪ್ಯಾಕೆಟ್', litre: 'ಲೀಟರ್', piece: 'ತುಂಡು', box: 'ಬಾಕ್ಸ್', bottle: 'ಬಾಟಲ್' };

  const nums = body.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
  const sellPrice = sellMatch ? Number(sellMatch[1]) : (nums[0] || 20);
  const buyPrice = buyMatch ? Number(buyMatch[1]) : Math.max(1, Math.round(sellPrice * 0.8));
  const qty = qtyMatch ? Number(qtyMatch[1]) : 10;

  const rawName = body
    .replace(/\b(buy|cost|purchase|sell|selling|price|rate|mrp|qty|quantity|stock|target|unit|at|is|of|with|and|rs|kg|packet|packets|litre|litres|piece|pieces|box|bottle)\b/gi, ' ')
    .replace(/(ಬೆಲೆ|ಸ್ಟಾಕ್|ಖರೀದಿ|ಮಾರಾಟ|ರೂಪಾಯಿ)/g, ' ')
    .replace(/[₹.,:0-9-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (rawName.length < 2) return null;

  return {
    kind: 'create_product',
    name: toTitleCase(rawName),
    buyPrice,
    sellPrice,
    qty,
    unitEn,
    unitKn: unitKnMap[unitEn] || 'ಪ್ಯಾಕೆಟ್',
  };
}

function extractUpdateProductCommand(normalized, lower, matchedItem) {
  if (!matchedItem) return null;
  const isUpdateVerb = /\b(set|change|update|make|revise)\b/i.test(lower) || /(ಮಾಡು|ಮಾಡಿ|ಬದಲಿಸು|ಬದಲಿಸಿ)/.test(normalized);
  if (!isUpdateVerb) return null;

  const nums = lower.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
  if (nums.length === 0) return null;
  const val = nums[nums.length - 1];

  if (/\b(buy|cost|purchase)\b|ಖರೀದಿ/i.test(lower)) {
    return { kind: 'update_product', item: matchedItem, updates: { buyPrice: Math.max(1, val) }, field: 'buyPrice', value: val };
  }
  if (/\b(sell|price|rate|mrp)\b|ಬೆಲೆ|ರೇಟ್/i.test(lower)) {
    return { kind: 'update_product', item: matchedItem, updates: { sellPrice: Math.max(1, val) }, field: 'sellPrice', value: val };
  }
  if (/\b(stock|qty|quantity)\b|ಸ್ಟಾಕ್/i.test(lower)) {
    return { kind: 'update_product', item: matchedItem, updates: { qty: Math.max(0, val) }, field: 'qty', value: val };
  }
  if (/\b(target|reorder)\b|ಗುರಿ/i.test(lower)) {
    return { kind: 'update_product', item: matchedItem, updates: { target: Math.max(1, val) }, field: 'target', value: val };
  }
  return null;
}

function extractNavigationOrUiCommand(lower, normalized) {
  if (/(show\s+qr|qr\s+code|upi\s+qr|flip\s+qr|ಕ್ಯೂಆರ್|ಕ್ಯೂ ಆರ್|qr ತೋರಿಸಿ)/i.test(lower)) {
    return { kind: 'show_qr' };
  }
  if (/(switch to kannada|kannada mode|speak kannada|speak in kannada|ಕನ್ನಡ ಮಾಡು|ಕನ್ನಡ ಮಾಡಿ|ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡು)/i.test(lower)) {
    return { kind: 'set_lang', targetLang: 'kn' };
  }
  if (/(switch to english|english mode|speak english|speak in english|ಇಂಗ್ಲಿಷ್ ಮಾಡು|ಇಂಗ್ಲಿಷ್ ಮಾಡಿ)/i.test(lower)) {
    return { kind: 'set_lang', targetLang: 'en' };
  }
  if (/(reset demo|clear all data|ಡೆಮೊ ಮರುಹೊಂದಿಸಿ)/i.test(lower)) {
    return { kind: 'reset_demo' };
  }
  if (/^(open|show|go to|view)\s+(the\s+)?(khata|katha|kata)(\s+book)?$|^ಖಾತಾ\s*(ತೋರಿಸಿ|ತೆರೆ|ತೆರೆಯಿರಿ)$/i.test(lower.trim())) {
    return { kind: 'navigate', tab: 'khata' };
  }
  if (/^(open|show|go to|view)\s+(the\s+)?stock$|^ಸ್ಟಾಕ್\s*(ತೋರಿಸಿ|ತೆರೆ|ತೆರೆಯಿರಿ)$/i.test(lower.trim())) {
    return { kind: 'navigate', tab: 'stock' };
  }
  if (/^(open|show|go to|view)\s+(the\s+)?(day\s+)?summary$|^ದಿನದ\s+ಸಾರಾಂಶ\s*(ತೋರಿಸಿ|ತೆರೆ)?$|^ಸಾರಾಂಶ\s*ತೋರಿಸಿ$/i.test(lower.trim())) {
    return { kind: 'navigate', tab: 'summary' };
  }
  if (/^(open|show|go to|view)\s+(the\s+)?(notebook|home|dashboard)$|^ನೋಟ್‌ಬುಕ್\s*(ತೋರಿಸಿ|ತೆರೆ)$/i.test(lower.trim())) {
    return { kind: 'navigate', tab: 'notebook' };
  }
  return null;
}

export function processMunimInput(rawText, state, metrics, lang, learnedAliases = {}) {
  const original = (rawText || '').trim();
  if (!original) return null;

  const normalized = normalizeKannadaNumbers(original);
  const lower = normalized.toLowerCase();

  // 0a. UI Navigation / Language / Reset commands
  const uiCmd = extractNavigationOrUiCommand(lower, normalized);
  if (uiCmd) return uiCmd;

  // 0b. Teach Munim local slang: "remember kanda means onion" / "ನೆನಪಿಡು ... ಅಂದರೆ ..."
  const teachMatchEn = lower.match(/(?:remember|teach|learn)\s+["']?(.+?)["']?\s+(?:means|is|=)\s+["']?(.+?)["']?$/i);
  const teachMatchKn = normalized.match(/ನೆನಪಿಡು\s+(.+?)\s+ಅಂದರೆ\s+(.+)$/);
  if (teachMatchEn || teachMatchKn) {
    const customWord = (teachMatchEn ? teachMatchEn[1] : teachMatchKn[1]).trim();
    const targetPhrase = (teachMatchEn ? teachMatchEn[2] : teachMatchKn[2]).trim();
    const targetItem = findMatchingItem(targetPhrase, targetPhrase.toLowerCase(), state.stock, learnedAliases);
    if (targetItem) {
      return {
        kind: 'learn',
        customWord,
        item: targetItem,
        reply:
          lang === 'kn'
            ? `ಸರಿ, ನೆನಪಿಟ್ಟುಕೊಂಡಿದ್ದೇನೆ! ಇನ್ನು ಮುಂದೆ "${customWord}" ಅಂದರೆ ${targetItem.nameKn} ಎಂದು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತೇನೆ.`
            : `Got it! I have learned that "${customWord}" means ${targetItem.nameEn}.`,
      };
    }
  }

  // 0c. Create Customer in Khata Book ("create a customer Anirudh", "add Anirudh to katha book", etc.)
  const createCustCmd = extractCreateCustomerCommand(original, normalized, lower);
  if (createCustCmd) {
    const existing = findMatchingCustomer(createCustCmd.name, createCustCmd.name.toLowerCase(), state.customers);
    if (existing) {
      return {
        kind: 'answer',
        highlightCard: 'khata',
        reply:
          lang === 'kn'
            ? `${existing.nameKn} ಈಗಾಗಲೇ ಖಾತಾ ಪುಸ್ತಕದಲ್ಲಿದ್ದಾರೆ. ಅವರ ಬಾಕಿ ${speakableRupees(existing.due)} ರೂಪಾಯಿ ಇದೆ.`
            : `${existing.name} is already in your Khata book with a balance of ${formatINR(existing.due)}.`,
      };
    }
    return createCustCmd;
  }

  // 0d. Add new stock item ("add new item Bread price 40")
  const addProdCmd = extractAddProductCommand(normalized, lower);
  if (addProdCmd) {
    return addProdCmd;
  }

  const matchedItem = findMatchingItem(normalized, lower, state.stock, learnedAliases);
  const matchedCustomer = findMatchingCustomer(normalized, lower, state.customers);
  const nums = lower.match(/\d+(\.\d+)?/g)?.map(Number) || [];

  // 0e. Update existing stock item price or quantity ("set tomato price to 40")
  const updateProdCmd = extractUpdateProductCommand(normalized, lower, matchedItem);
  if (updateProdCmd) {
    return updateProdCmd;
  }

  // 0f. Full settlement of a customer's Khata ("settle Chandrakala due", "Ramesh paid full")
  if (
    matchedCustomer &&
    (/\b(settle|clear|full|all)\b/i.test(lower) || /(ಪೂರ್ತಿ|ಚುಕ್ತಾ|ಎಲ್ಲಾ)/.test(normalized)) &&
    (/\b(paid|payment|settle|clear|khata|katha|due)\b/i.test(lower) || /(ಪಾವತಿ|ಚುಕ್ತಾ|ಖಾತಾ|ಬಾಕಿ)/.test(normalized))
  ) {
    if (matchedCustomer.due <= 0) {
      return {
        kind: 'answer',
        highlightCard: 'khata',
        reply:
          lang === 'kn'
            ? `${matchedCustomer.nameKn} ಅವರ ಖಾತಾ ಈಗಾಗಲೇ ಚುಕ್ತಾ ಆಗಿದೆ.`
            : `${matchedCustomer.name}'s Khata balance is already ₹0.`,
      };
    }
    return {
      kind: 'transaction',
      tx: {
        mode: 'khata_payment',
        itemId: null,
        qty: 1,
        amount: matchedCustomer.due,
        customerId: matchedCustomer.id,
        note: 'Full settlement',
      },
      matchedItem: null,
      targetCustomer: matchedCustomer,
    };
  }

  const isQuestion =
    original.includes('?') ||
    /(\bhow\b|\bwhat\b|\bwhich\b|\bwho\b|\bmuch\b|\bmany\b|\bprice\b|\brate\b|\bcost\b|\bmargin\b|\bstock\b|\bleft\b|\bbalance\b|\bowe\b|\bdue\b|\btell\b|\bcheck\b|\bshow\b|\bexplain\b|\blist\b)/i.test(lower) ||
    /(ಎಷ್ಟು|ಯಾವ|ಯಾರು|ಬೆಲೆ|ರೇಟ್|ಸ್ಟಾಕ್|ಉಳಿದಿದೆ|ಬಾಕಿ|ಲಾಭ|ಹೇಳಿ|ತೋರಿಸಿ|ಯಾಕೆ|ಏನು|yeshtu|eshtu|yavudu|bele|yaru|baki)/.test(lower);

  const hasTransactionVerb =
    /(\bsold\b|\bsell\b|\bsale\b|\bbought\b|\bpaid\b|\bpayment\b|\bcredit\b|\budhaar\b|\breceived\b|\badd\b|\brecord\b|\bstock in\b|\bgive\b|\bgave\b)/i.test(lower) ||
    /(ಮಾರಾಟ|ತಗೊಂಡ್ರು|ಕೊಟ್ಟರು|ಪಾವತಿ|ಉಧಾರ|ಬರೆದುಕೋ|ಹಾಕು|ಸೇರಿಸು|ಬಂದಿದೆ)/.test(lower);

  // 1. Conversational Q&A
  if ((isQuestion || nums.length === 0) && !hasTransactionVerb) {
    if (matchedCustomer) {
      const c = matchedCustomer;
      const reply =
        lang === 'kn'
          ? `${c.nameKn} ಅವರ ಖಾತಾ ಬಾಕಿ ${speakableRupees(c.due)} ರೂಪಾಯಿ ಇದೆ. ಫೋನ್ ನಂಬರ್ ${c.phone}. ಕೊನೆಯ ಪಾವತಿ ${c.lastPaidDaysAgo === 0 ? 'ಇಂದೇ' : `${c.lastPaidDaysAgo} ದಿನಗಳ ಹಿಂದೆ`} ಆಗಿದೆ.`
          : `${c.name} currently owes ${formatINR(c.due)} on Khata. Phone is ${c.phone}${c.upiId ? `, UPI ${c.upiId}` : ''}, and last payment was ${c.lastPaidDaysAgo === 0 ? 'today' : `${c.lastPaidDaysAgo} days ago`}.`;
      return { kind: 'answer', highlightCard: 'khata', reply };
    }

    if (matchedItem) {
      const marginPct = getItemMarginPct(matchedItem);
      const status = getItemStatus(matchedItem);
      const statusEn = status === 'urgent' ? 'Urgent restock needed' : status === 'low' ? 'Running low' : 'Healthy stock';
      const statusKn = status === 'urgent' ? 'ತಕ್ಷಣ ತರಿಸಬೇಕು' : status === 'low' ? 'ಕಡಿಮೆಯಾಗುತ್ತಿದೆ' : 'ಸ್ಟಾಕ್ ಚೆನ್ನಾಗಿದೆ';

      const reply =
        lang === 'kn'
          ? `${matchedItem.nameKn} ಸ್ಟಾಕ್ ಈಗ ${matchedItem.qty} ${matchedItem.unitKn} ಇದೆ (ಗುರಿ ${matchedItem.target} ${matchedItem.unitKn}, ${statusKn}). ಖರೀದಿ ಬೆಲೆ ${matchedItem.buyPrice} ರೂಪಾಯಿ, ಮಾರಾಟ ಬೆಲೆ ${matchedItem.sellPrice} ರೂಪಾಯಿ, ಮಾರ್ಜಿನ್ ಶೇಕಡಾ ${marginPct}.`
          : `${matchedItem.nameEn} has ${matchedItem.qty} ${matchedItem.unitEn} in stock (target ${matchedItem.target} ${matchedItem.unitEn}, ${statusEn}). Buy price is ₹${matchedItem.buyPrice}, sell price is ₹${matchedItem.sellPrice}, which is a ${marginPct}% margin.`;
      return { kind: 'answer', highlightCard: 'stock', reply };
    }

    if (
      lower.includes('khata') ||
      lower.includes('katha') ||
      lower.includes('due') ||
      lower.includes('owe') ||
      lower.includes('baki') ||
      lower.includes('ಬಾಕಿ') ||
      lower.includes('ಖಾತಾ') ||
      lower.includes('ಉಧಾರ')
    ) {
      return { kind: 'query', target: 'khata' };
    }

    if (
      lower.includes('low') ||
      lower.includes('stock') ||
      lower.includes('restock') ||
      lower.includes('out of stock') ||
      lower.includes('order') ||
      lower.includes('buy') ||
      lower.includes('ಕಡಿಮೆ') ||
      lower.includes('ದಾಸ್ತಾನು') ||
      lower.includes('ಖಾಲಿ') ||
      lower.includes('ತರಿಸಬೇಕು') ||
      lower.includes('ಸಾಮಾನು')
    ) {
      return { kind: 'query', target: 'stock' };
    }

    if (
      lower.includes('profit') ||
      lower.includes('margin') ||
      lower.includes('earn') ||
      lower.includes('ಲಾಭ') ||
      lower.includes('ಮಾರ್ಜಿನ್')
    ) {
      return { kind: 'query', target: 'profit' };
    }

    if (
      lower.includes('sale') ||
      lower.includes('cash') ||
      lower.includes('upi') ||
      lower.includes('ಮಾರಾಟ') ||
      lower.includes('ವ್ಯಾಪಾರ') ||
      lower.includes('ನಗದು') ||
      lower.includes('ಯುಪಿಐ')
    ) {
      return { kind: 'query', target: 'sales' };
    }

    if (
      lower.includes('summary') ||
      lower.includes('debrief') ||
      lower.includes('day') ||
      lower.includes('explain') ||
      lower.includes('ಸಾರಾಂಶ') ||
      lower.includes('ವಿವರಿಸಿ') ||
      lower.includes('ದಿನದ')
    ) {
      return { kind: 'query', target: 'debrief' };
    }

    if (lower.includes('hello') || lower.includes('hi') || lower.includes('namaskara') || lower.includes('ನಮಸ್ಕಾರ') || lower.includes('help')) {
      return {
        kind: 'answer',
        highlightCard: null,
        reply:
          lang === 'kn'
            ? 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ಅಂಗಡಿ ಲೆಕ್ಕಾಚಾರಕ್ಕೆ ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. "ಅನಿರುದ್ಧ್ ಹೊಸ ಗ್ರಾಹಕ ಸೇರಿಸು", "ಟೊಮೇಟೊ ಎಷ್ಟಿದೆ?", ಅಥವಾ "2 ಕೆಜಿ ಈರುಳ್ಳಿ ನಗದು" ಎಂದು ಕೇಳಿ.'
            : 'Namaskara! Say things like "Create customer Anirudh", "Anirudh khata 150", "How much Tomato left?", or "2 kg onion cash".',
      };
    }
  }

  // 2. Transaction Parsing (Cash sale, UPI sale, Khata credit, Khata payment, Stock in)
  let mode = 'cash_sale';
  if (
    lower.includes('paid') ||
    lower.includes('payment') ||
    lower.includes('received') ||
    lower.includes('ಪಾವತಿ') ||
    lower.includes('ಕೊಟ್ಟರು') ||
    lower.includes('ಜಮಾ')
  ) {
    mode = 'khata_payment';
  } else if (
    lower.includes('khata') ||
    lower.includes('katha') ||
    lower.includes('udhaar') ||
    lower.includes('credit') ||
    lower.includes('baki') ||
    lower.includes('ಉಧಾರ') ||
    lower.includes('ಖಾತಾ') ||
    lower.includes('ಬಾಕಿ')
  ) {
    mode = 'khata_credit';
  } else if (
    lower.includes('stock in') ||
    lower.includes('restock') ||
    lower.includes('bought') ||
    lower.includes('purchased') ||
    lower.includes('ಹೊಸ ಸ್ಟಾಕ್') ||
    lower.includes('ತರಿಸಿದೆ')
  ) {
    mode = 'stock_in';
  } else if (
    lower.includes('upi') ||
    lower.includes('gpay') ||
    lower.includes('google pay') ||
    lower.includes('phonepe') ||
    lower.includes('paytm') ||
    lower.includes('ಯುಪಿಐ') ||
    lower.includes('ಫೋನ್ ಪೇ')
  ) {
    mode = 'upi_sale';
  }

  let qty = 1;
  let amount = 0;

  if (matchedItem && nums.length === 1) {
    const val = nums[0];
    if (val <= 20 && !lower.includes('rs') && !lower.includes('rupee') && !lower.includes('₹') && !lower.includes('ರೂಪಾಯಿ')) {
      qty = val;
      amount = Math.round(qty * (mode === 'stock_in' ? matchedItem.buyPrice : matchedItem.sellPrice));
    } else {
      amount = val;
      qty = Math.max(1, Math.round(amount / matchedItem.sellPrice));
    }
  } else if (nums.length >= 2) {
    qty = nums[0];
    amount = nums[1];
  } else if (nums.length === 1) {
    amount = nums[0];
  } else if (matchedItem) {
    qty = 1;
    amount = mode === 'stock_in' ? matchedItem.buyPrice : matchedItem.sellPrice;
  }

  if (amount <= 0) {
    return {
      kind: 'unrecognized',
      rawText: original,
    };
  }

  // If this is a Khata credit for an unseen customer name (e.g. "Anirudh khata 150"),
  // extract the new name instead of silently attributing it to Chandrakala!
  let newCustomerName = null;
  if ((mode === 'khata_credit' || mode === 'khata_payment') && !matchedCustomer) {
    let stripped = normalized
      .replace(/\b(give|gave|add|record|put|credit|udhaar|khata|katha|kata|paid|payment|received|to|for|from|rs|rupees|rupee|in|on)\b/gi, ' ')
      .replace(/(ಕೊಟ್ಟರು|ಪಾವತಿ|ಉಧಾರ|ಖಾತಾ|ಬಾಕಿ|ರೂಪಾಯಿ|ಸೇರಿಸು|ಬರೆದುಕೋ)/g, ' ');
    if (matchedItem) {
      for (const a of [matchedItem.nameEn, matchedItem.nameKn, ...(matchedItem.aliases || [])]) {
        if (a) stripped = stripped.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
      }
    }
    const candidateName = cleanPersonName(stripped);
    if (candidateName && mode === 'khata_credit') {
      newCustomerName = candidateName;
    }
  }

  const targetCustomer =
    matchedCustomer ||
    (!newCustomerName && (mode === 'khata_credit' || mode === 'khata_payment') ? state.customers[0] : null);

  return {
    kind: 'transaction',
    newCustomerName,
    tx: {
      mode,
      itemId: matchedItem ? matchedItem.id : null,
      qty,
      amount,
      customerId: targetCustomer ? targetCustomer.id : null,
      note: matchedItem ? null : original,
    },
    matchedItem,
    targetCustomer,
  };
}

// Keep backward-compatible alias if imported anywhere
export function parseVoiceCommand(rawText, state, lang) {
  const metrics = computeDashboardMetrics(state);
  return processMunimInput(rawText, state, metrics, lang, {});
}
