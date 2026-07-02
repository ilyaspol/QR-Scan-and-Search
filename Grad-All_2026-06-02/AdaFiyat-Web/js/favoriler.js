// ============================================
// AdaFiyat — Favoriler Sayfası
// ============================================

let markets = {};
let prices = {};
let allProducts = [];
let savedProductsList = [];

const contentContainer = document.getElementById('favoritesContent');

const T = (k, fb) => (window.t ? window.t(k) : fb);

// Initialize
async function init() {
  // Listen for Auth changes (wait a moment for firebase auth initialization)
  auth.onAuthStateChanged(async (user) => {
    if (user) {
      contentContainer.innerHTML = `
        <div style="text-align:center;padding:120px 16px;color:var(--text-subtle)">
          <div style="font-size:40px;margin-bottom:12px">⏳</div>
          ${T('loading_favorites', 'Loading your favorites...')}
        </div>
      `;
      try {
        await loadFavoritesData(user);
      } catch (err) {
        console.error("Error loading favorites:", err);
        contentContainer.innerHTML = `<div style="text-align:center;padding:48px;color:var(--negative)">${T('load_failed_short', 'Failed to load data.')}</div>`;
      }
    } else {
      showLoginPrompt();
    }
  });
}

function showLoginPrompt() {
  contentContainer.innerHTML = `
    <div class="auth-prompt">
      <div class="auth-prompt-icon">🔒</div>
      <h2 class="auth-prompt-title">${T('fav_login_title', 'Please Login')}</h2>
      <p class="auth-prompt-desc">${T('fav_login_desc', 'You must login to save your favorite products and follow their current price comparisons.')}</p>
      <a href="login.html" class="auth-btn">${T('login_signup', 'Login / Sign Up')}</a>
    </div>
  `;
}

function showEmptyPrompt() {
  contentContainer.innerHTML = `
    <div class="auth-prompt">
      <div class="auth-prompt-icon">❤️</div>
      <h2 class="auth-prompt-title">${T('fav_empty_title', 'No Favorites Yet')}</h2>
      <p class="auth-prompt-desc">${T('fav_empty_desc', 'You can add and track products in your favorites by clicking the heart button on their card.')}</p>
      <a href="index.html" class="auth-btn">${T('browse_products', 'Browse Products')}</a>
    </div>
  `;
}

async function loadFavoritesData(user) {
  if (user) {
    Auth.currentUser = user;
    await Auth.loadUserData();
  }
  // Load markets, prices, and all products
  const [marketsData, pricesData, productsData] = await Promise.all([
    DB.getMarkets(),
    DB.getAllPricesGrouped(),
    DB.getProducts()
  ]);

  markets = marketsData;
  prices = pricesData;
  allProducts = productsData;

  renderFavorites();
}

function renderFavorites() {
  // Filter products by saved list
  const savedSet = Auth.savedProducts;
  savedProductsList = allProducts.filter(p => savedSet.has(p.id));

  if (savedProductsList.length === 0) {
    showEmptyPrompt();
    return;
  }

  // Create product grid
  contentContainer.innerHTML = `
    <div class="product-grid" id="productGrid">
      ${savedProductsList.map(p => buildCardHTML(p)).join('')}
    </div>
  `;

  // Add fade-in animation
  requestAnimationFrame(() => {
    const cards = contentContainer.querySelectorAll('.product-card');
    cards.forEach((c, i) => {
      setTimeout(() => c.classList.add('visible'), i * 50);
    });
  });

  // Keep saved heart icons filled
  Auth.updateFavoriteButtons();
}

// Re-expose to global so toggleFavorite callback can reload list
window.loadFavorites = function () {
  renderFavorites();
};

function getProductPrices(product) {
  return prices[product.id] || product.prices || {};
}

function buildCardHTML(product) {
  const pp = getProductPrices(product);

  // Sort prices from cheapest to most expensive
  const sorted = Object.entries(pp)
    .map(([m, v]) => [m, typeof v === 'object' ? v.price : v])
    .sort((a, b) => a[1] - b[1]);

  if (!sorted.length) return '';

  const minP = sorted[0][1];
  const maxP = sorted[sorted.length - 1][1];
  const saving = maxP - minP;

  const badgeMap = {
    popular: `<span class="card-badge badge--popular">${T('badge_popular', 'Popular')}</span>`,
    sale: `<span class="card-badge badge--sale">${T('badge_sale', 'Price Dropped')}</span>`,
    watched: `<span class="card-badge badge--watched">${T('badge_watched', 'Watched')}</span>`,
    stock: `<span class="card-badge badge--stock">${T('badge_stock', 'In Stock')}</span>`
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
  }).join('') + (sorted.length > 3 ? `<div style="font-size:11px;color:var(--text-disabled);padding:2px 8px">+${sorted.length - 3} ${T('more_stores', 'more stores')}</div>` : '') + '</div>';

  const oldMin = Object.entries(oldPrices).sort((a, b) => a[1] - b[1])[0];

  return `<article class="product-card" onclick="window.location.href='urun.html?id=${product.id}'">
    <div class="card-img-wrap">
      ${badgeMap[product.badge] || ''}
      <button class="card-save-btn" data-product="${product.id}" onclick="event.stopPropagation(); Auth.toggleFavorite('${product.id}'); setTimeout(window.loadFavorites, 200)" aria-label="Add to Favorites">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
      </button>
      <img class="card-img" src="${product.image}" alt="${product.name}" loading="lazy" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80';">
    </div>
    <div class="card-name">${product.name}${product.unit ? ` <span class="card-unit">${product.unit}</span>` : ''}</div>

    <div class="card-price">₺${minP.toFixed(2)}${oldMin ? `<span class="card-price-old">₺${oldMin[1].toFixed(2)}</span>` : ''}</div>

    ${saving > 1 ? `<div class="card-savings-tag">${T('save', 'Save')} ₺${saving.toFixed(0)}</div>` : ''}
    ${miniPrices}
  </article>`;
}

// Dil değişince mevcut görünümü (favoriler / boş / giriş) yeniden çiz
document.addEventListener('i18n:change', () => {
  if (Auth && Auth.currentUser) renderFavorites();
  else showLoginPrompt();
});

// Start
init();
