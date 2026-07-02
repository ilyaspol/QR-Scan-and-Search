// ============================================
// AdaFiyat — Sepet (Cart) Sayfası
// ============================================
// common.js'teki sepet yardımcılarını (getCart/removeFromCart/setCartQty/saveCart)
// ve DB.getMarkets()'i kullanır.
// ============================================

let MARKETS = {};

// Dil yardımcıları (i18n.js varsa)
const T = (k, fb) => (window.t ? window.t(k) : fb);
const isTR = () => !!(window.getLang && window.getLang() === 'tr');

async function initSepet() {
  try {
    MARKETS = await DB.getMarkets();
  } catch (err) {
    console.error('Markets load error:', err);
    MARKETS = {};
  }

  // Delegated events — #sepetMain kalıcı olduğu için innerHTML değişse de listener kalır
  const main = document.getElementById('sepetMain');
  if (main) {
    main.addEventListener('click', (e) => {
      if (e.target.closest('#clearCartBtn')) {
        if (confirm(isTR() ? 'Sepetini temizle?' : 'Clear your cart?')) {
          saveCart([]);
          updateCartBadge();
          renderSepet();
        }
        return;
      }
      const row = e.target.closest('.cart-item');
      const btn = e.target.closest('[data-act]');
      if (!row || !btn) return;
      const id = row.dataset.id;
      const act = btn.dataset.act;
      const item = getCart().find(i => i.id === id);
      if (act === 'remove') {
        removeFromCart(id);
        renderSepet();
      } else if (act === 'inc' && item) {
        setCartQty(id, (item.qty || 1) + 1);
        renderSepet();
      } else if (act === 'dec' && item) {
        setCartQty(id, (item.qty || 1) - 1); // 0 olursa common.js siler
        renderSepet();
      }
    });
  }

  // Giriş/çıkış veya hesap değişiminde sepet kullanıcıya özel olduğu için yeniden çiz
  document.addEventListener('cart:refresh', renderSepet);

  renderSepet();
}

// Sepet fiyat anahtarı iki biçimde gelebilir:
//   • Web'den eklenince  → market ID'si  (ör. "dima")
//   • Mobilden senkronlanınca → market GÖRÜNEN ADI (ör. "Dima", "Ünimar")
// Her iki biçimi de doğru markete eşlemek için anahtarı çözeriz.
function resolveMarket(key) {
  if (MARKETS[key]) return { mid: key, m: MARKETS[key] };           // market ID
  const k = String(key).toLowerCase();
  for (const [mid, m] of Object.entries(MARKETS)) {
    if (String(m.name).toLowerCase() === k || String(m.short || '').toLowerCase() === k) {
      return { mid, m };                                            // görünen ad / kısa kod
    }
  }
  return null;
}

// Bir sepet ürününün fiyatlarını kanonik { marketId: number } biçimine indirger.
// Anahtar (ID veya görünen ad) çözülür; fiyat (sayı / "12,5" / { price }) sayıya çevrilir.
function normalizedPrices(item) {
  const out = {};
  Object.entries(item.prices || {}).forEach(([key, raw]) => {
    const r = resolveMarket(key);
    const price = toPriceNumber(raw);
    if (r && price != null) out[r.mid] = price;                     // aynı market iki biçimde gelirse son geçerli kalır
  });
  return out;
}

// Bir sepet ürününün marketlere göre fiyat girişleri (ucuzdan pahalıya)
function itemPriceEntries(item) {
  const np = normalizedPrices(item);
  return Object.entries(np)
    .map(([mid, price]) => ({ mid, m: MARKETS[mid], price }))
    .sort((a, b) => a.price - b.price);
}

function logoBox(cls, m) {
  return `<div class="${cls}"><img src="assets/logos/${m.logo}" alt="${m.name}"></div>`;
}

function renderSepet() {
  const cart = getCart();
  const main = document.getElementById('sepetMain');
  const empty = document.getElementById('sepetEmpty');
  if (!main || !empty) return;

  if (!cart.length) {
    main.style.display = 'none';
    main.innerHTML = '';
    empty.style.display = 'block';
    updateCartBadge();
    return;
  }

  empty.style.display = 'none';
  main.style.display = 'block';

  // TEŞHİS: Firestore'dan gelip sepete kaydedilen veri yapısını yazdır.
  // Fiyat alanının adı/biçimi (number/string/{price}) ve görsel alanı burada görülür.
  console.log('[SEPET] cart items:', cart.map(it => ({
    id: it.id, name: it.name, image: it.image,
    prices: it.prices, priceTypes: Object.fromEntries(
      Object.entries(it.prices || {}).map(([m, v]) => [m, typeof v])
    )
  })));

  const N = cart.length;

  // ===== Her market için sepet toplamı + kapsama (kaç ürünü var) =====
  // Her ürünün fiyatlarını bir kez kanonik { marketId: number } biçimine indirge.
  const cartNorm = cart.map(item => ({ item, np: normalizedPrices(item) }));

  const marketTotals = [];
  Object.entries(MARKETS).forEach(([mid, m]) => {
    let total = 0, covered = 0;
    cartNorm.forEach(({ item, np }) => {
      const price = np[mid];
      if (price != null) {
        total += price * (item.qty || 1);
        covered++;
      }
    });
    if (covered > 0) marketTotals.push({ mid, m, total, covered });
  });

  // Elma-elmaya: en çok ürünü kapsayan marketler (genelde hepsi tüm ürünü kapsar)
  const maxCoverage = marketTotals.reduce((mx, x) => Math.max(mx, x.covered), 0);
  const comparable = marketTotals
    .filter(x => x.covered === maxCoverage)
    .sort((a, b) => a.total - b.total);
  const cheapest = comparable[0];
  const expensive = comparable[comparable.length - 1];
  const savings = comparable.length >= 2 ? expensive.total - cheapest.total : 0;

  // Sıralama: tam kapsamlılar (ucuzdan pahalıya) önce, sonra kısmi kapsamlılar
  const ordered = [
    ...comparable,
    ...marketTotals.filter(x => x.covered !== maxCoverage).sort((a, b) => a.total - b.total)
  ];

  // ===== Akıllı dağıtılmış plan: her ürünü BİREYSEL en ucuz markete ata =====
  const splitMap = {};            // mid -> { m, items:[{name, qty, price}], total }
  let splitTotal = 0;
  cart.forEach(item => {
    const entries = itemPriceEntries(item);
    if (!entries.length) return;
    const qty = item.qty || 1;
    const best = entries[0];
    if (!splitMap[best.mid]) splitMap[best.mid] = { m: best.m, items: [], total: 0 };
    splitMap[best.mid].items.push({ name: item.name, qty, price: best.price });
    splitMap[best.mid].total += best.price * qty;
    splitTotal += best.price * qty;
  });
  const splitGroups = Object.values(splitMap).sort((a, b) => b.total - a.total);
  // Tek markete (en ucuz sepet) göre dağıtarak alınca ne kadar ekstra kazanç var?
  const splitSavings = cheapest ? (cheapest.total - splitTotal) : 0;

  // ===== Sol: ürün kartları =====
  const itemsHTML = cart.map(item => {
    const entries = itemPriceEntries(item);
    const best = entries.length ? entries[0] : null;
    const qty = item.qty || 1;
    const subtotal = best ? best.price * qty : 0;

    const chips = entries.map((e, i) => `
      <span class="price-chip ${i === 0 ? 'best' : ''}">
        ${logoBox('price-chip-logo', e.m)} ${e.m.name} ₺${e.price.toFixed(2)}
      </span>`).join('');

    return `<div class="cart-item" data-id="${item.id}">
      <img class="cart-item-img" src="${item.image || PLACEHOLDER_IMG}" alt="${item.name}"
        onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1563636619-e9143da7973b?w=200&q=60'">
      <div class="cart-item-body">
        <div class="cart-item-top">
          <div>
            <a class="cart-item-name" href="urun.html?id=${item.id}">${item.name}</a>
            ${item.unit ? `<div class="cart-item-unit">${item.unit}</div>` : ''}
          </div>
          <button class="cart-item-remove" data-act="remove" aria-label="Remove">
            <svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="4" x2="12" y2="12"/><line x1="12" y1="4" x2="4" y2="12"/></svg>
          </button>
        </div>
        <div class="cart-item-prices">${chips || '<span class="cart-item-unit">No price info</span>'}</div>
        <div class="cart-item-foot">
          <div class="qty-stepper">
            <button data-act="dec" aria-label="Decrease">−</button>
            <span class="qty-num">${qty}</span>
            <button data-act="inc" aria-label="Increase">+</button>
          </div>
          <div class="cart-item-subtotal">
            <span class="sub-label">${isTR() ? 'En düşük' : 'Lowest'}${qty > 1 ? ` (×${qty})` : ''}</span>
            <span class="sub-val">₺${subtotal.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>`;
  }).join('');

  // ===== Akıllı plan kartı (2+ farklı market varsa anlamlı) =====
  let splitHTML = '';
  if (splitGroups.length >= 2) {
    const itemWord = (n) => n === 1 ? T('split_item_word', 'item') : T('split_items_word', 'items');
    const groupsHTML = splitGroups.map(g => `
      <div class="split-group">
        <div class="split-group-head">
          ${logoBox('split-logo', g.m)}
          <div class="split-group-info">
            <span class="split-market">${g.m.name}</span>
            <span class="split-group-count">${g.items.length} ${itemWord(g.items.length)}</span>
          </div>
          <span class="split-group-total">₺${g.total.toFixed(2)}</span>
        </div>
        <ul class="split-list">
          ${g.items.map(it => `
            <li>
              <span class="split-item-name">${it.name}${it.qty > 1 ? ` <em>×${it.qty}</em>` : ''}</span>
              <span class="split-item-price">₺${(it.price * it.qty).toFixed(2)}</span>
            </li>`).join('')}
        </ul>
      </div>`).join('');

    const extraHTML = splitSavings > 0.001
      ? `<div class="split-extra-save">💸 ${T('split_save_pre', 'Save')} ₺${splitSavings.toFixed(2)} ${T('split_save_post', 'more vs a single store')}</div>`
      : `<div class="split-note">${T('split_same', 'Same as the cheapest single store')}</div>`;

    splitHTML = `
      <div class="sepet-summary split-card">
        <div class="split-head">
          <div class="split-title">🛒 ${T('split_plan_title', 'Smart shopping plan')}</div>
          <div class="split-sub">${T('split_plan_sub', 'Buy each item where it is cheapest')}</div>
        </div>
        <div class="split-body">
          ${groupsHTML}
          <div class="split-foot">
            <span class="split-foot-label">${T('split_total', 'Split total')}</span>
            <span class="split-foot-val">₺${splitTotal.toFixed(2)}</span>
          </div>
          ${extraHTML}
        </div>
      </div>`;
  }

  // ===== Sağ: özet + market karşılaştırma =====
  let summaryHTML = '';
  if (cheapest) {
    const saveBadge = savings > 0
      ? `<div class="summary-save">💰 ${T('save', 'Save')} ₺${savings.toFixed(2)} ${T('vs_word', 'vs')} ${expensive.m.name}</div>`
      : '';

    const compareRows = ordered.map((x, idx) => {
      const isBest = x === cheapest;
      // Fark yalnızca cheapest ile AYNI sayıda ürünü kapsayan marketlerde anlamlı.
      let diff;
      if (isBest) {
        diff = `<div class="compare-diff save">${T('lowest_total', 'Lowest total')}</div>`;
      } else if (x.covered === maxCoverage) {
        const d = x.total - cheapest.total;
        diff = d <= 0.001
          ? `<div class="compare-diff save">${T('same_total', 'Same total')}</div>`
          : `<div class="compare-diff extra">+₺${d.toFixed(2)}</div>`;
      } else {
        diff = ''; // kısmi kapsama — farkı göstermek yanıltıcı olur
      }
      const meta = x.covered < N
        ? `<div class="compare-meta">${x.covered} / ${N} ${T('items_available', 'items available')}</div>`
        : '';
      return `<div class="compare-row ${isBest ? 'best' : ''}">
        <div class="compare-rank">${idx + 1}</div>
        ${logoBox('compare-logo', x.m)}
        <div class="compare-info">
          <div class="compare-name">${x.m.name}</div>
          ${meta}
        </div>
        <div class="compare-price">
          <div class="compare-total">₺${x.total.toFixed(2)}</div>
          ${diff}
        </div>
      </div>`;
    }).join('');

    summaryHTML = `
      <aside class="sepet-right">
        <div class="sepet-summary">
          <div class="summary-hero">
            <div class="summary-hero-label">${T('cheapest_basket', 'Cheapest basket')}</div>
            <div class="summary-hero-price">₺${cheapest.total.toFixed(2)}</div>
            <div class="summary-hero-market">${logoBox('mk-logo', cheapest.m)} ${isTR() ? '' : 'at '}<strong>${cheapest.m.name}</strong>${isTR() ? "'den" : ''}</div>
            ${saveBadge}
          </div>
          <div class="summary-body">
            <div class="summary-compare-title">${T('markets_compared', 'All markets compared')}</div>
            ${compareRows}
          </div>
        </div>
        ${splitHTML}
      </aside>`;
  }

  main.innerHTML = `
    <div class="sepet-layout">
      <div class="sepet-left">
        <div class="sepet-items-head">
          <h2>${T('products_label', 'Products')} (${N})</h2>
          <button class="sepet-clear" id="clearCartBtn">
            <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
            ${T('clear_cart', 'Clear cart')}
          </button>
        </div>
        ${itemsHTML}
      </div>
      ${summaryHTML}
    </div>
  `;

  updateCartBadge();
}

initSepet();

// Dil değişince sepeti yeniden çiz
document.addEventListener('i18n:change', renderSepet);
