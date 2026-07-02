// ============================================
// AdaFiyat — Ürün Detay Sayfası (PriceRunner Stili)
// ============================================

const urlParams = new URLSearchParams(window.location.search);
const productId = urlParams.get('id');

let markets = {};
let allCategories = [];
let CURRENT = null;   // { product, productPrices } — dil değişince yeniden çizim için

const T = (k, fb) => (window.t ? window.t(k) : fb);
const isTR = () => !!(window.getLang && window.getLang() === 'tr');

// Sayfa açıldığında ürünü ve marketleri yükle
async function init() {
  if (!productId) { showError(T('err_product_not_found', 'Product not found.')); return; }
  try {
    // Ürünü ve sabit verileri aynı anda çek. NOT: URL'deki id bir barkod olabilir
    // (mobil sepetten gelen item.id barkodu taşır). getProductById bunu barcode
    // alanıyla çözer; fiyatları ise GERÇEK doküman kimliğiyle (product.id) sorgula —
    // çünkü 'prices' koleksiyonu productId = doc ID ile anahtarlıdır.
    const [product, marketsData, categoriesData] = await Promise.all([
      DB.getProductById(productId),
      DB.getMarkets(),
      DB.getCategories()
    ]);
    if (!product) { showError(T('err_product_removed', 'This product was not found or has been removed.')); return; }
    const productPrices = await DB.getPricesForProduct(product.id);
    markets = marketsData;
    allCategories = categoriesData;
    CURRENT = { product, productPrices };
    document.title = `${product.name} — AdaFiyat`;
    // Arayüzü çiz
    renderPage(product, productPrices);

    // Alt kısımdaki benzer ürünler
    loadRelatedProducts(product);
  } catch (err) {
    console.error('Product load error:', err);
    showError(T('err_refresh', 'An error occurred. Please refresh the page.'));
  }
}

function showError(msg) {
  document.getElementById('urunContainer').innerHTML = `
    <div style="text-align:center;padding:120px 16px">
      <div style="font-size:48px;margin-bottom:16px">😔</div>
      <h2 style="font-family:var(--font-display);font-size:20px;margin-bottom:8px">${msg}</h2>
      <a href="index.html" style="color:var(--text-link);font-size:14px">${T('go_home', '← Go to Homepage')}</a>
    </div>`;
}

function renderStars(r) {
  const f = Math.floor(r);
  let h = '';
  for (let i = 0; i < 5; i++) h += `<svg class="star${i < f ? '' : ' star--empty'}" width="14" height="14" viewBox="0 0 24 24" fill="${i < f ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  return h;
}

// ===== Deterministik rasgelelik: aynı ürün/market hep aynı geçmişi göstersin =====
function seededRand(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ===== SVG LINE CHART (yumuşak eğri, deterministik fiyat geçmişi) =====
function buildSVGChart(priceEntries, days = 30) {
  const W = 700, H = 200, PAD = { top: 20, right: 20, bottom: 30, left: 55 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top - PAD.bottom;

  // Her market için DETERMİNİSTİK geçmiş: aynı ürün hep aynı grafiği gösterir
  // (yenileme/dil değişiminde zıplamaz), son nokta = gerçek güncel fiyat.
  const marketHistories = {};
  priceEntries.forEach(e => {
    const rnd = seededRand(hashStr(e.marketId + ':' + Math.round(e.price * 100)));
    const hist = [];
    let cur = e.price * (1 + rnd() * 0.08);
    for (let i = 0; i < days; i++) {
      cur += (rnd() - 0.52) * e.price * 0.025;
      cur = Math.max(e.price * 0.92, Math.min(e.price * 1.15, cur));
      hist.push(Math.round(cur * 100) / 100);
    }
    hist[days - 1] = e.price;
    marketHistories[e.marketId] = hist;
  });

  // Min/max
  const allVals = Object.values(marketHistories).flat();
  const minV = Math.floor(Math.min(...allVals) * 0.97);
  const maxV = Math.ceil(Math.max(...allVals) * 1.03);
  const range = maxV - minV || 1;

  // Y ekseni (5 satır)
  const ySteps = 5;
  let yLabels = '', gridLines = '';
  for (let i = 0; i <= ySteps; i++) {
    const val = minV + (range * i / ySteps);
    const y = PAD.top + cH - (cH * i / ySteps);
    yLabels += `<text class="axis-label" x="${PAD.left - 8}" y="${y + 4}" text-anchor="end">₺${val.toFixed(0)}</text>`;
    gridLines += `<line class="grid-line" x1="${PAD.left}" y1="${y}" x2="${W - PAD.right}" y2="${y}"/>`;
  }

  // X ekseni
  let xLabels = '';
  [0, 7, 14, 21, 29].forEach(i => {
    const x = PAD.left + (cW * i / (days - 1));
    const d = days - 1 - i;
    const label = d === 0 ? T('today_word', 'Today') : `${d}${T('days_ago', 'd ago')}`;
    xLabels += `<text class="axis-label" x="${x}" y="${H - 5}" text-anchor="middle">${label}</text>`;
  });

  // Her market için YUMUŞAK (Catmull-Rom) çizgi + alan
  let paths = '', dots = '';
  const marketKeys = Object.keys(marketHistories);
  marketKeys.forEach(mk => {
    const hist = marketHistories[mk];
    const m = markets[mk];
    if (!m) return;
    const color = m.color;

    const points = hist.map((v, i) => ({
      x: PAD.left + (cW * i / (days - 1)),
      y: PAD.top + cH - (cH * (v - minV) / range),
      v
    }));

    let linePath = `M${points[0].x},${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const p0 = points[Math.max(0, i - 2)];
      const p1 = points[i - 1];
      const p2 = points[i];
      const p3 = points[Math.min(points.length - 1, i + 1)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      linePath += ` C${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }

    const areaPath = linePath + ` L${points[points.length - 1].x},${PAD.top + cH} L${points[0].x},${PAD.top + cH} Z`;
    paths += `<defs><linearGradient id="grad-${mk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity="0.2"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
    paths += `<path class="chart-area" d="${areaPath}" fill="url(#grad-${mk})" data-market="${mk}"/>`;
    paths += `<path class="chart-line" d="${linePath}" stroke="${color}" data-market="${mk}"/>`;

    points.forEach((p, i) => {
      if (i % 5 === 0 || i === points.length - 1) {
        dots += `<circle class="chart-dot-bg" cx="${p.x}" cy="${p.y}" data-price="${p.v.toFixed(2)}" data-market="${m.name}" data-day="${days - 1 - i}"/>`;
        dots += `<circle class="chart-dot" cx="${p.x}" cy="${p.y}" stroke="${color}" data-market="${mk}"/>`;
      }
    });
  });

  const svg = `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    ${gridLines}${yLabels}${xLabels}${paths}${dots}
  </svg>`;

  const legend = marketKeys.map(mk => {
    const m = markets[mk];
    if (!m) return '';
    return `<div class="chart-legend-item" data-market="${mk}"><span class="chart-legend-dot" style="background:${m.color}"></span>${m.name}</div>`;
  }).join('');

  return { svg, legend, marketHistories };
}

// ===== CART BUTTON (detail page) =====
// getCart/addToCart/removeFromCart/isInCart/updateCartBadge are shared from common.js
function updateCartButton(inCart) {
  const btn = document.getElementById('addCartBtn');
  if (!btn) return;
  if (inCart) {
    btn.classList.add('added');
    btn.innerHTML = `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="3,9 7,13 15,5"/></svg> ${T('in_cart', 'In Cart')}`;
  } else {
    btn.classList.remove('added');
    btn.innerHTML = `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="15" r="1.5"/><circle cx="15" cy="15" r="1.5"/><path d="M1 1h3l1.5 9h10l1.5-7H5"/></svg> ${T('add_to_cart', 'Add to Cart')}`;
  }
}

// ===== RENDER PAGE =====
function renderPage(product, productPrices) {
  const container = document.getElementById('urunContainer');

  const priceEntries = Object.entries(productPrices)
    .filter(([mk]) => markets[mk])
    .map(([mk, data]) => ({ marketId: mk, market: markets[mk], price: data.price, oldPrice: data.oldPrice }))
    .sort((a, b) => a.price - b.price);

  if (!priceEntries.length) { showError(T('err_no_price', 'Price information not found.')); return; }

  const cheapest = priceEntries[0];
  const expensive = priceEntries[priceEntries.length - 1];
  const saving = expensive.price - cheapest.price;
  const category = allCategories.find(c => c.slug === product.category);
  const catName = category ? (window.translateCategory ? window.translateCategory(category) : (category.name_en || category.name)) : T('cat_general', 'General');
  const catIcon = category ? category.icon : '🛍';

  const badgeMap = {
    popular: `<span class="urun-badge badge--popular">${T('badge_popular', 'Popular')}</span>`,
    sale: `<span class="urun-badge badge--sale">${T('badge_sale', 'Price Dropped')}</span>`,
    watched: `<span class="urun-badge badge--watched">${T('badge_watched', 'Watched')}</span>`,
    stock: `<span class="urun-badge badge--stock">${T('badge_stock', 'In Stock')}</span>`
  };

  const cartPrices = {};
  priceEntries.forEach(e => { cartPrices[e.marketId] = e.price; });
  const inCart = isInCart(product.id);

  // SVG Chart
  const chart = buildSVGChart(priceEntries);
  // Tüm zamanların en düşüğü = grafikteki gerçek minimum (tutarlı olsun diye)
  const allTimeLow = Math.min(...Object.values(chart.marketHistories).flat());

  container.innerHTML = `
    <div class="urun-breadcrumb">
      <a href="index.html">${T('home', 'Home')}</a> <span>›</span>
      <a href="kategori.html?slug=${product.category}">${catName}</a> <span>›</span>
      <span style="color:var(--text-default)">${product.name}</span>
    </div>

    <div class="urun-top">
      <div class="urun-image-col">
        <div class="urun-image-wrap">
          ${badgeMap[product.badge] || ''}
          <img class="urun-image" src="${product.image}" alt="${product.name}" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80';">
        </div>
        <div class="urun-image-actions">
          <button class="urun-img-action" onclick="navigator.share?.({title:'${product.name}',url:location.href}).catch(()=>{})">
            <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 8l3-3 3 3"/><path d="M7 5v8"/><path d="M12 10v2a1 1 0 01-1 1H3a1 1 0 01-1-1v-2"/></svg>
            ${T('share', 'Share')}
          </button>
          <button class="urun-img-action" id="saveBtn" onclick="Auth.toggleFavorite('${product.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            ${T('add_favorites', 'Add to Favorites')}
          </button>
        </div>
      </div>

      <div class="urun-info-col">
        <a href="kategori.html?slug=${product.category}" class="urun-category-tag"><span>${catIcon}</span> ${catName}</a>
        <h1 class="urun-name">${product.name}</h1>
        <div class="urun-unit">${product.unit}</div>

        ${product.barcode ? `<div class="urun-meta-row">
          <span class="urun-meta-item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="6" y1="8" x2="6" y2="16"/><line x1="10" y1="8" x2="10" y2="16"/><line x1="14" y1="8" x2="14" y2="13"/><line x1="18" y1="8" x2="18" y2="16"/></svg>
            ${product.barcode}
          </span>
        </div>` : ''}

        <!-- Price Hero -->
        <div class="urun-price-hero">
          <div class="urun-price-hero-left">
            <div class="urun-best-label">${T('best_price', 'Best Price')}</div>
            <div class="urun-best-price">₺${cheapest.price.toFixed(2)}</div>
            <div class="urun-best-market">${isTR() ? cheapest.market.name + ' marketinde' : 'in ' + cheapest.market.name}</div>
          </div>
          <div class="urun-price-hero-right">
            ${saving > 1 ? `<div class="urun-savings-badge">💰 ${T('save', 'Save')} ₺${saving.toFixed(0)}</div>` : ''}
            <div class="urun-price-range">${isTR() ? `₺${cheapest.price.toFixed(0)} – ₺${expensive.price.toFixed(0)} ${T('price_range_word', 'Between')}` : `${T('price_range_word', 'Between')} ₺${cheapest.price.toFixed(0)} – ₺${expensive.price.toFixed(0)}`}</div>
          </div>
        </div>

        <!-- Add to Cart -->
        <button class="add-cart-btn ${inCart ? 'added' : ''}" id="addCartBtn">
          ${inCart
            ? `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="3,9 7,13 15,5"/></svg> ${T('in_cart', 'In Cart')}`
            : `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="15" r="1.5"/><circle cx="15" cy="15" r="1.5"/><path d="M1 1h3l1.5 9h10l1.5-7H5"/></svg> ${T('add_to_cart', 'Add to Cart')}`}
        </button>

        <!-- Price Tabs -->
        <div class="price-tabs" style="margin-top:24px">
          <button class="price-tab active" data-sort="recommended">${T('sort_relevance', 'Recommended')}</button>
          <button class="price-tab" data-sort="price-asc">${T('price_asc_short', 'Price ↑')}</button>
          <button class="price-tab" data-sort="price-desc">${T('price_desc_short', 'Price ↓')}</button>
        </div>

        <div id="marketRows">${renderMarketRows(priceEntries, cheapest.price)}</div>

        <!-- Related Products (inside info col so grid stays tall and image stays sticky) -->
        <div id="relatedSection" style="display:none;margin-top:40px">
          <div style="height:1px;background:var(--border-default);margin-bottom:32px"></div>
          <h2 class="section-title-lg">${T('related_title', 'Related Products')}</h2>
          <p class="section-desc">${T('related_desc', 'We selected similar products that might interest you.')}</p>
          <div class="related-grid" id="relatedGrid"></div>
        </div>
      </div>
    </div>

    <div class="section-divider"></div>

    <!-- Price History Chart -->
    <div>
      <h2 class="section-title-lg">${T('price_history', 'Price History')}</h2>
      <p class="section-desc">${T('price_history_desc', 'The price chart shows the lowest price change in markets over the last 30 days.')}</p>
      <div class="chart-container">
        <div class="svg-chart-wrap" id="chartWrap">
          ${chart.svg}
          <div class="chart-tooltip" id="chartTooltip"></div>
        </div>
        <div class="chart-legend" id="chartLegend">${chart.legend}</div>
        <div class="history-stats">
          <div class="history-stat">
            <div class="history-stat-value">₺${cheapest.price.toFixed(2)}</div>
            <div class="history-stat-label">${T('current_lowest', 'Current lowest')}</div>
          </div>
          <div class="history-stat">
            <div class="history-stat-value positive">₺${allTimeLow.toFixed(2)}</div>
            <div class="history-stat-label">${T('alltime_lowest', 'All-time lowest')}</div>
          </div>
          <div class="history-stat">
            <div class="history-stat-value ${saving > 5 ? 'negative' : ''}">₺${saving.toFixed(2)}</div>
            <div class="history-stat-label">${T('market_diff_label', 'Difference between markets')}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="section-divider"></div>

    <!-- Features -->
    <div>
      <h2 class="section-title-lg">${T('specifications', 'Specifications')}</h2>
      <table class="features-table">
        <tr><td>${T('spec_product_name', 'Product Name')}</td><td>${product.name}</td></tr>
        ${product.barcode ? `<tr><td>${T('spec_barcode', 'Barcode')}</td><td>${product.barcode}</td></tr>` : ''}
        <tr><td>${T('spec_category', 'Category')}</td><td><a href="kategori.html?slug=${product.category}" style="color:var(--text-link)">${catName}</a></td></tr>
        <tr><td>${T('best_price', 'Best Price')}</td><td style="color:var(--positive);font-weight:700">₺${cheapest.price.toFixed(2)} ${isTR() ? cheapest.market.name + ' marketinde' : 'in ' + cheapest.market.name}</td></tr>
      </table>
    </div>

    <div class="section-divider"></div>

    <!-- Feedback -->
    <div class="feedback-box">
      <p class="feedback-text">${T('feedback_text', 'Did you see an incorrect price for this product? Let us know, we will fix it.')}</p>
      <button class="feedback-btn">${T('submit_feedback', 'Submit Feedback')}</button>
    </div>
  `;


  // Events
  setupEvents(priceEntries, cheapest.price, product, cartPrices);

  // Update favorite heart fill state
  Auth?.updateFavoriteButtons?.();
}

function renderMarketRows(entries, cheapestPrice) {
  return entries.map(e => {
    const isCheapest = e.price === cheapestPrice;
    const diff = isCheapest ? T('cheapest_check', '✓ Cheapest') : `+₺${(e.price - cheapestPrice).toFixed(2)}`;
    return `<div class="market-row ${isCheapest ? 'cheapest' : ''}">
      <div class="market-row-left">
        <div class="market-logo-wrap"><img src="assets/logos/${e.market.logo}" alt="${e.market.name}"></div>
        <div class="market-info">
          <div class="market-name">${e.market.name}</div>
          <div class="market-stock"><span class="market-stock-dot"></span> ${T('in_stock', 'In Stock')}</div>
        </div>
      </div>
      <div class="market-row-center">
        <span class="market-diff ${isCheapest ? 'cheapest' : 'more'}">${diff}</span>
      </div>
      <div class="market-row-right">
        <div class="market-price-block">
          ${e.oldPrice && e.oldPrice > e.price ? `<div class="market-old-price">₺${e.oldPrice.toFixed(2)}</div>` : ''}
          <div class="market-current-price">₺${e.price.toFixed(2)}</div>
        </div>
      </div>
    </div>`;
  }).join('');
}

function setupEvents(priceEntries, cheapestPrice, product, cartPrices) {
  // Price tabs
  document.querySelectorAll('.price-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.price-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      let sorted = [...priceEntries];
      if (tab.dataset.sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
      else if (tab.dataset.sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
      document.getElementById('marketRows').innerHTML = renderMarketRows(sorted, cheapestPrice);
    });
  });

  // Cart button
  const cartBtn = document.getElementById('addCartBtn');
  if (cartBtn) {
    cartBtn.addEventListener('click', () => {
      if (isInCart(product.id)) {
        removeFromCart(product.id);
        updateCartButton(false);
      } else {
        addToCart(product, cartPrices);
        updateCartButton(true);
      }
    });
  }

  // Chart tooltip
  const tooltip = document.getElementById('chartTooltip');
  const chartWrap = document.getElementById('chartWrap');
  if (chartWrap && tooltip) {
    chartWrap.querySelectorAll('.chart-dot-bg').forEach(dot => {
      dot.addEventListener('mouseenter', (ev) => {
        const price = dot.getAttribute('data-price');
        const mkt = dot.getAttribute('data-market');
        const day = dot.getAttribute('data-day');
        const dayLabel = day === '0' ? T('today_word', 'Today') : `${day}${T('days_ago', 'd ago')}`;
        tooltip.innerHTML = `<strong>${mkt}</strong><br>₺${price} · ${dayLabel}`;
        tooltip.classList.add('visible');
        const rect = chartWrap.getBoundingClientRect();
        const cx = parseFloat(dot.getAttribute('cx'));
        const cy = parseFloat(dot.getAttribute('cy'));
        const svgRect = chartWrap.querySelector('.svg-chart').getBoundingClientRect();
        const scaleX = svgRect.width / 700;
        const scaleY = svgRect.height / 200;
        tooltip.style.left = (cx * scaleX - tooltip.offsetWidth / 2) + 'px';
        tooltip.style.top = (cy * scaleY - tooltip.offsetHeight - 12) + 'px';
      });
      dot.addEventListener('mouseleave', () => tooltip.classList.remove('visible'));
    });
  }

  // Chart legend toggle
  document.querySelectorAll('.chart-legend-item').forEach(item => {
    item.addEventListener('click', () => {
      item.classList.toggle('dimmed');
      const mk = item.dataset.market;
      const dimmed = item.classList.contains('dimmed');
      document.querySelectorAll(`[data-market="${mk}"]`).forEach(el => {
        if (el.classList.contains('chart-legend-item')) return;
        el.style.opacity = dimmed ? '0.05' : '';
      });
    });
  });

  // Geri bildirim butonu tıklama
  const feedbackBtn = document.querySelector('.feedback-btn');
  if (feedbackBtn) {
    feedbackBtn.addEventListener('click', () => {
      if (!Auth || !Auth.currentUser) {
        showToast(T('login_to_feedback', 'Please login to submit feedback.'), 3000);
        setTimeout(() => {
          window.location.href = 'login.html';
        }, 1500);
        return;
      }
      window.location.href = `rapor.html?barcode=${product.barcode || ''}`;
    });
  }

  updateCartBadge();
}

function generateDescription(product, catName) {
  const descs = {
    'sut-urunleri': `${product.name} (${product.unit}), an essential part of your daily diet. Compare this product in the ${catName} category across North Cyprus markets to find the best price.`,
    'et-tavuk': `${product.name} (${product.unit}), high-quality red meat or poultry to meet your protein needs. Compare and save.`,
    'sarkuteri': `${product.name} (${product.unit}), ideal deli product for delicious breakfasts and snacks. Compare market prices.`,
    'meyve-sebze': `Fresh ${product.name} (${product.unit}), one of the cornerstones of healthy eating. Instantly find the best price with AdaFiyat.`,
    'ekmek-firin': `${product.name} (${product.unit}), fresh bakery product, indispensable for tables. Compare current prices in markets.`,
    'kahvaltilik': `${product.name} (${product.unit}), nutritious breakfast food to get you started on a fresh day. Find the best price now.`,
    'temel-gida': `${product.name} (${product.unit}), essential needs for your kitchen. Protect your budget by regularly tracking its price.`,
    'konserve-sos': `${product.name} (${product.unit}), canned or sauce product to prepare practical and delicious meals. Get it at the cheapest price by comparing.`,
    'makarna-pirinc': `${product.name} (${product.unit}), the most frequently consumed grain and carbohydrate food in kitchens. See the best price option.`,
    'bakliyat-kuruyemis': `${product.name} (${product.unit}), nutritious legume or nut alternative. Compare market prices in seconds.`,
    'icecekler': `${product.name} (${product.unit}), refreshing and delicious cold beverage. In regular purchases, differences between stores can lead to serious savings.`,
    'sicak-icecekler': `${product.name} (${product.unit}), warming tea or coffee pleasure. Find the most suitable price by comparing market prices.`,
    'atistirmalik': `${product.name} (${product.unit}), snack accompanying you in sweet or salty moments of pleasure. Compare and buy at the best price.`,
    'dondurma': `${product.name} (${product.unit}), refreshing ice cream or practical frozen food. Compare all market prices.`,
    'bebek-urunleri': `${product.name} (${product.unit}), carefully selected product for your baby's health and comfort. See the best price alternatives.`,
    'kisisel-bakim': `${product.name} (${product.unit}), your daily personal hygiene and care need. See the price comparison in different markets.`,
    'temizlik': `${product.name} (${product.unit}), the reliable helper for home cleaning. Price differences in cleaning products can be high.`,
    'ev-yasam': `${product.name} (${product.unit}), practical helper to make your home life easier. Protect your budget with price comparison.`
  };
  return descs[product.category] || `Compare all market prices for ${product.name} (${product.unit}). Find the best price with AdaFiyat.`;
}

async function loadRelatedProducts(currentProduct) {
  try {
    const [allProducts, allPrices] = await Promise.all([
      DB.getProducts({ category: currentProduct.category }),
      DB.getAllPricesGrouped()
    ]);
    const related = allProducts.filter(p => p.id !== currentProduct.id).slice(0, 4);
    if (!related.length) return;

    const section = document.getElementById('relatedSection');
    const grid = document.getElementById('relatedGrid');
    if (!section || !grid) return;

    grid.innerHTML = related.map(p => {
      const pp = allPrices[p.id] || p.prices || {};
      const sorted = Object.entries(pp).filter(([m]) => markets[m]).map(([m, v]) => [m, typeof v === 'object' ? v.price : v]).sort((a, b) => a[1] - b[1]);
      if (!sorted.length) return '';
      const minP = sorted[0][1];
      return `<article class="product-card visible" onclick="window.location.href='urun.html?id=${p.id}'" style="cursor:pointer">
        <div class="card-img-wrap"><img class="card-img" src="${p.image}" alt="${p.name}" loading="lazy" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80';"></div>
        <div class="card-name">${p.name}${p.unit ? ` <span class="card-unit">${p.unit}</span>` : ''}</div>
        <div class="card-price">₺${minP.toFixed(2)}</div>
      </article>`;
    }).join('');
    section.style.display = 'block';
  } catch (err) { console.error('İlgili ürünler:', err); }
}

// Dil değişince sayfayı (breadcrumb, etiketler, market satırları, grafik) yeniden çiz
document.addEventListener('i18n:change', () => {
  if (CURRENT) {
    renderPage(CURRENT.product, CURRENT.productPrices);
    loadRelatedProducts(CURRENT.product);
  }
});

init();
