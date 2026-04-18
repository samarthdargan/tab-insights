# Tab Insights

Summarize a group of open tabs with Gemini AI, then chat with them — without reading everything yourself.

---

## What it does

- Detects your active **tab group** automatically (falls back to the whole window if you're not in one)
- Sends tab content to Gemini and shows a concise collective summary
- Lets you ask follow-up questions: *"which tab talks about pricing?"*, *"summarize just the first two in detail"*
- Skips unreadable tabs (Chrome settings pages, etc.) gracefully
- Stores your API key locally — never transmitted anywhere except Google's Gemini API

---

## Setup

### 1. Get a free Gemini API key

1. Go to [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey)
2. Sign in with your Google account
3. Click **Create API key** — copy it

### 2. Load the extension in Chrome

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (toggle in the top-right)
3. Click **Load unpacked**
4. Select this folder (`tab-insights/`)

### 3. Enter your API key

1. Click the Tab Insights icon in your toolbar (pin it first if needed)
2. Paste your API key and click **Get Started**

---

## Usage

| Action | How |
|--------|-----|
| Summarize tabs | Click the extension icon — it runs automatically |
| Chat about tabs | Type in the input at the bottom and press Enter |
| Re-read tabs | Click the ↺ button (useful if you've opened new tabs) |
| Change API key | Click the ⚙ button |
| Use tab groups | Right-click any tab → Add to new group, then click the icon |

---

## Model & quotas

Uses **`gemini-2.0-flash-lite`** — Google's free-tier optimized model. The free tier allows ~1,500 requests/day. Each popup session uses 1 request for the summary plus 1 per follow-up question.

To change the model, edit the `GEMINI_MODEL` constant at the top of `popup.js`.

---

## Privacy

- Tab content is sent to Google's Gemini API to generate the summary. Do not use this on tabs with passwords, private medical info, or other sensitive content.
- Your API key is stored in `chrome.storage.local` (sandboxed to this extension) and is never logged or sent anywhere except the Gemini API endpoint.

---

## Testing checklist

Run through these after loading the extension:

- [ ] **Fresh install** — icon click shows setup screen, not an error
- [ ] **Invalid key** — enter `FAKE_KEY`, click Get Started → red banner with friendly message appears
- [ ] **Valid key, normal tabs** — summary appears within ~5 seconds
- [ ] **Follow-up chat** — ask "which tab mentions X?" → relevant answer cites the correct tab
- [ ] **Tab group** — create a group (right-click tab → Add to group), click icon → badge shows "N tabs in group" not all window tabs
- [ ] **No group** — open tabs without a group → badge shows "N of M tabs"
- [ ] **Chrome internal tab** — have `chrome://extensions` open in the window → it's skipped silently, other tabs still summarize
- [ ] **Refresh button** — open a new tab after summary loads, click ↺ → new tab is included
- [ ] **Settings button** — click ⚙ → setup screen shown; enter new key → returns to main screen and re-summarizes
- [ ] **Rate limit** — if you hit 429, a human-readable message appears (not a stack trace)
- [ ] **No readable tabs** — open only `chrome://` tabs → message "No readable tabs found"
