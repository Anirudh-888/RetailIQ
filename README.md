# RetailIQ — Digital Munim (ಡಿಜಿಟಲ್ ಮುನೀಮ್)

A responsive, bilingual (**Kannada & English**) voice-first kirana store management web application built with **React, Tailwind CSS, and Lucide icons**, with `localStorage` persistence (`Your data stays in your own shop app` / `ನಿಮ್ಮ ಡೇಟಾ ನಿಮ್ಮ ಅಂಗಡಿ ಆ್ಯಪ್‌ನಲ್ಲೇ ಇರುತ್ತದೆ`).

---

## Features & Tabs

1. **Notebook (`ನೋಟ್‌ಬುಕ್`) — Main Dashboard & Voice Hub**
   - **Digital Munim AI Voice Card (`#0A0A0A`)**: Web Speech API (`SpeechRecognition` & `speechSynthesis`) with live royal blue (`#0026FF`) speech highlight, KPI card sync (`Munim is explaining`), 4 quick-demo buttons (`Sample sale`, `Sample khata credit`, `Low-stock query`, `End-of-day debrief`), and `Spoken script` replay.
   - **KPI Cards**: `Today's sales` (Cash/UPI progress bars), `Khata due` (top 4 overdue customers), `Low stock and restock` (7 items with Urgent/Low badges), and `Profit and margin` (Good badge & green bar).
   - **Manual Entry Pad**: Indian ledger notebook styling with left vertical red margin line, 5 entry modes (`Cash sale`, `UPI sale`, `Khata credit`, `Khata payment`, `Stock in`), quick-tap 9/16 item grid, and built-in numeric keypad.
   - **Today in the notebook** + **What to do next** recommendations.

2. **Khata (`ಖಾತಾ`)**
   - `Total due` (`₹1,623`) across 8 seeded customers (including UPI IDs like `ramesh@paytm`, `lakshmamma@okaxis`), phone numbers, overdue badges, and slide-over customer drawer for transaction history, `Khata payment`, and `Khata credit`.

3. **Stock (`ಸ್ಟಾಕ್`)**
   - 16 pre-populated Indian kirana items showing buy → sell price, margin %, color-coded stock quantity & progress bars, and `Edit / ಬದಲಿಸಿ` modal.

4. **Day summary (`ದಿನದ ಸಾರಾಂಶ`)**
   - `Your partner says` briefing card with royal blue `Listen / ಕೇಳಿ` button, line-by-line daily briefing, spoken script, and a 2x2 KPI grid.

---

## How to Run

### Option 1: Double-Click `start.bat` (or run Python server)
The compiled React production build is served directly by FastAPI at `http://127.0.0.1:8000/`:
```powershell
cd C:\RetialIQ\RetailIQ\backend
python run_server.py
```

### Option 2: Frontend Development Server (Vite)
```powershell
cd C:\RetialIQ\RetailIQ\frontend
npm install
npm run dev
```
Open `http://localhost:5173/`.

### Option 3: Rebuild Frontend Bundle
```powershell
cd C:\RetialIQ\RetailIQ\frontend
npm run build
```
