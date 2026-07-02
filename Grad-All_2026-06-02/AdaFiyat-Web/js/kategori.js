// ============================================
// AdaFiyat — Kategori Sayfası
// ============================================

// URL'den slug al
const urlParams = new URLSearchParams(window.location.search);
const categorySlug = urlParams.get('slug') || 'all';

// State
let markets = {};
let products = [];
let prices = {};
let allCategories = [];
let currentCategory = null;
let currentTag = 'all';
let activeMarkets = new Set();
let maxPrice = 500;
let sortBy = 'relevance';

// Pagination
const ITEMS_PER_PAGE = 20;
let currentPage = 1;

// DOM
const productGrid = document.getElementById('productGrid');
const emptyState = document.getElementById('emptyState');
const resultCount = document.getElementById('resultCount');
const priceRange = document.getElementById('priceRange');
const priceMaxLabel = document.getElementById('priceMaxLabel');
const sortSelect = document.getElementById('sortSelect');

// ===== INIT =====
async function init() {
  try {
    const [marketsData, categoriesData, pricesData] = await Promise.all([
      DB.getMarkets(),
      DB.getCategories(),
      DB.getAllPricesGrouped()
    ]);

    markets = marketsData;
    allCategories = categoriesData;
    prices = pricesData;
    activeMarkets = new Set(Object.keys(markets));

    // Kategori bilgisini ayarla
    if (categorySlug && categorySlug !== 'all') {
      currentCategory = allCategories.find(c => c.slug === categorySlug);
    }

    // Sayfa başlığını güncelle
    updateCategoryHeader();

    // Kategori barını oluştur
    renderCategoryBar();

    // Market filtrelerini oluştur
    renderMarketFilters();

    // Ürünleri yükle
    await loadProducts();

  } catch (err) {
    console.error('Page load error:', err);
    productGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--negative)">Failed to load data. Please refresh the page.</div>';
  }
}

// Kategori adını seçili dile göre döndürür (i18n.js'teki çeviri tablosu)
function catName(cat) {
  if (window.translateCategory) return window.translateCategory(cat);
  return cat ? (cat.name_en || cat.name || '') : '';
}

function updateCategoryHeader() {
  const titleEl = document.getElementById('categoryTitle');
  const descEl = document.getElementById('categoryDesc');
  const iconEl = document.getElementById('categoryIcon');
  const breadcrumb = document.getElementById('breadcrumbCategory');

  if (currentCategory) {
    const displayName = catName(currentCategory);
    titleEl.textContent = displayName;
    iconEl.textContent = currentCategory.icon;
    breadcrumb.textContent = displayName;
    document.title = `${displayName} — AdaFiyat`;

    // Kategori açıklamaları
    const descriptions = {
      'sut-urunleri': 'Compare the best prices of milk, cheese, yogurt, and other dairy products.',
      'et-tavuk': 'Find the best prices on fresh red meat, chicken, and poultry products.',
      'sarkuteri': 'Compare charcuterie, salami, sausage, bacon, and delicious appetizer types.',
      'meyve-sebze': 'Compare the latest market prices for fresh fruits and vegetables.',
      'ekmek-firin': 'Bread, bakery products, lavash, and fresh bakery product prices.',
      'kahvaltilik': 'Honey, jam, olives, tahini, molasses, and rich breakfast varieties.',
      'temel-gida': 'Compare flour, sugar, salt, spices, and basic kitchen needs.',
      'konserve-sos': 'Canned goods, tuna, tomato pastes, ready-made mixes, and sauce varieties.',
      'makarna-pirinc': 'The best prices on pasta, rice, bulgur, and other grain products.',
      'bakliyat-kuruyemis': 'Chickpeas, lentils, beans, hazelnuts, walnuts, and healthy nuts.',
      'icecekler': 'Carbonated drinks, water, fruit juices, and refreshing cold drinks.',
      'sicak-icecekler': 'Tea, Turkish coffee, filter coffees, and warming hot drinks.',
      'atistirmalik': 'Biscuits, chocolates, wafers, chips, and delicious snack varieties.',
      'dondurma': 'Ice creams, frozen vegetables/fruits, and ready frozen foods.',
      'bebek-urunleri': 'Baby diapers, baby food, shampoo, and wet wipes varieties.',
      'kisisel-bakim': 'Shampoos, soaps, shower gel, toothpaste, and personal care products.',
      'temizlik': 'Detergents, bleaches, softeners, and household cleaning supplies.',
      'ev-yasam': 'Household items, practical solutions for your kitchen and living spaces.'
    };
    descEl.textContent = descriptions[categorySlug] || `Compare products in the ${displayName} category.`;
  } else {
    titleEl.textContent = 'All Products';
    iconEl.textContent = '🛒';
    breadcrumb.textContent = 'All Products';
    descEl.textContent = 'Compare prices of all products in North Cyprus markets.';
  }
}

function renderCategoryBar() {
  const bar = document.getElementById('categoryBar');
  if (!bar) return;

  const allChip = `<button class="cat-chip ${!currentCategory ? 'active' : ''}" onclick="goToCategory('all')"><span class="chip-icon">🛒</span> ${window.t ? window.t('tag_all') : 'All'}</button>`;

  const chips = allCategories.map(cat =>
    `<button class="cat-chip ${cat.slug === categorySlug ? 'active' : ''}" onclick="goToCategory('${cat.slug}')"><span class="chip-icon">${cat.icon}</span> ${catName(cat)}</button>`
  ).join('');

  bar.innerHTML = allChip + chips;
}

function goToCategory(slug) {
  if (slug === 'all') {
    window.location.href = 'kategori.html?v=3';
  } else {
    window.location.href = `kategori.html?slug=${slug}&v=3`;
  }
}

function renderMarketFilters() {
  const container = document.getElementById('marketFilters');
  if (!container) return;

  container.innerHTML = Object.entries(markets).map(([id, m]) => `
    <label class="filter-option">
      <input type="checkbox" class="filter-checkbox" checked data-market="${id}">
      <img src="assets/logos/${m.logo}" alt="${m.name}" class="filter-logo">
      ${m.name}
    </label>
  `).join('');

  container.querySelectorAll('.filter-checkbox').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.checked) activeMarkets.add(cb.dataset.market);
      else activeMarkets.delete(cb.dataset.market);
      currentPage = 1;
      renderDealsStrip();
      renderGrid();
    });
  });
}

// ===== PRODUCTS =====
async function loadProducts() {
  const filters = {};
  if (currentCategory) filters.category = currentCategory.slug;

  products = await DB.getProducts(filters);

  // Ürün sayısını göster
  const countBadge = document.getElementById('categoryCount');
  const countText = document.getElementById('productCountText');
  if (countBadge && countText) {
    countText.textContent = products.length;
    countBadge.style.display = 'inline-flex';
  }

  renderDealsStrip();
  renderGrid();
}

// ===== HELPERS =====
function getProductPrices(product) {
  return prices[product.id] || product.prices || {};
}

function getMinPrice(product) {
  const pp = getProductPrices(product);
  const pr = Object.entries(pp)
    .filter(([m]) => activeMarkets.has(m))
    .map(([, v]) => typeof v === 'object' ? v.price : v);
  return pr.length ? Math.min(...pr) : Infinity;
}

function getMaxSaving(product) {
  const pp = getProductPrices(product);
  const pr = Object.entries(pp)
    .filter(([m]) => activeMarkets.has(m))
    .map(([, v]) => typeof v === 'object' ? v.price : v);
  return pr.length < 2 ? 0 : Math.max(...pr) - Math.min(...pr);
}

// Ürün kartındaki sepet butonu — addToCart (common.js) çağırır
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

// ===== FIRSAT ŞERİDİ (bu kategorinin indirimli ürünleri) =====
function renderDealsStrip() {
  const section = document.getElementById('dealsStrip');
  const track = document.getElementById('dealsStripCarousel');
  if (!section || !track) return;

  const deals = products.filter(p => isDealProduct(p, getProductPrices(p)));
  if (!deals.length) {
    section.style.display = 'none';
    track.innerHTML = '';
    return;
  }

  section.style.display = 'block';
  track.innerHTML = deals.slice(0, 12).map(p => buildCardHTML(p)).join('');
  requestAnimationFrame(() => {
    track.querySelectorAll('.product-card').forEach((c, i) => {
      setTimeout(() => c.classList.add('visible'), i * 60);
    });
    Auth?.updateFavoriteButtons?.();
  });
}

function scrollCarousel(type, dir) {
  const el = document.getElementById('dealsStripCarousel');
  if (el) el.scrollBy({ left: dir * 240, behavior: 'smooth' });
}



function buildCardHTML(product) {
  const pp = getProductPrices(product);
  const sorted = Object.entries(pp)
    .filter(([m]) => activeMarkets.has(m))
    .map(([m, v]) => [m, typeof v === 'object' ? v.price : v])
    .sort((a, b) => a[1] - b[1]);

  if (!sorted.length) return '';

  const minP = sorted[0][1];
  const maxP = sorted[sorted.length - 1][1];
  const saving = maxP - minP;

  const badgeMap = {
    popular: '<span class="card-badge badge--popular">Popular</span>',
    sale: '<span class="card-badge badge--sale">Price Dropped</span>',
    watched: '<span class="card-badge badge--watched">Watched</span>',
    stock: '<span class="card-badge badge--stock">In Stock</span>'
  };

  // Eski fiyat yalnızca indirimde (oldPrice > güncel fiyat) gösterilir
  const oldPrices = discountOldPrices(pp, product.oldPrices);

  const miniPrices = '<div class="card-prices-mini">' + sorted.slice(0, 3).map(([mk, price]) => {
    const m = markets[mk];
    if (!m) return '';
    const old = oldPrices[mk];
    return `<div class="mini-price-row">
      <div class="mini-market"><div class="mini-market-icon" style="background:white;border:1px solid var(--border-default)"><img src="assets/logos/${m.logo}" alt="${m.name}" class="market-logo-img"></div><span class="mini-market-name">${m.name}</span></div>
      <div>${old ? `<span class="mini-price-old">₺${old.toFixed(2)}</span>` : ''}<span class="mini-price-val">₺${price.toFixed(2)}</span></div>
    </div>`;
  }).join('') + (sorted.length > 3 ? `<div style="font-size:11px;color:var(--text-disabled);padding:2px 8px">+${sorted.length - 3} ${window.t ? window.t('more_stores') : 'more stores'}</div>` : '') + '</div>';

  const oldMin = Object.entries(oldPrices).filter(([m]) => activeMarkets.has(m)).sort((a, b) => a[1] - b[1])[0];

  const dealInfo = getDealInfo(pp, product.oldPrices);

  return `<article class="product-card" onclick="window.location.href='urun.html?id=${product.id}'">
    <div class="card-img-wrap">
      ${badgeMap[product.badge] || ''}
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

    ${saving > 1 ? `<div class="card-savings-tag">${window.t ? window.t('save') : 'Save'} ₺${saving.toFixed(0)}</div>` : ''}
    ${miniPrices}
  </article>`;
}

// ===== GRID + PAGINATION =====
function filterProducts() {
  let f = [...products];

  if (currentTag !== 'all') {
    if (currentTag === 'indirimli') {
      // Discounted: indirimli etiketi VEYA fiyatı düşmüş (oldPrice > güncel)
      f = f.filter(p => isDealProduct(p, getProductPrices(p)));
    } else if (currentTag === 'yeni') {
      // New: son eklenenler (createdAt) + elle 'yeni' etiketi
      f = f.filter(p => isNewProduct(p));
    } else if (currentTag === 'en-ucuz') {
      // Cheapest: alt küme yok; aşağıda en ucuza göre sıralanır
    } else {
      f = f.filter(p => p.tag === currentTag);
    }
  }
  f = f.filter(p => getMinPrice(p) <= maxPrice);

  switch (sortBy) {
    case 'price-asc': f.sort((a, b) => getMinPrice(a) - getMinPrice(b)); break;
    case 'price-desc': f.sort((a, b) => getMinPrice(b) - getMinPrice(a)); break;
    case 'savings': f.sort((a, b) => getMaxSaving(b) - getMaxSaving(a)); break;
    case 'name': f.sort((a, b) => a.name.localeCompare(b.name, 'tr')); break;
  }

  // "Cheapest" sekmesi seçiliyse her zaman en ucuzdan pahalıya sırala
  if (currentTag === 'en-ucuz') f.sort((a, b) => getMinPrice(a) - getMinPrice(b));

  return f;
}

function renderGrid() {
  const filtered = filterProducts();
  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  if (currentPage > totalPages) currentPage = totalPages || 1;

  const start = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

  resultCount.textContent = filtered.length;

  if (!filtered.length) {
    productGrid.innerHTML = '';
    emptyState.classList.add('visible');
    document.getElementById('pagination').innerHTML = '';
    return;
  }

  emptyState.classList.remove('visible');
  productGrid.innerHTML = pageItems.map(p => buildCardHTML(p)).join('');

  requestAnimationFrame(() => {
    productGrid.querySelectorAll('.product-card').forEach((c, i) => {
      setTimeout(() => c.classList.add('visible'), i * 50);
    });
    // Update favorite heart fill states
    Auth?.updateFavoriteButtons?.();
  });

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  const paginationEl = document.getElementById('pagination');
  if (totalPages <= 1) { paginationEl.innerHTML = ''; return; }

  let html = `<button class="page-btn" onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>‹ ${window.t ? window.t('prev') : 'Previous'}</button>`;

  for (let i = 1; i <= totalPages; i++) {
    if (totalPages > 7) {
      if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
        html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
      } else if (i === currentPage - 2 || i === currentPage + 2) {
        html += `<span style="color:var(--text-disabled)">...</span>`;
      }
    } else {
      html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    }
  }

  html += `<button class="page-btn" onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>${window.t ? window.t('next') : 'Next'} ›</button>`;
  paginationEl.innerHTML = html;
}

function goToPage(page) {
  currentPage = page;
  renderGrid();
  window.scrollTo({ top: document.querySelector('.grid-layout').offsetTop - 80, behavior: 'smooth' });
}

// ===== EVENTS =====
document.querySelectorAll('.tag-pill').forEach(t => {
  t.addEventListener('click', () => {
    document.querySelectorAll('.tag-pill').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    currentTag = t.dataset.tag;
    currentPage = 1;
    renderGrid();
  });
});

if (priceRange) {
  priceRange.addEventListener('input', () => {
    maxPrice = parseInt(priceRange.value);
    priceMaxLabel.textContent = `₺${maxPrice}`;
    currentPage = 1;
    renderGrid();
  });
}

if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    sortBy = sortSelect.value;
    currentPage = 1;
    renderGrid();
  });
}

// ===== START =====
init();

// Dil değişince seçili dilde yeniden çiz
document.addEventListener('i18n:change', () => {
  if (!products || !products.length) return;
  updateCategoryHeader();
  renderCategoryBar();
  renderDealsStrip();
  renderGrid();
});
