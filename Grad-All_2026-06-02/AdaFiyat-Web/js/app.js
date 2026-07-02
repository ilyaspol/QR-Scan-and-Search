// ============================================
// AdaFiyat — Ana Sayfa Uygulama Mantığı
// ============================================
// firebase-config.js ve db.js'den sonra yüklenmeli.
// ============================================

// ===== STATE =====
let markets = {};
let products = [];
let prices = {};  // { productId: { marketId: { price, oldPrice } } }
let allCategories = [];
let currentCategory = 'all';
let currentTag = 'all';
let searchQuery = '';
let activeMarkets = new Set();
let maxPrice = 500;
let sortBy = 'relevance';
let dataLoaded = false;

// ===== DOM REFERENCES =====
const productGrid = document.getElementById('productGrid');
const emptyState = document.getElementById('emptyState');
const resultCount = document.getElementById('resultCount');
const heroSearch = document.getElementById('heroSearch');
const priceRange = document.getElementById('priceRange');
const priceMaxLabel = document.getElementById('priceMaxLabel');
const sortSelect = document.getElementById('sortSelect');
const modalOverlay = document.getElementById('modalOverlay');

// ===== DATA LOADING =====
async function loadData() {
  try {
    showLoadingState();

    // Paralel yükleme
    const [marketsData, productsData, pricesData, categoriesData] = await Promise.all([
      DB.getMarkets(),
      DB.getProducts(),
      DB.getAllPricesGrouped(),
      DB.getCategories()
    ]);

    markets = marketsData;
    products = productsData;
    prices = pricesData;
    allCategories = categoriesData;

    // Aktif marketleri set et
    activeMarkets = new Set(Object.keys(markets));

    // Kategori barını oluştur
    renderCategoryBar();

    // Sidebar market filtrelerini oluştur
    renderMarketFilters();

    // Fırsat şeridi, carousel ve grid'i render et
    renderDealsStrip();
    renderCarousels();
    renderGrid();

    dataLoaded = true;
    hideLoadingState();
    console.log(`✅ ${products.length} products, ${Object.keys(markets).length} markets, ${allCategories.length} categories loaded`);
  } catch (err) {
    console.error('Data load error:', err);
    hideLoadingState();
    showErrorState('Failed to load data. Please refresh the page.');
  }
}

function showLoadingState() {
  if (productGrid) {
    const skeletonHTML = Array.from({ length: 8 }, () => `
      <div class="skeleton-card">
        <div class="skeleton skeleton-img"></div>
        <div class="skeleton skeleton-line medium"></div>
        <div class="skeleton skeleton-line short"></div>
        <div class="skeleton skeleton-line price"></div>
      </div>
    `).join('');
    productGrid.innerHTML = skeletonHTML;
  }
}

function hideLoadingState() {
  // renderGrid zaten içeriği değiştirecek
}

function showErrorState(message) {
  if (productGrid) {
    productGrid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--negative)"><div style="font-size:32px;margin-bottom:12px">⚠️</div>${message}</div>`;
  }
}

// Kategori adını seçili dile göre döndürür (i18n.js'teki çeviri tablosu)
function catName(cat) {
  if (window.translateCategory) return window.translateCategory(cat);
  return cat ? (cat.name_en || cat.name || '') : '';
}

// ===== CATEGORY BAR (Dynamic) =====
function renderCategoryBar() {
  const container = document.getElementById('categoryBar');
  if (!container) return;
  const tt = (k, fb) => (window.t ? window.t(k) : fb);

  const dropdownBtn = `
    <button class="cat-dropdown" id="catDropdown">
      ${tt('select_category', 'Select Category')}
      <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <polyline points="2,4 6,8 10,4" />
      </svg>
    </button>
  `;

  const allChip = `<button class="cat-chip ${currentCategory === 'all' ? 'active' : ''}" data-category="all"><span class="chip-icon">🛒</span> ${tt('tag_all', 'All')}</button>`;

  const chips = allCategories.map(cat => `
    <button class="cat-chip ${cat.slug === currentCategory ? 'active' : ''}" data-category="${cat.slug}"><span class="chip-icon">${cat.icon}</span> ${catName(cat)}</button>
  `).join('');

  container.innerHTML = dropdownBtn + allChip + chips;

  // ===== "Select Category" dropdown menüsü =====
  // Menü, scroll'lu .category-bar-inner içine değil dış .category-bar'a eklenir (kırpılmasın).
  const bar = container.closest('.category-bar') || container.parentElement;
  const existing = document.getElementById('catMenu');
  if (existing) existing.remove();

  const items = [{ slug: 'all', name: tt('tag_all', 'All'), icon: '🛒' }]
    .concat(allCategories.map(c => ({ slug: c.slug, name: catName(c), icon: c.icon })));

  const menu = document.createElement('div');
  menu.className = 'cat-menu';
  menu.id = 'catMenu';
  menu.innerHTML = items.map(it =>
    `<button class="cat-menu-item ${it.slug === currentCategory ? 'active' : ''}" data-category="${it.slug}"><span class="chip-icon">${it.icon}</span> ${it.name}</button>`
  ).join('');
  if (bar) bar.appendChild(menu);

  const dropBtn = document.getElementById('catDropdown');
  if (dropBtn) {
    dropBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.classList.toggle('open');
      dropBtn.classList.toggle('open');
    });
  }
  menu.addEventListener('click', (e) => {
    const item = e.target.closest('.cat-menu-item');
    if (!item) return;
    selectCategory(item.dataset.category);
    menu.classList.remove('open');
    dropBtn?.classList.remove('open');
  });
  // Dışarı tıklayınca kapat
  document.addEventListener('click', () => {
    menu.classList.remove('open');
    dropBtn?.classList.remove('open');
  });
}

// Kategori seçimi — hem çipler hem dropdown menüsü bunu çağırır
function selectCategory(cat) {
  currentCategory = cat;
  document.querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c.dataset.category === cat));
  document.querySelectorAll('.cat-menu-item').forEach(m => m.classList.toggle('active', m.dataset.category === cat));

  const titleEl = document.querySelector('.section-title');
  if (titleEl) {
    if (cat === 'all') {
      titleEl.textContent = window.t ? window.t('all_products') : 'All Products';
    } else {
      const c = allCategories.find(x => x.slug === cat);
      titleEl.textContent = c ? catName(c) : 'Products';
    }
  }

  renderDealsStrip();
  renderGrid();
}

// ===== MARKET FILTERS (Dynamic) =====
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

  // Event listener'ları ekle
  container.querySelectorAll('.filter-checkbox').forEach(cb => {
    cb.addEventListener('change', () => {
      if (cb.checked) activeMarkets.add(cb.dataset.market);
      else activeMarkets.delete(cb.dataset.market);
      renderGrid();
      renderCarousels();
    });
  });
}

// ===== HELPERS =====
function getProductPrices(product) {
  // Önce prices collection'dan bak, yoksa product içindeki prices'a fallback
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



// ===== CARD RENDERING =====
function buildCardHTML(product, isCarousel) {
  const pp = getProductPrices(product);
  const sorted = Object.entries(pp)
    .filter(([m]) => activeMarkets.has(m))
    .map(([m, v]) => [m, typeof v === 'object' ? v.price : v])
    .sort((a, b) => a[1] - b[1]);

  if (!sorted.length) return '';

  const minP = sorted[0]?.[1];
  const maxP = sorted[sorted.length - 1]?.[1];
  const saving = maxP - minP;
  const merchantCount = sorted.length;

  const badgeMap = {
    popular: '<span class="card-badge badge--popular">Popular</span>',
    sale: '<span class="card-badge badge--sale">Price Dropped</span>',
    watched: '<span class="card-badge badge--watched">Watched</span>',
    stock: '<span class="card-badge badge--stock">In Stock</span>'
  };

  // Eski fiyat yalnızca indirimde (oldPrice > güncel fiyat) gösterilir
  const oldPrices = discountOldPrices(pp, product.oldPrices);

  const oldMin = Object.entries(oldPrices)
    .filter(([m]) => activeMarkets.has(m))
    .sort((a, b) => a[1] - b[1])[0];

  // İndirim rozeti (-%X)
  const dealInfo = getDealInfo(pp, product.oldPrices);

  // Mini prices for grid cards (top 3)
  let miniPrices = '';
  if (!isCarousel) {
    miniPrices = '<div class="card-prices-mini">' + sorted.slice(0, 3).map(([mk, price]) => {
      const m = markets[mk];
      if (!m) return '';
      const old = oldPrices[mk];
      return `<div class="mini-price-row">
        <div class="mini-market"><div class="mini-market-icon" style="background:white;border:1px solid var(--border-default)"><img src="assets/logos/${m.logo}" alt="${m.name}" class="market-logo-img"></div><span class="mini-market-name">${m.name}</span></div>
        <div>${old ? `<span class="mini-price-old">₺${old.toFixed(2)}</span>` : ''}<span class="mini-price-val">₺${price.toFixed(2)}</span></div>
      </div>`;
    }).join('');
    if (sorted.length > 3) miniPrices += `<div style="font-size:11px;color:var(--text-disabled);padding:2px 8px">+${sorted.length - 3} ${window.t ? window.t('more_stores') : 'more stores'}</div>`;
    miniPrices += '</div>';
  }

  // Tüm kartlar (grid + fırsat şeridi) ürün detay sayfasına gider — tutarlı davranış
  const clickAction = `onclick="window.location.href='urun.html?id=${product.id}'"`;

  return `<article class="product-card" ${clickAction}>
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

// ===== CAROUSELS =====
function renderCarousels() {
  const deals = products.filter(p => p.tag === 'indirimli');
  const popular = products.filter(p => p.badge === 'popular' || p.badge === 'watched');

  const dealsEl = document.getElementById('dealsCarousel');
  const popularEl = document.getElementById('popularCarousel');

  if (dealsEl) dealsEl.innerHTML = deals.map(p => buildCardHTML(p, true)).join('');
  if (popularEl) popularEl.innerHTML = popular.map(p => buildCardHTML(p, true)).join('');

  requestAnimationFrame(() => {
    document.querySelectorAll('.carousel .product-card').forEach((c, i) => {
      setTimeout(() => c.classList.add('visible'), i * 60);
    });
    // Update favorite heart fill states
    Auth?.updateFavoriteButtons?.();
  });
}

function scrollCarousel(type, dir) {
  const id = type === 'deals' ? 'dealsStripCarousel' : 'popularCarousel';
  const el = document.getElementById(id);
  if (el) el.scrollBy({ left: dir * 240, behavior: 'smooth' });
}

// ===== FIRSAT ŞERİDİ (ana sayfa) =====
function renderDealsStrip() {
  const section = document.getElementById('dealsStrip');
  const track = document.getElementById('dealsStripCarousel');
  if (!section || !track) return;

  // Arama yapılırken fırsat şeridini gizle (sonuçlara odaklan)
  if (searchQuery) {
    section.style.display = 'none';
    track.innerHTML = '';
    return;
  }

  let deals = products.filter(p => isDealProduct(p, getProductPrices(p)));
  if (currentCategory !== 'all') deals = deals.filter(p => p.category === currentCategory);
  if (!deals.length) {
    section.style.display = 'none';
    track.innerHTML = '';
    return;
  }

  section.style.display = 'block';
  track.innerHTML = deals.slice(0, 12).map(p => buildCardHTML(p, true)).join('');
  requestAnimationFrame(() => {
    track.querySelectorAll('.product-card').forEach((c, i) => {
      setTimeout(() => c.classList.add('visible'), i * 60);
    });
    Auth?.updateFavoriteButtons?.();
  });
}

// ===== GRID =====
function filterProducts() {
  let f = [...products];

  if (currentCategory !== 'all') f = f.filter(p => p.category === currentCategory);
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

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    f = f.filter(p =>
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.category && p.category.includes(q)) ||
      (p.unit && p.unit.toLowerCase().includes(q)) ||
      (p.barcode && p.barcode.includes(q)) ||
      (p.brand && p.brand.toLowerCase().includes(q))
    );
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
  if (resultCount) resultCount.textContent = filtered.length;

  if (!filtered.length) {
    if (productGrid) productGrid.innerHTML = '';
    if (emptyState) emptyState.classList.add('visible');
    return;
  }

  if (emptyState) emptyState.classList.remove('visible');
  if (productGrid) {
    productGrid.innerHTML = filtered.map(p => buildCardHTML(p, false)).join('');
    requestAnimationFrame(() => {
      productGrid.querySelectorAll('.product-card').forEach((c, i) => {
        setTimeout(() => c.classList.add('visible'), i * 50);
      });
      // Update favorite heart fill states
      Auth?.updateFavoriteButtons?.();
    });
  }
}

// ===== MODAL =====
function openModal(id) {
  const p = products.find(x => x.id === id || x.id === String(id));
  if (!p) return;

  document.getElementById('modalProductName').textContent = p.name;
  document.getElementById('modalProductUnit').textContent = p.unit;

  const pp = getProductPrices(p);
  const sorted = Object.entries(pp)
    .filter(([m]) => activeMarkets.has(m))
    .map(([m, v]) => [m, typeof v === 'object' ? v.price : v])
    .sort((a, b) => a[1] - b[1]);

  const maxP = Math.max(...sorted.map(([, v]) => v));

  const chartEl = document.getElementById('modalChart');
  if (chartEl) {
    chartEl.innerHTML = sorted.map(([mk, price]) => {
      const m = markets[mk];
      if (!m) return '';
      return `<div class="chart-col"><div class="chart-bar" style="height:${(price / maxP) * 100}%;background:${m.color}"></div><div class="chart-bar-label">${m.short}<br>₺${price.toFixed(0)}</div></div>`;
    }).join('');
  }

  // Old prices
  // Eski fiyat yalnızca indirimde (oldPrice > güncel fiyat) gösterilir
  const oldPrices = discountOldPrices(pp, p.oldPrices);

  const pricesEl = document.getElementById('modalPrices');
  if (pricesEl) {
    pricesEl.innerHTML = sorted.map(([mk, price]) => {
      const m = markets[mk];
      if (!m) return '';
      const old = oldPrices[mk];
      const isCheapest = price === sorted[0][1];
      const diff = isCheapest ? '✓ Cheapest' : `+₺${(price - sorted[0][1]).toFixed(2)}`;
      return `<div class="modal-price-item"><div class="modal-market-info">
        <div class="mini-market-icon" style="background:white;border:1px solid var(--border-default);width:24px;height:24px;border-radius:6px"><img src="assets/logos/${m.logo}" alt="${m.name}" class="market-logo-img"></div>
        <div class="modal-market-detail"><span class="modal-market-name">${m.name}</span><span class="modal-market-diff ${isCheapest ? 'cheapest' : 'more'}">${diff}</span></div>
      </div><div class="modal-price-val">${old ? `<div class="modal-price-old">₺${old.toFixed(2)}</div>` : ''}<div class="modal-price-current">₺${price.toFixed(2)}</div></div></div>`;
    }).join('');
  }

  modalOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modalOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

if (modalOverlay) {
  modalOverlay.addEventListener('click', e => {
    if (e.target === modalOverlay) closeModal();
  });
}

// ===== EVENTS =====
// Category chips — "Tümü" filtreler, diğerleri kategori sayfasına gider
const categoryBar = document.getElementById('categoryBar');
if (categoryBar) {
  categoryBar.addEventListener('click', e => {
    const chip = e.target.closest('.cat-chip');
    if (!chip) return;
    selectCategory(chip.dataset.category);
  });
}

// Tag pills
document.querySelectorAll('.tag-pill').forEach(t => {
  t.addEventListener('click', () => {
    document.querySelectorAll('.tag-pill').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    currentTag = t.dataset.tag;
    renderGrid();
  });
});

// Price range
if (priceRange) {
  priceRange.addEventListener('input', () => {
    maxPrice = parseInt(priceRange.value);
    if (priceMaxLabel) priceMaxLabel.textContent = `₺${maxPrice}`;
    renderGrid();
  });
}

// Sort select
if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    sortBy = sortSelect.value;
    renderGrid();
  });
}

// Search
let searchTimer;
if (heroSearch) {
  heroSearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchQuery = heroSearch.value.trim();
      const titleEl = document.querySelector('.section-title');

      if (searchQuery) {
        // Arama global olsun: seçili kategori filtresini sıfırla
        currentCategory = 'all';
        document.querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c.dataset.category === 'all'));
        document.querySelectorAll('.cat-menu-item').forEach(m => m.classList.toggle('active', m.dataset.category === 'all'));
        if (titleEl) titleEl.textContent = `Results for "${searchQuery}"`;
        renderDealsStrip();
        renderGrid();
        // Sonuçlar görünür olsun
        document.querySelector('.grid-layout')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        if (titleEl) titleEl.textContent = 'All Products';
        renderDealsStrip();
        renderGrid();
      }
    }, 250);
  });
}

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    if (heroSearch) heroSearch.focus();
  }
  if (e.key === 'Escape') {
    closeModal();
    closeScanner();
    if (heroSearch) heroSearch.blur();
  }
});

// Sidebar toggle
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) sidebar.classList.toggle('open');
  if (overlay) overlay.classList.toggle('open');
}

// ===== BARCODE SCANNER (html5-qrcode) =====
let html5QrScanner = null;

async function onBarcodeDetected(code) {
  closeScanner();
  const status = document.getElementById('scannerStatus');
  if (status) status.innerHTML = '✅ Barcode found: <strong>' + code + '</strong>';

  // Barkodla ürün ara (Firestore'dan)
  const product = await DB.getProductByBarcode(code);
  if (product) {
    heroSearch.value = product.name;
    searchQuery = product.name;
  } else {
    heroSearch.value = code;
    searchQuery = code;
  }
  renderGrid();
  document.querySelector('.grid-layout')?.scrollIntoView({ behavior: 'smooth' });
}

function openScanner() {
  const overlay = document.getElementById('scannerOverlay');
  if (!overlay) return;
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  const status = document.getElementById('scannerStatus');
  if (status) status.innerHTML = '<span class="scanner-status-icon"></span> Starting camera...';

  if (typeof Html5Qrcode === 'undefined') {
    if (status) status.innerHTML = '⚠️ Barcode library could not be loaded. Please refresh the page.';
    return;
  }

  html5QrScanner = new Html5Qrcode('scannerReader', {
    formatsToSupport: [
      Html5QrcodeSupportedFormats.EAN_13,
      Html5QrcodeSupportedFormats.EAN_8,
      Html5QrcodeSupportedFormats.UPC_A,
      Html5QrcodeSupportedFormats.UPC_E,
      Html5QrcodeSupportedFormats.CODE_128,
      Html5QrcodeSupportedFormats.CODE_39,
      Html5QrcodeSupportedFormats.QR_CODE
    ],
    // Tarayıcının yerleşik BarcodeDetector'ı varsa kullan → 1D barkodlarda çok daha güvenilir
    experimentalFeatures: { useBarCodeDetectorIfSupported: true },
    verbose: false
  });

  // Tarama kutusu video boyutuna göre (sabit boyut bazı kameralarda hizalanmıyordu)
  const config = {
    fps: 12,
    qrbox: (vw, vh) => {
      const width = Math.max(160, Math.min(320, Math.floor((vw || 320) * 0.85)));
      return { width, height: Math.max(120, Math.floor(width * 0.62)) };
    },
  };

  const onOk = () => { if (status) status.innerHTML = '<span class="scanner-status-icon"></span> Point camera at barcode'; };
  const onScan = (decodedText) => { onBarcodeDetected(decodedText); };
  const noop = () => { /* her karede 'bulunamadı' uyarısı; yok say */ };

  // Önce arka kamera (telefon); başarısız olursa varsayılan/ön kamera (dizüstü)
  html5QrScanner.start({ facingMode: 'environment' }, config, onScan, noop)
    .then(onOk)
    .catch(() => {
      html5QrScanner.start({ facingMode: 'user' }, config, onScan, noop)
        .then(onOk)
        .catch((err) => {
          console.log('Scanner error:', err);
          if (status) status.innerHTML = '⚠️ Camera access denied or unavailable';
        });
    });
}

function closeScanner() {
  const overlay = document.getElementById('scannerOverlay');
  if (overlay) overlay.classList.remove('open');
  document.body.style.overflow = '';

  if (html5QrScanner) {
    html5QrScanner.stop().then(() => {
      html5QrScanner.clear();
    }).catch(() => { });
    html5QrScanner = null;
  }
}

const scannerOverlay = document.getElementById('scannerOverlay');
if (scannerOverlay) {
  scannerOverlay.addEventListener('click', e => {
    if (e.target.id === 'scannerOverlay') closeScanner();
  });
}

// ===== INIT =====
loadData();

// Dil değişince dinamik içerikleri seçili dilde yeniden çiz
document.addEventListener('i18n:change', () => {
  if (!dataLoaded) return;
  renderCategoryBar();
  renderDealsStrip();
  selectCategory(currentCategory); // başlık + grid + aktif durum
});
