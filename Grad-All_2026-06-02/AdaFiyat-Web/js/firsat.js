// ============================================
// AdaFiyat — Fırsat Ürünler Sayfası
// ============================================
// common.js: getDealInfo / isDealProduct / addToCart / updateCartBadge
// ============================================

let markets = {};
let products = [];
let prices = {};        // { productId: { marketId: { price, oldPrice } } }
let allCategories = [];
let deals = [];
let currentCat = 'all';

const T = (k, fb) => (window.t ? window.t(k) : fb);
const tCat = (c) => (window.translateCategory ? window.translateCategory(c) : (c.name_en || c.name));

const dealsGrid = document.getElementById('dealsGrid');
const emptyState = document.getElementById('emptyState');
const dealsCount = document.getElementById('dealsCount');

async function init() {
  try {
    const [marketsData, categoriesData, productsData, pricesData] = await Promise.all([
      DB.getMarkets(),
      DB.getCategories(),
      DB.getProducts(),
      DB.getAllPricesGrouped()
    ]);
    markets = marketsData;
    allCategories = categoriesData;
    products = productsData;
    prices = pricesData;

    // Fırsatları çıkar
    deals = products.filter(p => isDealProduct(p, getProductPrices(p)));

    renderCatBar();
    render();
  } catch (err) {
    console.error('Deals load error:', err);
    if (dealsGrid) dealsGrid.innerHTML =
      `<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--negative)">${T('load_failed', 'Failed to load data. Please refresh the page.')}</div>`;
  }
}

function getProductPrices(product) {
  return prices[product.id] || product.prices || {};
}

// Sadece fırsatı olan kategorileri çiplere bas
function renderCatBar() {
  const bar = document.getElementById('dealsCatBar');
  if (!bar) return;

  const dealCatSlugs = new Set(deals.map(p => p.category).filter(Boolean));
  const cats = allCategories.filter(c => dealCatSlugs.has(c.slug));

  const allChip = `<button class="cat-chip ${currentCat === 'all' ? 'active' : ''}" data-cat="all"><span class="chip-icon">🔥</span> ${T('all_deals', 'All Deals')}</button>`;
  const chips = cats.map(c =>
    `<button class="cat-chip ${c.slug === currentCat ? 'active' : ''}" data-cat="${c.slug}"><span class="chip-icon">${c.icon}</span> ${tCat(c)}</button>`
  ).join('');
  bar.innerHTML = allChip + chips;

  bar.querySelectorAll('.cat-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      currentCat = chip.dataset.cat;
      bar.querySelectorAll('.cat-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      render();
    });
  });
}

function render() {
  const list = currentCat === 'all' ? deals : deals.filter(p => p.category === currentCat);
  if (dealsCount) dealsCount.textContent = list.length;

  if (!list.length) {
    if (dealsGrid) dealsGrid.innerHTML = '';
    if (emptyState) emptyState.classList.add('visible');
    return;
  }
  if (emptyState) emptyState.classList.remove('visible');

  dealsGrid.innerHTML = list.map(buildDealCard).join('');
  requestAnimationFrame(() => {
    dealsGrid.querySelectorAll('.product-card').forEach((c, i) => {
      setTimeout(() => c.classList.add('visible'), i * 40);
    });
    Auth?.updateFavoriteButtons?.();
  });
}

// Ana sayfa grid kartıyla aynı görünüm (indirim rozetli)
function buildDealCard(product) {
  const pp = getProductPrices(product);
  const sorted = Object.entries(pp)
    .filter(([m]) => markets[m])
    .map(([m, v]) => [m, typeof v === 'object' ? v.price : v])
    .sort((a, b) => a[1] - b[1]);
  if (!sorted.length) return '';

  const minP = sorted[0][1];
  const maxP = sorted[sorted.length - 1][1];
  const saving = maxP - minP;

  // Eski fiyat yalnızca indirimde (oldPrice > güncel fiyat) gösterilir
  const oldPrices = discountOldPrices(pp, product.oldPrices);
  const oldMin = Object.entries(oldPrices).filter(([m]) => markets[m]).sort((a, b) => a[1] - b[1])[0];

  const dealInfo = getDealInfo(pp, product.oldPrices);

  const miniPrices = '<div class="card-prices-mini">' + sorted.slice(0, 3).map(([mk, price]) => {
    const m = markets[mk];
    if (!m) return '';
    const old = oldPrices[mk];
    return `<div class="mini-price-row">
      <div class="mini-market"><div class="mini-market-icon" style="background:white;border:1px solid var(--border-default)"><img src="assets/logos/${m.logo}" alt="${m.name}" class="market-logo-img"></div><span class="mini-market-name">${m.name}</span></div>
      <div>${old ? `<span class="mini-price-old">₺${old.toFixed(2)}</span>` : ''}<span class="mini-price-val">₺${price.toFixed(2)}</span></div>
    </div>`;
  }).join('') + (sorted.length > 3 ? `<div style="font-size:11px;color:var(--text-disabled);padding:2px 8px">+${sorted.length - 3} ${T('more_stores', 'more stores')}</div>` : '') + '</div>';

  return `<article class="product-card" onclick="window.location.href='urun.html?id=${product.id}'">
    <div class="card-img-wrap">
      ${dealInfo.isDeal ? `<span class="card-discount">-%${dealInfo.bestPct}</span>` : ''}
      <button class="card-save-btn" data-product="${product.id}" onclick="event.stopPropagation(); Auth.toggleFavorite('${product.id}')" aria-label="Add to Favorites">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
      </button>
      <button class="card-cart-btn" data-cart="${product.id}" onclick="event.stopPropagation(); addToCartCard('${product.id}')" aria-label="Add to Cart">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
      </button>
      <img class="card-img" src="${product.image}" alt="${product.name}" loading="lazy" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80';">
    </div>
    <div class="card-name">${product.name}${product.unit ? ` <span class="card-unit">${product.unit}</span>` : ''}</div>
    <div class="card-price">₺${minP.toFixed(2)}${oldMin ? `<span class="card-price-old">₺${oldMin[1].toFixed(2)}</span>` : ''}</div>
    ${saving > 1 ? `<div class="card-savings-tag">${T('save', 'Save')} ₺${saving.toFixed(0)}</div>` : ''}
    ${miniPrices}
  </article>`;
}

// Kart sepet butonu — addToCart (common.js)
function addToCartCard(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const pp = getProductPrices(p);
  const priceMap = {};
  Object.entries(pp).forEach(([m, v]) => {
    if (!markets[m]) return;
    priceMap[m] = typeof v === 'object' ? v.price : v;
  });
  if (!Object.keys(priceMap).length) return;
  addToCart(p, priceMap);
}

// Dil değişince kategori çubuğu + kartları yeniden çiz
document.addEventListener('i18n:change', () => { renderCatBar(); render(); });

init();
