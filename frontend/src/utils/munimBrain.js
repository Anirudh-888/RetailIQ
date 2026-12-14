import { formatINR, getItemMarginPct, getItemStatus } from './storeLogic.js';

/**
 * Trained dataset of shopkeeper questions & phrases across English, Kannada, and Kanglish.
 * Each intent defines representative training sentences and weighted keywords so natural variations
 * (e.g. "give me all the details of the sale today", "what items are running low", "ಇವತ್ತಿನ ವ್ಯಾಪಾರ ವಿವರ ಕೊಡಿ")
 * match accurately.
 */
export const TRAINED_INTENTS = [
  {
    intent: 'sales_details',
    highlightCard: 'sales',
    examples: [
      'give me all the details of the sale today',
      'tell me all details of today sales',
      'what are today sales details',
      'how much did we sell today',
      'today total sales report',
      'show me today sales breakdown',
      'how was sales today',
      'ಇವತ್ತಿನ ಮಾರಾಟದ ಎಲ್ಲಾ ವಿವರ ಕೊಡಿ',
      'ಇಂದಿನ ಮಾರಾಟ ವಿವರ ಹೇಳಿ',
      'ಇವತ್ತು ಎಷ್ಟು ವ್ಯಾಪಾರ ಆಗಿದೆ',
      'ಇಂದಿನ ಒಟ್ಟು ಮಾರಾಟ ಎಷ್ಟು',
      'ivattina vyapara yeshtu',
    ],
    keywords: ['sale', 'sales', 'sell', 'sold', 'revenue', 'turnover', 'vyapara', 'ಮಾರಾಟ', 'ವ್ಯಾಪಾರ', 'details', 'detail', 'breakdown', 'report', 'ವಿವರ'],
  },
  {
    intent: 'cash_upi_split',
    highlightCard: 'sales',
    examples: [
      'how much cash and upi today',
      'how much cash did we get today',
      'how much upi payment today',
      'cash vs upi sales',
      'online payment total today',
      'ಇವತ್ತು ನಗದು ಎಷ್ಟು ಬಂದಿದೆ',
      'ಯುಪಿಐ ಮಾರಾಟ ಎಷ್ಟು',
      'ನಗದು ಮತ್ತು ಯುಪಿಐ ವಿವರ',
    ],
    keywords: ['cash', 'upi', 'gpay', 'phonepe', 'online', 'digital', 'ನಗದು', 'ಯುಪಿಐ'],
  },
  {
    intent: 'recent_entries',
    highlightCard: 'sales',
    examples: [
      'what entries are in the notebook today',
      'show today transactions',
      'what was the last sale',
      'list recent entries today',
      'how many bills today',
      'ಇಂದಿನ ನೋಟ್‌ಬುಕ್ ಎಂಟ್ರಿಗಳು ಯಾವುವು',
      'ಕೊನೆಯ ಮಾರಾಟ ಯಾವುದು',
      'ಇವತ್ತಿನ ವಹಿವಾಟು ತೋರಿಸಿ',
    ],
    keywords: ['entries', 'entry', 'notebook', 'transaction', 'transactions', 'bill', 'bills', 'last', 'recent', 'list', 'ನೋಟ್‌ಬುಕ್', 'ಎಂಟ್ರಿ', 'ವಹಿವಾಟು', 'ಕೊನೆಯ'],
  },
  {
    intent: 'profit_margin',
    highlightCard: 'profit',
    examples: [
      'what is my profit today',
      'how much profit did i make',
      'tell me profit and margin',
      'give me profit details',
      'how much did i earn today',
      'ಇವತ್ತಿನ ಲಾಭ ಎಷ್ಟು',
      'ಇಂದು ಎಷ್ಟು ಸಂಪಾದನೆ ಆಯಿತು',
      'ಲಾಭ ಮತ್ತು ಮಾರ್ಜಿನ್ ಹೇಳಿ',
      'ivattina labha yeshtu',
    ],
    keywords: ['profit', 'margin', 'earn', 'earned', 'earning', 'income', 'labha', 'ಲಾಭ', 'ಮಾರ್ಜಿನ್', 'ಸಂಪಾದನೆ'],
  },
  {
    intent: 'margin_extremes',
    highlightCard: 'profit',
    examples: [
      'which item has the lowest margin',
      'which product has thin margin',
      'which item gives the highest profit',
      'best margin item in shop',
      'least profitable product',
      'ಯಾವ ವಸ್ತುವಿನಲ್ಲಿ ಲಾಭ ಕಡಿಮೆ ಇದೆ',
      'ಯಾವ ಸಾಮಾನಿನಲ್ಲಿ ಜಾಸ್ತಿ ಲಾಭ',
      'ಕಡಿಮೆ ಮಾರ್ಜಿನ್ ವಸ್ತು ಯಾವುದು',
    ],
    keywords: ['lowest', 'highest', 'thin', 'best', 'worst', 'least', 'most', 'margin', 'profitable', 'ಕಡಿಮೆ', 'ಜಾಸ್ತಿ', 'ಮಾರ್ಜಿನ್', 'ಲಾಭ'],
  },
  {
    intent: 'stock_overview',
    highlightCard: 'stock',
    examples: [
      'give me all the details of the stock',
      'tell me about my shop stock',
      'how many items in stock',
      'what is my total stock value',
      'stock summary please',
      'ಎಲ್ಲಾ ಸ್ಟಾಕ್ ವಿವರ ಕೊಡಿ',
      'ಅಂಗಡಿಯಲ್ಲಿ ಸ್ಟಾಕ್ ಹೇಗಿದೆ',
      'ಒಟ್ಟು ಸ್ಟಾಕ್ ಮೌಲ್ಯ ಎಷ್ಟು',
    ],
    keywords: ['stock', 'inventory', 'items', 'products', 'goods', 'value', 'worth', 'ಸ್ಟಾಕ್', 'ದಾಸ್ತಾನು', 'ಸಾಮಾನು', 'ವಸ್ತುಗಳು', 'ಮೌಲ್ಯ'],
  },
  {
    intent: 'low_stock_restock',
    highlightCard: 'stock',
    examples: [
      'which items are out of stock',
      'what items are running low',
      'give me low stock items',
      'what should i buy today',
      'what do i need to restock',
      'show urgent items to order',
      'ಯಾವ ಸಾಮಾನು ಖಾಲಿಯಾಗಿದೆ',
      'ಕಡಿಮೆ ಸ್ಟಾಕ್ ವಸ್ತುಗಳು ಯಾವುವು',
      'ಇವತ್ತು ಏನು ತರಿಸಬೇಕು',
      'ತುರ್ತು ಮರುಪೂರಣ ಯಾವುದು',
    ],
    keywords: ['low', 'out', 'empty', 'finished', 'urgent', 'restock', 'reorder', 'order', 'buy', 'shortage', 'missing', 'ಖಾಲಿ', 'ಕಡಿಮೆ', 'ತರಿಸಬೇಕು', 'ತುರ್ತು', 'ಮರುಪೂರಣ'],
  },
  {
    intent: 'what_to_do_next',
    highlightCard: 'stock',
    examples: [
      'what should i do next',
      'which items are not moving',
      'any slow moving items',
      'give me shop advice or tips',
      'recommendations for my shop',
      'ಮುಂದೆ ಏನು ಮಾಡಬೇಕು',
      'ಯಾವ ವಸ್ತು ಮಾರಾಟವಾಗುತ್ತಿಲ್ಲ',
      'ವ್ಯಾಪಾರ ಸಲಹೆ ಕೊಡಿ',
    ],
    keywords: ['next', 'advice', 'tip', 'tips', 'recommend', 'recommendation', 'slow', 'moving', 'bundle', 'ಮುಂದೆ', 'ಸಲಹೆ', 'ಮಾರಾಟವಾಗುತ್ತಿಲ್ಲ'],
  },
  {
    intent: 'khata_overview',
    highlightCard: 'khata',
    examples: [
      'give me all khata details',
      'how much khata is due',
      'total pending credit',
      'how many customers owe me',
      'show khata summary',
      'ಒಟ್ಟು ಖಾತಾ ಬಾಕಿ ಎಷ್ಟು',
      'ಎಲ್ಲಾ ಖಾತಾ ವಿವರ ಹೇಳಿ',
      'ಎಷ್ಟು ಗ್ರಾಹಕರು ಹಣ ಕೊಡಬೇಕು',
    ],
    keywords: ['khata', 'katha', 'kata', 'due', 'dues', 'credit', 'udhaar', 'pending', 'owe', 'baki', 'customers', 'ಖಾತಾ', 'ಬಾಕಿ', 'ಉಧಾರ', 'ಗ್ರಾಹಕರು'],
  },
  {
    intent: 'top_overdue',
    highlightCard: 'khata',
    examples: [
      'who owes the most money',
      'top overdue customers',
      'whom should i remind today',
      'who has the highest balance',
      'who has not paid for longest',
      'ಯಾರ ಬಾಕಿ ಜಾಸ್ತಿ ಇದೆ',
      'ಯಾರಿಗೆ ಇವತ್ತು ನೆನಪಿಸಬೇಕು',
      'ಅತಿ ಹೆಚ್ಚು ಬಾಕಿ ಯಾರದು',
    ],
    keywords: ['who', 'whom', 'most', 'highest', 'top', 'overdue', 'remind', 'reminder', 'longest', 'oldest', 'ಯಾರು', 'ಯಾರ', 'ಜಾಸ್ತಿ', 'ನೆನಪಿಸಬೇಕು', 'ಹೆಚ್ಚು'],
  },
  {
    intent: 'day_summary',
    highlightCard: 'profit',
    examples: [
      'explain my day',
      'give me end of day debrief',
      'give me the day summary',
      'how was business today',
      'full shop summary',
      'ದಿನದ ಸಾರಾಂಶ ಹೇಳಿ',
      'ಇವತ್ತಿನ ವ್ಯಾಪಾರ ಹೇಗಿತ್ತು',
      'ನನ್ನ ದಿನವನ್ನು ವಿವರಿಸಿ',
    ],
    keywords: ['day', 'summary', 'debrief', 'explain', 'overall', 'business', 'ದಿನದ', 'ಸಾರಾಂಶ', 'ಹೇಗಿತ್ತು', 'ವಿವರಿಸಿ'],
  },
  {
    intent: 'greeting_help',
    highlightCard: null,
    examples: [
      'hello',
      'hi munim',
      'namaskara',
      'what can you do',
      'help me',
      'ನಮಸ್ಕಾರ',
      'ನೀವು ಏನು ಮಾಡಬಲ್ಲಿರಿ',
      'ಸಹಾಯ ಮಾಡಿ',
    ],
    keywords: ['hello', 'hi', 'hey', 'namaskara', 'help', 'commands', 'ನಮಸ್ಕಾರ', 'ಸಹಾಯ'],
  },
];

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[?.,!₹'"():;/-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 || /[\u0C80-\u0CFF]/.test(w));
}

export function matchTrainedIntent(normalizedText, lowerText) {
  const userTokens = new Set(tokenize(normalizedText));
  if (userTokens.size === 0) return null;

  let bestIntent = null;
  let bestScore = 0;

  for (const entry of TRAINED_INTENTS) {
    let score = 0;

    // 1. Exact or strong substring example similarity
    for (const ex of entry.examples) {
      const exLower = ex.toLowerCase();
      if (lowerText === exLower) {
        score = Math.max(score, 100);
      } else {
        const exTokens = tokenize(ex);
        if (exTokens.length === 0) continue;
        let overlap = 0;
        for (const tok of exTokens) {
          if (userTokens.has(tok)) overlap += 1;
        }
        const jaccard = overlap / (exTokens.length + userTokens.size - overlap);
        const coverage = overlap / exTokens.length;
        const combined = Math.round((jaccard * 40 + coverage * 60));
        if (combined > score) score = combined;
      }
    }

    // 2. Domain keyword boost
    let kwHits = 0;
    for (const kw of entry.keywords) {
      if (lowerText.includes(kw.toLowerCase()) || normalizedText.includes(kw)) {
        kwHits += 1;
      }
    }
    if (kwHits > 0) {
      score += Math.min(35, kwHits * 12);
    }

    if (score > bestScore) {
      bestScore = score;
      bestIntent = entry;
    }
  }

  return bestScore >= 24 ? { ...bestIntent, score: bestScore } : null;
}

function speakableRupees(n) {
  return Math.round(Number(n || 0));
}

export function buildAnswerForIntent(intent, state, metrics, lang) {
  const isKn = lang === 'kn';

  switch (intent) {
    case 'sales_details': {
      const saleEntries = state.entries.filter(
        (e) => e.mode === 'cash_sale' || e.mode === 'upi_sale' || e.mode === 'khata_credit'
      );
      const latest = state.entries[0];
      const latestDesc = latest
        ? isKn
          ? `${latest.itemNameKn || latest.customerName || 'ಎಂಟ್ರಿ'} (${speakableRupees(latest.amount)} ರೂಪಾಯಿ, ${latest.timeLabel})`
          : `${latest.itemNameEn || latest.customerName || 'Entry'} (${formatINR(latest.amount)} at ${latest.timeLabel})`
        : '';

      return isKn
        ? `ಇವತ್ತಿನ ಮಾರಾಟದ ವಿವರ: ಒಟ್ಟು ನಗದು ಮತ್ತು ಯುಪಿಐ ಮಾರಾಟ ${speakableRupees(metrics.todaySales)} ರೂಪಾಯಿ. ನಗದು ${speakableRupees(metrics.cashSales)} ರೂಪಾಯಿ, ಯುಪಿಐ ${speakableRupees(metrics.upiSales)} ರೂಪಾಯಿ, ಮತ್ತು ${speakableRupees(metrics.khataCreditToday)} ರೂಪಾಯಿ ಖಾತಾ ಉಧಾರ ನೀಡಲಾಗಿದೆ. ಒಟ್ಟು ${saleEntries.length} ಮಾರಾಟ ಎಂಟ್ರಿಗಳಿವೆ.${latest ? ` ಕೊನೆಯ ಎಂಟ್ರಿ: ${latestDesc}.` : ''}`
        : `Today's sales details: Total Cash and UPI sales are ${formatINR(metrics.todaySales)} (Cash ${formatINR(metrics.cashSales)}, UPI ${formatINR(metrics.upiSales)}). Plus ${formatINR(metrics.khataCreditToday)} was given on Khata credit and ${formatINR(metrics.khataCollectedToday)} was collected. You have ${saleEntries.length} sale entries today.${latest ? ` Latest: ${latestDesc}.` : ''}`;
    }

    case 'cash_upi_split':
      return isKn
        ? `ಇವತ್ತಿನ ಪಾವತಿ ವಿವರ: ನಗದು ${speakableRupees(metrics.cashSales)} ರೂಪಾಯಿ (${metrics.cashPct}%), ಮತ್ತು ಯುಪಿಐ ${speakableRupees(metrics.upiSales)} ರೂಪಾಯಿ (${metrics.upiPct}%). ಒಟ್ಟು ${speakableRupees(metrics.todaySales)} ರೂಪಾಯಿ.`
        : `Today's payment split: Cash is ${formatINR(metrics.cashSales)} (${metrics.cashPct}%) and UPI is ${formatINR(metrics.upiSales)} (${metrics.upiPct}%), totaling ${formatINR(metrics.todaySales)}.`;

    case 'recent_entries': {
      if (state.entries.length === 0) {
        return isKn ? 'ಇಂದು ನೋಟ್‌ಬುಕ್‌ನಲ್ಲಿ ಇನ್ನೂ ಯಾವುದೇ ಎಂಟ್ರಿಗಳಿಲ್ಲ.' : 'There are no entries in the notebook today yet.';
      }
      const top3 = state.entries.slice(0, 3);
      const listStr = top3
        .map((e) => {
          const what = isKn ? e.itemNameKn || e.customerName || 'ಎಂಟ್ರಿ' : e.itemNameEn || e.customerName || 'Entry';
          return isKn
            ? `${what} ${speakableRupees(e.amount)} ರೂಪಾಯಿ (${e.timeLabel})`
            : `${what} for ${formatINR(e.amount)} at ${e.timeLabel}`;
        })
        .join(', ');
      return isKn
        ? `ಇಂದು ಒಟ್ಟು ${state.entries.length} ಎಂಟ್ರಿಗಳಿವೆ. ಕೊನೆಯ ಎಂಟ್ರಿಗಳು: ${listStr}.`
        : `You have ${state.entries.length} entries today. Recent ones: ${listStr}.`;
    }

    case 'profit_margin':
      return isKn
        ? `ಇವತ್ತಿನ ಅಂದಾಜು ಲಾಭ ${speakableRupees(metrics.todayProfit)} ರೂಪಾಯಿ, ಮಾರ್ಜಿನ್ ಶೇಕಡಾ ${metrics.marginPct} ಇದೆ. ವ್ಯಾಪಾರ ಉತ್ತಮವಾಗಿದೆ.`
        : `Your estimated profit today is ${formatINR(metrics.todayProfit)} with a ${metrics.marginPct}% margin. Overall shop health is good.`;

    case 'margin_extremes': {
      const sorted = [...metrics.enrichedStock].sort((a, b) => a.marginPct - b.marginPct);
      const lowest = sorted[0];
      const highest = sorted[sorted.length - 1];
      return isKn
        ? `ಅತಿ ಕಡಿಮೆ ಮಾರ್ಜಿನ್ ${lowest.nameKn} ಮೇಲೆ ಶೇಕಡಾ ${lowest.marginPct} ಇದೆ (₹${lowest.buyPrice} ಖರೀದಿ, ₹${lowest.sellPrice} ಮಾರಾಟ). ಅತಿ ಹೆಚ್ಚು ಮಾರ್ಜಿನ್ ${highest.nameKn} ಮೇಲೆ ಶೇಕಡಾ ${highest.marginPct} ಇದೆ.`
        : `Lowest margin is on ${lowest.nameEn} at ${lowest.marginPct}% (₹${lowest.buyPrice} buy vs ₹${lowest.sellPrice} sell). Highest margin is on ${highest.nameEn} at ${highest.marginPct}%.`;
    }

    case 'stock_overview': {
      const healthyCount = metrics.enrichedStock.filter((i) => i.status === 'healthy').length;
      const urgentCount = metrics.enrichedStock.filter((i) => i.status === 'urgent').length;
      const totalValue = metrics.enrichedStock.reduce((acc, i) => acc + i.qty * i.sellPrice, 0);
      const urgentNames = metrics.lowStockItems
        .slice(0, 3)
        .map((i) => (isKn ? i.nameKn : i.nameEn))
        .join(', ');

      return isKn
        ? `ಅಂಗಡಿಯಲ್ಲಿ ಒಟ್ಟು ${state.stock.length} ವಸ್ತುಗಳಿವೆ. ${healthyCount} ವಸ್ತುಗಳ ಸ್ಟಾಕ್ ಚೆನ್ನಾಗಿದೆ, ${metrics.lowStockCount} ಕಡಿಮೆ ಇವೆ (${urgentCount} ತುರ್ತು: ${urgentNames || 'ಯಾವುದೂ ಇಲ್ಲ'}). ಒಟ್ಟು ಸ್ಟಾಕ್ ಮೌಲ್ಯ ಸುಮಾರು ${speakableRupees(totalValue)} ರೂಪಾಯಿ.`
        : `You have ${state.stock.length} items in stock worth about ${formatINR(totalValue)} at selling price. ${healthyCount} items are healthy and ${metrics.lowStockCount} are low or urgent (${urgentCount} urgent: ${urgentNames || 'none'}).`;
    }

    case 'low_stock_restock': {
      if (metrics.lowStockCount === 0) {
        return isKn ? 'ಎಲ್ಲಾ ವಸ್ತುಗಳ ಸ್ಟಾಕ್ ಚೆನ್ನಾಗಿದೆ. ಸದ್ಯಕ್ಕೆ ತುರ್ತು ಮರುಪೂರಣ ಬೇಕಾಗಿಲ್ಲ.' : 'All stock levels are healthy. Nothing urgent needs restocking right now.';
      }
      const list = metrics.lowStockItems
        .slice(0, 4)
        .map((i) => (isKn ? `${i.nameKn} ${i.qty} ${i.unitKn}` : `${i.nameEn} (${i.qty} ${i.unitEn})`))
        .join(', ');
      return isKn
        ? `ಒಟ್ಟು ${metrics.lowStockCount} ವಸ್ತುಗಳ ಸ್ಟಾಕ್ ಕಡಿಮೆ ಇದೆ. ತಕ್ಷಣ ತರಿಸಬೇಕಾದವು: ${list}.`
        : `${metrics.lowStockCount} items are low or out of stock. Priority restocks: ${list}.`;
    }

    case 'what_to_do_next': {
      const topActions = metrics.actionCards.slice(0, 3);
      const summary = topActions
        .map((a) => (isKn ? a.titleKn : a.titleEn))
        .join(', ');
      return isKn
        ? `ಮುಂದೆ ಮಾಡಬೇಕಾದ ಮುಖ್ಯ ಕೆಲಸಗಳು: ${summary}. ಅರಿಶಿನ ಪುಡಿ ನಿಧಾನವಾಗಿ ಮಾರಾಟವಾಗುತ್ತಿದೆ, ಅದನ್ನು ಅಡುಗೆ ಎಣ್ಣೆ ಬಳಿ ಇಡಿ.`
        : `Top recommended actions next: ${summary}. Also note Turmeric powder is moving slowly—place it near cooking oil.`;
    }

    case 'khata_overview': {
      const withDue = state.customers.filter((c) => c.due > 0);
      const top = metrics.topOverdueCustomers[0];
      return isKn
        ? `ಒಟ್ಟು ${withDue.length} ಗ್ರಾಹಕರಿಂದ ${speakableRupees(metrics.totalKhataDue)} ರೂಪಾಯಿ ಖಾತಾ ಬಾಕಿ ಬರಬೇಕಿದೆ. ${
            top ? `ಅತಿ ಹೆಚ್ಚು ಬಾಕಿ ${top.nameKn} ಅವರಿಂದ ${speakableRupees(top.due)} ರೂಪಾಯಿ.` : ''
          }`
        : `Total Khata due is ${formatINR(metrics.totalKhataDue)} across ${withDue.length} customers. ${
            top ? `Highest due is from ${top.name} at ${formatINR(top.due)}.` : ''
          }`;
    }

    case 'top_overdue': {
      const top3 = metrics.topOverdueCustomers.slice(0, 3);
      if (top3.length === 0) {
        return isKn ? 'ಯಾವುದೇ ಗ್ರಾಹಕರ ಬಾಕಿ ಇಲ್ಲ.' : 'No customers currently have pending Khata dues.';
      }
      const names = top3
        .map((c) =>
          isKn
            ? `${c.nameKn} ${speakableRupees(c.due)} ರೂಪಾಯಿ (${c.lastPaidDaysAgo} ದಿನ)`
            : `${c.name} ${formatINR(c.due)} (${c.lastPaidDaysAgo} days ago)`
        )
        .join(', ');
      return isKn
        ? `ಅತಿ ಹೆಚ್ಚು ಬಾಕಿ ಇರುವವರು: ${names}. ಇವರಿಗೆ ಇವತ್ತೇ ನೆನಪಿಸುವುದು ಒಳ್ಳೆಯದು.`
        : `Top overdue customers to remind today: ${names}.`;
    }

    case 'day_summary':
      return isKn
        ? `ಇವತ್ತಿನ ಸಾರಾಂಶ: ಒಟ್ಟು ಮಾರಾಟ ${speakableRupees(metrics.todaySales)} ರೂಪಾಯಿ, ಲಾಭ ${speakableRupees(metrics.todayProfit)} ರೂಪಾಯಿ (${metrics.marginPct}% ಮಾರ್ಜಿನ್). ಖಾತಾ ಬಾಕಿ ${speakableRupees(metrics.totalKhataDue)} ರೂಪಾಯಿ, ಮತ್ತು ${metrics.lowStockCount} ವಸ್ತುಗಳ ಸ್ಟಾಕ್ ಕಡಿಮೆಯಿದೆ.`
        : `Day summary: Today's sales are ${formatINR(metrics.todaySales)} with ${formatINR(metrics.todayProfit)} profit (${metrics.marginPct}% margin). Total Khata due is ${formatINR(metrics.totalKhataDue)}, and ${metrics.lowStockCount} items need restocking.`;

    case 'greeting_help':
    default:
      return isKn
        ? 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ಡಿಜಿಟಲ್ ಮುನೀಮ್. "ಇಂದಿನ ಮಾರಾಟ ವಿವರ ಕೊಡಿ", "ಟೊಮೇಟೊ ಎಷ್ಟಿದೆ?", "ಅನಿರುದ್ಧ್ ಗ್ರಾಹಕ ಸೇರಿಸು", "ರಮೇಶ್ ಬಾಕಿ 100 ಕಡಿಮೆ ಮಾಡು", ಅಥವಾ "2 ಕೆಜಿ ಈರುಳ್ಳಿ ನಗದು" ಎಂದು ಕೇಳಿ.'
        : 'Namaskara! Ask me "Give me today\'s sales details", "Stock summary", "Create customer Anirudh", "Chandrakala repaid 200", or "2 kg onion cash".';
  }
}

export function buildCustomerDetailsReply(c, lang) {
  const isKn = lang === 'kn';
  const latestHist = c.history?.[0];
  const histDesc = latestHist
    ? isKn
      ? ` ಕೊನೆಯ ವಹಿವಾಟು: ${latestHist.labelKn} (${speakableRupees(latestHist.amount)} ರೂಪಾಯಿ, ${latestHist.dateLabel}).`
      : ` Latest: ${latestHist.labelEn} (${formatINR(latestHist.amount)}, ${latestHist.dateLabel}).`
    : '';

  return isKn
    ? `${c.nameKn} ಅವರ ಖಾತಾ ಬಾಕಿ ${speakableRupees(c.due)} ರೂಪಾಯಿ ಇದೆ. ಫೋನ್: ${c.phone}.${histDesc}`
    : `${c.name} currently owes ${formatINR(c.due)} on Khata. Phone is ${c.phone}${
        c.upiId ? `, UPI ${c.upiId}` : ''
      }, last paid ${c.lastPaidDaysAgo === 0 ? 'today' : `${c.lastPaidDaysAgo} days ago`}.${histDesc}`;
}

export function buildItemDetailsReply(item, lang) {
  const isKn = lang === 'kn';
  const marginPct = getItemMarginPct(item);
  const status = getItemStatus(item);
  const statusEn = status === 'urgent' ? 'Urgent restock needed' : status === 'low' ? 'Running low' : 'Healthy stock';
  const statusKn = status === 'urgent' ? 'ತಕ್ಷಣ ತರಿಸಬೇಕು' : status === 'low' ? 'ಕಡಿಮೆಯಾಗುತ್ತಿದೆ' : 'ಸ್ಟಾಕ್ ಚೆನ್ನಾಗಿದೆ';

  return isKn
    ? `${item.nameKn} ಸ್ಟಾಕ್ ಈಗ ${item.qty} ${item.unitKn} ಇದೆ (ಗುರಿ ${item.target} ${item.unitKn}, ${statusKn}). ಖರೀದಿ ಬೆಲೆ ₹${item.buyPrice}, ಮಾರಾಟ ಬೆಲೆ ₹${item.sellPrice}, ಮಾರ್ಜಿನ್ ಶೇಕಡಾ ${marginPct}.`
    : `${item.nameEn} has ${item.qty} ${item.unitEn} in stock (target ${item.target} ${item.unitEn}, ${statusEn}). Buy price is ₹${item.buyPrice}, sell price is ₹${item.sellPrice} (${marginPct}% margin).`;
}
