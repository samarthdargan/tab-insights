'use strict';

const GEMINI_MODEL = 'gemini-2.5-flash-lite';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const MAX_CHARS_PER_TAB = 3000;

const GROUP_COLORS = {
  grey:   '#5F6368', blue:   '#1A73E8', red:    '#D93025',
  yellow: '#F9AB00', green:  '#1E8E3E', pink:   '#E52592',
  purple: '#8430CE', cyan:   '#007B83',
};

// ── State ─────────────────────────────────────────────────
let apiKey = '';
let tabContents = [];
let conversation = [];
let currentGroupId = null;

// ── DOM ───────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const setupScreen      = $('setup-screen');
const mainScreen       = $('main-screen');
const setupTitle       = $('setup-title');
const apiKeyInput      = $('api-key-input');
const toggleVisBtn     = $('toggle-visibility');
const saveKeyBtn       = $('save-key-btn');
const studioLink       = $('studio-link');

const backBtn          = $('back-btn');
const headerTitle      = $('header-title');
const scopeBadge       = $('scope-badge');
const settingsBtn      = $('settings-btn');
const errorBanner      = $('error-banner');

const loadingState     = $('loading-state');
const loadingLabel     = $('loading-label');

const groupListScreen  = $('group-list-screen');
const groupListEl      = $('group-list');

const noGroupsState    = $('no-groups-state');
const refreshGroupsBtn = $('refresh-groups-btn');

const resultsView      = $('results-view');
const summaryEyebrow   = $('summary-eyebrow');
const summaryText      = $('summary-text');
const chatSection      = $('chat-section');
const chatMessages     = $('chat-messages');
const chatInput        = $('chat-input');
const sendBtn          = $('send-btn');

// ── Init ──────────────────────────────────────────────────
async function init() {
  const stored = await chrome.storage.local.get('geminiApiKey');
  if (stored.geminiApiKey) {
    apiKey = stored.geminiApiKey;
    showMain();
    await loadGroupList();
  } else {
    showSetup();
  }
}

// ── Setup ─────────────────────────────────────────────────
function showSetup(title = 'Tab Insights') {
  setupTitle.textContent = title;
  apiKeyInput.value = '';
  setupScreen.classList.remove('hidden');
  mainScreen.classList.add('hidden');
  setTimeout(() => apiKeyInput.focus(), 50);
}

function showMain() {
  setupScreen.classList.add('hidden');
  mainScreen.classList.remove('hidden');
}

toggleVisBtn.addEventListener('click', () => {
  apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
});

studioLink.addEventListener('click', e => {
  e.preventDefault();
  chrome.tabs.create({ url: 'https://aistudio.google.com/apikey' });
});

saveKeyBtn.addEventListener('click', async () => {
  const key = apiKeyInput.value.trim();
  if (!key) { apiKeyInput.focus(); return; }
  saveKeyBtn.disabled = true;
  saveKeyBtn.textContent = 'Saving…';
  await chrome.storage.local.set({ geminiApiKey: key });
  apiKey = key;
  saveKeyBtn.disabled = false;
  saveKeyBtn.textContent = 'Get Started';
  showMain();
  await loadGroupList();
});

apiKeyInput.addEventListener('keydown', e => { if (e.key === 'Enter') saveKeyBtn.click(); });
settingsBtn.addEventListener('click', () => showSetup('Update API Key'));
backBtn.addEventListener('click', () => {
  setView('group-list');
  headerTitle.textContent = 'Tab Insights';
  scopeBadge.classList.add('hidden');
  backBtn.classList.add('hidden');
});
refreshGroupsBtn.addEventListener('click', loadGroupList);

// ── View manager ──────────────────────────────────────────
function setView(name, loadingMsg = 'Loading…') {
  loadingState.classList.add('hidden');
  groupListScreen.classList.add('hidden');
  noGroupsState.classList.add('hidden');
  resultsView.classList.add('hidden');
  hideError();

  if (name === 'loading') {
    loadingLabel.textContent = loadingMsg;
    loadingState.classList.remove('hidden');
  } else if (name === 'group-list') {
    groupListScreen.classList.remove('hidden');
  } else if (name === 'no-groups') {
    noGroupsState.classList.remove('hidden');
  } else if (name === 'results') {
    resultsView.classList.remove('hidden');
  }
}

// ── Group List ────────────────────────────────────────────
async function loadGroupList() {
  setView('loading', 'Looking for tab groups…');
  hideError();
  backBtn.classList.add('hidden');
  headerTitle.textContent = 'Tab Insights';
  scopeBadge.classList.add('hidden');

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const groups = await chrome.tabGroups.query({ windowId: activeTab.windowId });

    if (groups.length === 0) {
      setView('no-groups');
      return;
    }

    // Fetch tabs for each group in parallel
    const enriched = await Promise.all(groups.map(async g => {
      const tabs = await chrome.tabs.query({ groupId: g.id, currentWindow: true });
      return { ...g, tabs };
    }));

    renderGroupList(enriched);
    setView('group-list');
  } catch (err) {
    setView('group-list');
    showError(humanizeError(err));
  }
}

function renderGroupList(groups) {
  groupListEl.innerHTML = '';
  groups.forEach(g => {
    const color = GROUP_COLORS[g.color] || '#5F6368';
    const name  = g.title || 'Unnamed group';
    const count = g.tabs.length;

    const card = document.createElement('div');
    card.className = 'group-card';
    card.setAttribute('role', 'button');
    card.tabIndex = 0;

    // Favicon row — first 4 readable tabs
    const readable = g.tabs.filter(t => isReadableUrl(t.url));
    const faviconHtml = readable.slice(0, 4).map(t => {
      const fav = t.favIconUrl || '';
      return fav
        ? `<img class="fav" src="${escHtml(fav)}" onerror="this.style.display='none'">`
        : `<span class="fav fav-placeholder"></span>`;
    }).join('');
    const extra = readable.length > 4 ? `<span class="fav-extra">+${readable.length - 4}</span>` : '';

    card.innerHTML = `
      <div class="group-card-stripe" style="background:${color}"></div>
      <div class="group-card-body">
        <div class="group-card-top">
          <span class="group-name">${escHtml(name)}</span>
          <span class="group-tab-count">${count} tab${count !== 1 ? 's' : ''}</span>
        </div>
        <div class="group-favicons">${faviconHtml}${extra}</div>
      </div>
      <span class="group-arrow">→</span>
    `;

    const launch = () => analyzeGroup(g.id, name, color, g.tabs.length);
    card.addEventListener('click', launch);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') launch(); });
    groupListEl.appendChild(card);
  });
}

// ── Analyze a Group ───────────────────────────────────────
async function analyzeGroup(groupId, groupName, groupColor, totalTabs) {
  currentGroupId = groupId;
  conversation = [];
  chatMessages.innerHTML = '';

  setView('loading', `Reading ${totalTabs} tab${totalTabs !== 1 ? 's' : ''}…`);

  // Show group context in header
  headerTitle.textContent = groupName || 'Group';
  backBtn.classList.remove('hidden');
  scopeBadge.textContent = `${totalTabs} tabs`;
  scopeBadge.style.borderLeft = `3px solid ${groupColor}`;
  scopeBadge.classList.remove('hidden');

  try {
    const tabs = await chrome.tabs.query({ groupId, currentWindow: true });
    setView('loading', `Reading ${tabs.length} tab${tabs.length !== 1 ? 's' : ''}…`);

    const results = await Promise.all(tabs.map(extractContent));
    tabContents = results.filter(Boolean);

    if (tabContents.length === 0) throw new Error('NO_READABLE_TABS');

    const fullCount = tabContents.filter(t => !t.content.includes('[Full page content unavailable')).length;
    scopeBadge.textContent = fullCount === tabContents.length
      ? `${tabContents.length} tabs`
      : `${tabContents.length} tabs (${fullCount} fully read)`;

    const isComparison = detectProductPages(tabContents);
    summaryEyebrow.textContent = isComparison ? 'Comparison' : 'Summary';

    setView('loading', isComparison ? 'Comparing products…' : 'Summarizing…');

    const prompt = isComparison ? buildComparisonPrompt() : buildSummaryPrompt();
    const reply  = await callGemini([{ role: 'user', parts: [{ text: prompt }] }]);

    // Prime conversation for follow-ups
    conversation = [
      { role: 'user',  parts: [{ text: buildContextBlock() + (isComparison
          ? '\n\nCompare these products in detail.'
          : '\n\nSummarize what these tabs are collectively about.') }] },
      { role: 'model', parts: [{ text: reply }] },
    ];

    renderSummary(reply);
    setView('results');
    chatInput.focus();
  } catch (err) {
    setView('group-list');
    showError(humanizeError(err));
  }
}

// ── Content Extraction ────────────────────────────────────
function isReadableUrl(url) {
  if (!url) return false;
  return !url.startsWith('chrome://') && !url.startsWith('chrome-extension://') &&
         !url.startsWith('edge://') && !url.startsWith('about:') &&
         !url.startsWith('devtools://') && !url.startsWith('data:');
}

// Minimum context we can always provide from Chrome's tab metadata
function metadataOnly(tab) {
  return {
    title: tab.title || 'Untitled',
    url: tab.url,
    content: `Title: ${tab.title || 'Untitled'}\nURL: ${tab.url}\n[Full page content unavailable — tab is unloaded or restricted]`,
  };
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

async function extractContent(tab) {
  // Skip truly unscriptable URLs (chrome://, about:, etc.)
  if (!isReadableUrl(tab.url)) return null;

  // Discarded/sleeping tabs can't run scripts — use metadata
  if (tab.discarded || tab.status === 'unloaded') return metadataOnly(tab);

  try {
    const frames = await withTimeout(
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (maxChars) => {
          const title = document.title || '';
          const desc  = document.querySelector('meta[name="description"]')?.content || '';
          const main  = document.querySelector('article, main, [role="main"]') || document.body;
          const text  = (main.innerText || '').replace(/\s+/g, ' ').trim().slice(0, maxChars);
          return { title, desc, text };
        },
        args: [MAX_CHARS_PER_TAB],
      }),
      8000 // 8-second per-tab timeout
    );

    const result = frames?.[0]?.result;
    if (!result) return metadataOnly(tab);

    const { title, desc, text } = result;
    return {
      title: title || tab.title || 'Untitled',
      url: tab.url,
      content: [
        `Title: ${title || tab.title || 'Untitled'}`,
        `URL: ${tab.url}`,
        desc  ? `Description: ${desc}` : '',
        text  ? `Content: ${text}` : '',
      ].filter(Boolean).join('\n'),
    };
  } catch (_) {
    // Script injection failed (CSP, permissions, timeout) — still include the tab
    return metadataOnly(tab);
  }
}

// ── Smart Prompt Builder ──────────────────────────────────
const PRODUCT_PATTERNS = /amazon\.|flipkart\.|walmart\.|bestbuy\.|ebay\.|newegg\.|target\.|etsy\.|shopify\.|\/dp\/|\/product|\/item\/|\/p\//i;

function detectProductPages(tabs) {
  if (tabs.length < 2) return false;
  const hits = tabs.filter(t => PRODUCT_PATTERNS.test(t.url)).length;
  return hits >= Math.ceil(tabs.length * 0.5);
}

function buildContextBlock() {
  return `You are Tab Insights, an AI assistant helping users understand their browser tabs.
Here are the tabs:\n\n${
    tabContents.map((t, i) => `--- Tab ${i + 1}: ${t.title} ---\n${t.content}`).join('\n\n')
  }\n\nAnswer questions concisely, referring to tabs by title or number.`;
}

function buildSummaryPrompt() {
  return buildContextBlock() + `

Summarize what these tabs are collectively about in 3–5 sentences. Highlight the main themes and any key insights or differences between them.`;
}

function buildComparisonPrompt() {
  return buildContextBlock() + `

These tabs appear to be product or shopping pages. Compare them clearly:

For each product, provide:
- **Product name** (as a header)
- Price (if visible)
- Key specifications or features (3–5 bullet points)
- Pros and cons (1–2 each)

End with a **Bottom Line** section: which product seems best and why, based on the content.

Use plain text with bold product names and bullet points. Keep it scannable.`;
}

// ── Summary Renderer (basic markdown → HTML) ──────────────
function renderSummary(text) {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const html = escaped
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^[-•] (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)(?=\n(?!<li>)|$)/g, '<ul>$1</ul>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');

  summaryText.innerHTML = `<p>${html}</p>`;
}

// ── Chat ──────────────────────────────────────────────────
sendBtn.addEventListener('click', sendMessage);
chatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});

async function sendMessage() {
  const text = chatInput.value.trim();
  if (!text || sendBtn.disabled) return;
  chatInput.value = '';
  appendMsg('user', text);
  sendBtn.disabled = true;
  const dotsEl = appendDots();
  try {
    conversation.push({ role: 'user', parts: [{ text }] });
    const reply = await callGemini(conversation);
    conversation.push({ role: 'model', parts: [{ text: reply }] });
    dotsEl.remove();
    appendMsgHtml('model', toHtml(reply));
  } catch (err) {
    dotsEl.remove();
    appendMsg('model', humanizeError(err), true);
  } finally {
    sendBtn.disabled = false;
    chatInput.focus();
  }
}

function toHtml(text) {
  return text
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br>');
}

function appendMsg(role, text, isError = false) {
  const el = document.createElement('div');
  el.className = `msg ${role}${isError ? ' error-msg' : ''}`;
  el.textContent = text;
  chatMessages.appendChild(el);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return el;
}

function appendMsgHtml(role, html) {
  const el = document.createElement('div');
  el.className = `msg ${role}`;
  el.innerHTML = html;
  chatMessages.appendChild(el);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return el;
}

function appendDots() {
  const el = document.createElement('div');
  el.className = 'dots-msg';
  el.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
  chatMessages.appendChild(el);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return el;
}

// ── Gemini API ────────────────────────────────────────────
async function callGemini(contents) {
  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents }),
  });
  if (!res.ok) {
    let code = res.status, apiMsg = '';
    try {
      const body = await res.json();
      apiMsg = body?.error?.message || '';
      if (apiMsg.includes('API_KEY_INVALID') || apiMsg.includes('API key not valid')) code = 401;
    } catch (_) {}
    if (code === 401 || code === 403) throw new Error('INVALID_KEY');
    if (code === 429)                 throw new Error('RATE_LIMIT');
    throw new Error(`API_ERROR:${code}:${apiMsg}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('EMPTY_RESPONSE');
  return text;
}

// ── Helpers ───────────────────────────────────────────────
function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.classList.remove('hidden');
}
function hideError() { errorBanner.classList.add('hidden'); }

function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function humanizeError(err) {
  switch (err.message) {
    case 'NO_READABLE_TABS': return 'No readable tabs in this group. Make sure the pages are fully loaded.';
    case 'INVALID_KEY':      return 'Invalid API key. Click ⚙ to update it.';
    case 'RATE_LIMIT':       return 'Rate limit reached. Wait a moment and try again.';
    case 'EMPTY_RESPONSE':   return 'Gemini returned an empty response. Please try again.';
    default:
      if (err.name === 'TypeError') return 'Network error. Check your internet connection.';
      if (err.message?.startsWith('API_ERROR:')) {
        const parts = err.message.split(':');
        const detail = parts.slice(2).join(':').trim();
        return `Gemini API error (${parts[1]})${detail ? ': ' + detail : ''}. Please try again.`;
      }
      return 'Something went wrong. Please try again.';
  }
}

init();
