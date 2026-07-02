// ============================================
// AdaFiyat — Bildirimler (indirim + yeni ürün akışı)
// Web'de push yok; mobildeki gibi fiyat düşüşü ve yeni ürünleri bildirim olarak gösterir.
// ============================================

const contentEl = document.getElementById('notifContent');
const titleEl = document.getElementById('pageTitle');
const subEl = document.getElementById('pageSubtitle');

const isTR = () => !!(window.getLang && window.getLang() === 'tr');
const TXT = {
  tr: {
    title: '🔔 Bildirimler', sub: 'Fiyat düşüşleri ve yeni ürünler', loading: 'Bildirimler yükleniyor...',
    empty_title: 'Henüz bildirim yok', empty_desc: 'Yeni ürünler ve fiyat düşüşleri burada görünecek.', browse: 'Ürünlere göz at',
    new_title: 'Yeni ürün eklendi', deal_title: 'Fiyat düştü', fail: 'Veriler yüklenemedi.'
  },
  en: {
    title: '🔔 Notifications', sub: 'Price drops and new products', loading: 'Loading notifications...',
    empty_title: 'No notifications yet', empty_desc: 'New products and price drops will appear here.', browse: 'Browse products',
    new_title: 'New product added', deal_title: 'Price dropped', fail: 'Failed to load data.'
  }
};
const L = () => TXT[isTR() ? 'tr' : 'en'];

let MARKETS = {}, PRICES = {}, PRODUCTS = [];
let lastFeed = null;

function applyHeaderText() {
  if (titleEl) titleEl.textContent = L().title;
  if (subEl) subEl.textContent = L().sub;
}

function cheapestOf(pp) {
  const arr = Object.entries(pp)
    .filter(([m]) => MARKETS[m])
    .map(([m, v]) => ({ m, price: typeof v === 'object' ? v.price : v }))
    .filter(x => typeof x.price === 'number')
    .sort((a, b) => a.price - b.price);
  return arr[0] || null;
}

function buildFeed() {
  const feed = [];
  PRODUCTS.forEach(p => {
    const pp = PRICES[p.id] || p.prices || {};
    const c = cheapestOf(pp);
    if (!c) return;
    const time = (p.createdAt && p.createdAt.toDate) ? p.createdAt.toDate() : null;
    if (typeof isNewProduct === 'function' && isNewProduct(p)) feed.push({ type: 'new', p, c, time });
    const di = (typeof getDealInfo === 'function') ? getDealInfo(pp, p.oldPrices) : null;
    if (di && di.isDeal) feed.push({ type: 'deal', p, c, pct: di.bestPct, time });
  });
  feed.sort((a, b) => (b.time ? b.time.getTime() : 0) - (a.time ? a.time.getTime() : 0));
  return feed.slice(0, 40);
}

function renderFeed(feed) {
  lastFeed = feed;
  if (!feed.length) {
    contentEl.innerHTML = `
      <div class="auth-prompt">
        <div class="auth-prompt-icon">🔔</div>
        <h2 class="auth-prompt-title">${L().empty_title}</h2>
        <p class="auth-prompt-desc">${L().empty_desc}</p>
        <a href="index.html" class="auth-btn">${L().browse}</a>
      </div>`;
    return;
  }

  const cards = feed.map(({ type, p, c, pct }) => {
    const mk = MARKETS[c.m];
    const isNew = type === 'new';
    const head = isNew ? `✨ ${L().new_title}` : `🔥 ${L().deal_title}${pct ? ` · -%${pct}` : ''}`;
    const headColor = isNew ? 'var(--brand-purple)' : 'var(--negative)';
    return `<div onclick="window.location.href='urun.html?id=${p.id}'" style="cursor:pointer;display:flex;gap:14px;align-items:center;padding:14px 16px;background:var(--bg-page);border:1px solid var(--border-default);border-radius:var(--radius-l);box-shadow:var(--shadow-card);margin-bottom:10px">
      <img src="${p.image || ''}" alt="${p.name}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1563636619-e9143da7973b?w=120&q=60'" style="width:52px;height:52px;border-radius:10px;object-fit:cover;background:var(--bg-subtle);border:1px solid var(--border-default);flex-shrink:0">
      <div style="flex:1;min-width:0">
        <div style="font-size:12px;font-weight:700;color:${headColor}">${head}</div>
        <div style="font-size:15px;font-weight:600;color:var(--text-default);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.name}${p.unit ? ` <span style="color:var(--text-subtle);font-weight:400">${p.unit}</span>` : ''}</div>
        <div style="font-size:12px;color:var(--text-subtle)">${mk ? mk.name : ''} · <strong style="color:var(--positive)">₺${c.price.toFixed(2)}</strong></div>
      </div>
      <svg width="16" height="16" fill="none" stroke="var(--text-disabled)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 4 11 8 6 12"/></svg>
    </div>`;
  }).join('');

  contentEl.innerHTML = `<div style="max-width:760px;margin:0 auto">${cards}</div>`;
}

async function init() {
  applyHeaderText();
  contentEl.innerHTML = `<div style="text-align:center;padding:120px 16px;color:var(--text-subtle)"><div style="font-size:40px;margin-bottom:12px">⏳</div>${L().loading}</div>`;
  try {
    const [products, prices, markets] = await Promise.all([
      DB.getProducts(), DB.getAllPricesGrouped(), DB.getMarkets()
    ]);
    PRODUCTS = products; PRICES = prices; MARKETS = markets;
    renderFeed(buildFeed());
  } catch (err) {
    console.error('Notifications load error:', err);
    contentEl.innerHTML = `<div style="text-align:center;padding:48px;color:var(--negative)">${L().fail}</div>`;
  }
}

document.addEventListener('i18n:change', () => {
  applyHeaderText();
  if (lastFeed) renderFeed(lastFeed);
});

init();
