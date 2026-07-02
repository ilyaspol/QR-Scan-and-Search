// ============================================
// AdaFiyat — Ortak Fonksiyonlar
// ============================================
// Tüm sayfalarda yüklenir: mobile menu, header scroll, toast, page animations

// ===== MOBILE MENU =====
function toggleMobileMenu() {
  const btn = document.querySelector('.mobile-menu-btn');
  const nav = document.getElementById('mobileNav');
  if (!btn || !nav) return;
  btn.classList.toggle('open');
  nav.classList.toggle('open');
  document.body.style.overflow = nav.classList.contains('open') ? 'hidden' : '';
}

// ===== HEADER SCROLL SHADOW =====
(function() {
  const header = document.querySelector('.header');
  if (!header) return;
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        header.classList.toggle('scrolled', window.scrollY > 10);
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
})();

// ===== SCROLL REVEAL =====
(function() {
  document.addEventListener('DOMContentLoaded', () => {
    // NOT: .sepet-container reveal'a dahil değil — transform, sağ özetteki position:sticky'yi bozuyor
    const selectors = '.section-header, .carousel-wrap, .grid-layout, .footer, .kategori-hero, .yakin-container, .urun-container';
    const revealElements = document.querySelectorAll(selectors);
    if (!revealElements.length) return;
    revealElements.forEach(el => el.classList.add('reveal'));

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

    revealElements.forEach(el => observer.observe(el));
  });
})();

// ===== TOAST =====
function showToast(message, duration) {
  duration = duration || 2500;
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

// ===== PAGE ENTER =====
document.addEventListener('DOMContentLoaded', () => {
  document.body.classList.add('page-enter');
});

// ===== CART (shared across all pages) =====
// Sepet anahtarı KULLANICIYA ÖZELDİR: 'adafiyat_cart_<uid>' (giriş yoksa '_guest').
// Böylece her hesabın sepeti ayrı kalır; başka hesabın/önceki oturumun sepeti görünmez.
// Item model: { id, name, unit, image, prices: { marketId: price }, qty }
const CART_KEY_BASE = 'adafiyat_cart';

// Görsel bulunamayınca kullanılan ortak yedek (placeholder) görsel.
const PLACEHOLDER_IMG = 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80';

// Fiyat değerini güvenli biçimde sayıya çevirir.
// Firestore'da fiyat; sayı (12.5), sayısal metin ("12,5"/"12.5") ya da
// { price: 12.5 } nesnesi olarak gelebiliyor. Hepsini tek sayıya indirger;
// geçersizse null döner. Böylece sepet/karşılaştırma "No price info / ₺0.00" göstermez.
function toPriceNumber(v) {
  if (v == null) return null;
  if (typeof v === 'object') v = v.price;            // { price, oldPrice } biçimi
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(',', '.'));        // "12,5" → 12.5
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

// Giriş yoksa null → sepet yoktur (boş). Böylece hesap açık değilken sepet gözükmez.
function cartKey() {
  try {
    const uid = (typeof auth !== 'undefined' && auth && auth.currentUser) ? auth.currentUser.uid : null;
    return uid ? CART_KEY_BASE + '_' + uid : null;
  } catch (e) { return null; }
}

function getCart() {
  const key = cartKey();
  if (!key) return [];                 // giriş yoksa sepet boş
  try { return JSON.parse(localStorage.getItem(key) || '[]'); }
  catch (e) { return []; }
}

function saveCart(cart) {
  const key = cartKey();
  if (!key) return;                    // giriş yoksa yazma
  localStorage.setItem(key, JSON.stringify(cart));
  syncCartToCloud(cart);               // bulut senkronu (giriş yapılıysa)
}

// Sepeti Firestore'a yaz (carts/<uid>) — fire-and-forget; hata olsa da yerel çalışır.
function syncCartToCloud(cart) {
  try {
    if (typeof db === 'undefined' || !db || typeof auth === 'undefined' || !auth || !auth.currentUser) return;
    const uid = auth.currentUser.uid;
    const items = JSON.parse(JSON.stringify(cart || []));   // undefined alanları temizle
    db.collection('carts').doc(uid).set({
      items: items,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(function (e) { console.warn('Sepet bulut senkronu:', e && e.message || e); });
  } catch (e) { /* sessiz geç — yerel sepet çalışmaya devam eder */ }
}

// Girişten sonra buluttaki sepeti yerele indir, sonra rozet + sepet sayfasını tazele.
function hydrateCartFromCloud() {
  try {
    if (typeof db === 'undefined' || !db || typeof auth === 'undefined' || !auth || !auth.currentUser) {
      if (typeof updateCartBadge === 'function') updateCartBadge();
      document.dispatchEvent(new CustomEvent('cart:refresh'));
      return;
    }
    const uid = auth.currentUser.uid;
    db.collection('carts').doc(uid).get().then(function (doc) {
      if (doc && doc.exists) {
        const data = doc.data() || {};
        const items = Array.isArray(data.items) ? data.items : [];
        localStorage.setItem(CART_KEY_BASE + '_' + uid, JSON.stringify(items));
      }
    }).catch(function (e) {
      console.warn('Sepet bulut indirme:', e && e.message || e);   // kural yoksa yerelde kal
    }).finally(function () {
      if (typeof updateCartBadge === 'function') updateCartBadge();
      document.dispatchEvent(new CustomEvent('cart:refresh'));
    });
  } catch (e) {
    if (typeof updateCartBadge === 'function') updateCartBadge();
    document.dispatchEvent(new CustomEvent('cart:refresh'));
  }
}

function isInCart(id) {
  return getCart().some(item => item.id === id);
}

// count: eklenecek adet (varsayılan 1). silent: true ise toast gösterme
// (çağıran tarafın dile uygun kendi toast'ını göstermesi için).
function addToCart(product, prices, count, silent) {
  // Giriş yapılmamışsa sepete EKLEME — hesap açma/giriş sayfasına yönlendir.
  if (typeof auth !== 'undefined' && auth && !auth.currentUser) {
    window.location.href = 'login.html?mode=signup';
    return;
  }
  count = Math.max(1, parseInt(count, 10) || 1);
  const cart = getCart();
  const existing = cart.find(i => i.id === product.id);
  if (existing) {
    existing.qty = (existing.qty || 1) + count;
  } else {
    // Fiyatları sayıya normalize ederek sakla (string/nesne biçimleri sepette ₺0.00 göstermesin).
    const cleanPrices = {};
    Object.entries(prices || {}).forEach(([mid, v]) => {
      const n = toPriceNumber(v);
      if (n != null) cleanPrices[mid] = n;
    });
    cart.push({
      id: product.id,
      name: product.name,
      unit: product.unit || '',
      image: product.image || '',
      prices: cleanPrices,
      qty: count
    });
  }
  saveCart(cart);
  updateCartBadge();
  if (!silent && typeof showToast === 'function') showToast('Added to cart');
}

function removeFromCart(id) {
  saveCart(getCart().filter(i => i.id !== id));
  updateCartBadge();
}

function setCartQty(id, qty) {
  let cart = getCart();
  if (qty <= 0) {
    cart = cart.filter(i => i.id !== id);
  } else {
    const item = cart.find(i => i.id === id);
    if (item) item.qty = qty;
  }
  saveCart(cart);
  updateCartBadge();
}

// ===== CART BADGE (shared) =====
function updateCartBadge() {
  const badge = document.getElementById('cartBadge');
  if (!badge) return;
  const count = getCart().reduce((s, i) => s + (i.qty || 1), 0);
  badge.textContent = count;
  badge.style.display = count > 0 ? 'flex' : 'none';
}

// Auto-run cart badge on load
document.addEventListener('DOMContentLoaded', updateCartBadge);

// ===== DEALS (shared) =====
// Bir ürünün fiyatları (marketId -> price VEYA {price, oldPrice}) üzerinden indirim bilgisi.
// oldPricesFallback: ürün üzerindeki opsiyonel { marketId: oldPrice } nesnesi.
function getDealInfo(pricesMap, oldPricesFallback) {
  let bestPct = 0, bestOld = null, bestNew = null;
  if (pricesMap) {
    for (const [m, v] of Object.entries(pricesMap)) {
      const price = (typeof v === 'object' && v !== null) ? v.price : v;
      let old = (typeof v === 'object' && v !== null) ? v.oldPrice : null;
      if (old == null && oldPricesFallback && oldPricesFallback[m] != null) old = oldPricesFallback[m];
      if (typeof price === 'number' && typeof old === 'number' && old > price) {
        const pct = (old - price) / old * 100;
        if (pct > bestPct) { bestPct = pct; bestOld = old; bestNew = price; }
      }
    }
  }
  return { isDeal: bestPct > 0, bestPct: Math.round(bestPct), oldPrice: bestOld, newPrice: bestNew };
}

// Ürün fırsat mı? tag 'indirimli' VEYA bir markette fiyatı düşmüş.
function isDealProduct(product, pricesMap) {
  if (product && product.tag === 'indirimli') return true;
  return getDealInfo(pricesMap, product && product.oldPrices).isDeal;
}

// Ürün "yeni" mi?
// - Bu tarihten ÖNCE eklenen mevcut katalog "New" SAYILMAZ (şu an New boş kalsın diye).
// - Bu tarihten SONRA eklenen ürünler 21 gün boyunca New görünür.
// - Admin'de elle 'yeni' etiketi verilirse her zaman New sayılır.
const NEW_PRODUCT_CUTOFF = new Date('2026-06-02T00:00:00').getTime();
const NEW_PRODUCT_DAYS = 21;
function isNewProduct(product) {
  if (!product) return false;
  if (product.tag === 'yeni') return true;
  const ts = product.createdAt;
  if (!ts) return false;
  let ms = null;
  if (typeof ts.toMillis === 'function') ms = ts.toMillis();        // Firestore Timestamp
  else if (ts.seconds != null) ms = ts.seconds * 1000;              // {seconds, nanoseconds}
  else if (typeof ts === 'number') ms = ts;                         // epoch ms
  else { const d = new Date(ts); if (!isNaN(d.getTime())) ms = d.getTime(); }
  if (ms == null) return false;
  if (ms < NEW_PRODUCT_CUTOFF) return false;                        // eşikten önce eklenenler New değil
  return (Date.now() - ms) <= NEW_PRODUCT_DAYS * 24 * 60 * 60 * 1000;
}

// Üstü çizili "eski fiyat" yalnızca İNDİRİMDE gösterilmeli.
// Sadece oldPrice > güncel fiyat olan marketleri { marketId: oldPrice } olarak döndürür.
function discountOldPrices(pricesMap, productOldPrices) {
  const result = {};
  if (pricesMap) {
    Object.entries(pricesMap).forEach(([m, v]) => {
      const cur = (typeof v === 'object' && v !== null) ? v.price : v;
      const old = (typeof v === 'object' && v !== null) ? v.oldPrice : null;
      if (typeof old === 'number' && typeof cur === 'number' && old > cur) result[m] = old;
    });
  }
  if (productOldPrices) {
    Object.entries(productOldPrices).forEach(([m, old]) => {
      if (result[m] != null) return;
      const v = pricesMap ? pricesMap[m] : null;
      const cur = (typeof v === 'object' && v !== null) ? v.price : v;
      if (typeof old === 'number' && typeof cur === 'number' && old > cur) result[m] = old;
    });
  }
  return result;
}

// ===== DARK MODE =====
(function() {
  const STORAGE_KEY = 'adafiyat_theme';

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEY, theme);
  }

  function getPreferred() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  // Apply theme immediately (before DOM ready to avoid flash)
  applyTheme(getPreferred());

  window.toggleDarkMode = function() {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  };
})();

// ===== KATEGORI ÇUBUĞU KAYDIRMA OKLARI =====
// .category-bar içindeki yatay kaydırılabilir listeye sol/sağ ok ekler.
// İçerik JS ile sonradan doldurulduğu için MutationObserver ile takip eder.
(function () {
  function setupBar(bar) {
    const inner = bar.querySelector('.category-bar-inner');
    if (!inner || bar.dataset.scrollReady) return;
    bar.dataset.scrollReady = '1';

    const mk = (cls, label, glyph) => {
      const b = document.createElement('button');
      b.className = 'cat-scroll-btn ' + cls;
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.innerHTML = glyph;
      return b;
    };
    const left = mk('cat-scroll-left', 'Scroll left', '‹');
    const right = mk('cat-scroll-right', 'Scroll right', '›');
    bar.appendChild(left);
    bar.appendChild(right);

    const STEP = 240;
    left.addEventListener('click', () => inner.scrollBy({ left: -STEP, behavior: 'smooth' }));
    right.addEventListener('click', () => inner.scrollBy({ left: STEP, behavior: 'smooth' }));

    const update = () => {
      const max = inner.scrollWidth - inner.clientWidth - 2;
      const scrollable = max > 2;
      left.classList.toggle('hidden', !scrollable || inner.scrollLeft <= 2);
      right.classList.toggle('hidden', !scrollable || inner.scrollLeft >= max);
    };
    inner.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    try { new MutationObserver(update).observe(inner, { childList: true }); } catch (e) {}
    update();
  }

  function initCategoryScrollers() {
    document.querySelectorAll('.category-bar').forEach(setupBar);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCategoryScrollers);
  } else {
    initCategoryScrollers();
  }
  window.initCategoryScrollers = initCategoryScrollers;
})();
