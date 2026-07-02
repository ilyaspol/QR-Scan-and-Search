// ============================================
// AdaFiyat — AI Asistan (web)
// Proxy'ye sorar, dönen ürünleri katalogla eşleştirir, en ucuz market + sepete ekle.
// ============================================

const messages = [];                 // { role:'user'|'assistant', content } — API bağlamı
const turns = [];                    // { user, reply, items } — dil değişince yeniden render için
let PRODUCTS = [], PRICES = {}, MARKETS = {}, CATS = [];
let catalogReady = false;

const messagesEl = document.getElementById('aiMessages');
const formEl = document.getElementById('aiForm');
const inputEl = document.getElementById('aiInput');
const sendEl = document.getElementById('aiSend');
const suggEl = document.getElementById('aiSuggestions');

// ---- Arayüz metinleri (seçili dile göre) ----
const ASST = {
  en: {
    title: '🤖 AdaFiyat Assistant',
    subtitle: "Tell me what you want to do — I'll find the products you need and the cheapest markets.",
    greeting: 'Hi! 👋 Tell me what you want to do (e.g. "I\'m making mashed potatoes" or "I will make tomato soup"). I\'ll find the products and the cheapest market for you.',
    placeholder: "Type something… (e.g. I'm making pasta)",
    error: "Sorry, I can't respond right now. Please try again in a moment.",
    intro: "Here's what you need:",
    chips: [
      { label: '🥔 Mashed potatoes', q: "I'm making mashed potatoes today, what do I need?" },
      { label: '💅 Nail polish', q: 'I want to remove my nail polish, what do I need?' },
      { label: '🍳 Breakfast', q: "I'm preparing breakfast, what should I buy?" },
      { label: '🧹 Cleaning', q: "I'm cleaning the house, which products do I need?" },
    ],
    cheapest: 'cheapest',
    notFound: 'not found in markets',
    addAll: '🛒 Add all to cart',
    added: '✓ Added to cart',
    goCart: 'Go to cart',
    addedToast: 'Added to cart',
    addedAllToast: 'Products added to cart',
    summary: (name, total) => `🛒 Cheapest for this list: ${name} — ₺${total}`,
    busy: 'The assistant is a bit busy right now. Please try again in a few seconds.',
    offline: 'Connection problem — check your internet and try again.',
    retry: '↻ Try again',
  },
  tr: {
    title: '🤖 AdaFiyat Asistan',
    subtitle: 'Ne yapmak istediğini söyle — ihtiyacın olan ürünleri ve en ucuz marketleri bulayım.',
    greeting: 'Merhaba! 👋 Ne yapmak istediğini söyle (örn. "Patates püresi yapıyorum" ya da "Domates çorbası yapacağım"). Sana gereken ürünleri ve en ucuz marketi bulayım.',
    placeholder: 'Bir şey yaz… (örn. makarna yapıyorum)',
    error: 'Üzgünüm, şu anda yanıt veremiyorum. Lütfen birazdan tekrar dene.',
    intro: 'İhtiyacın olanlar:',
    chips: [
      { label: '🥔 Patates püresi', q: 'Bugün patates püresi yapıyorum, neye ihtiyacım var?' },
      { label: '💅 Oje', q: 'Ojemi silmek istiyorum, neye ihtiyacım var?' },
      { label: '🍳 Kahvaltı', q: 'Kahvaltı hazırlıyorum, ne almalıyım?' },
      { label: '🧹 Temizlik', q: 'Evi temizliyorum, hangi ürünler lazım?' },
    ],
    cheapest: 'en ucuz',
    notFound: 'markette bulunamadı',
    addAll: '🛒 Tümünü sepete ekle',
    added: '✓ Sepete eklendi',
    goCart: 'Sepete git',
    addedToast: 'Sepete eklendi',
    addedAllToast: 'Ürünler sepete eklendi',
    summary: (name, total) => `🛒 Bu liste için en ucuz: ${name} — ₺${total}`,
    busy: 'Asistan şu an biraz yoğun. Lütfen birkaç saniye sonra tekrar dene.',
    offline: 'Bağlantı sorunu — internetini kontrol edip tekrar dene.',
    retry: '↻ Tekrar dene',
  },
};
function asstLang() { return (window.getLang && window.getLang() === 'tr') ? 'tr' : 'en'; }
function asstTexts() { return ASST[asstLang()]; }

// Karşılama balonu referansı — dil değişince güncellenir
let greetingBubble = null;

// Başlık, alt başlık, placeholder, öneri çipleri ve karşılamayı seçili dile uydur
function applyAsstUI() {
  const L = asstTexts();
  const titleEl = document.querySelector('.ai-title');
  const subEl = document.querySelector('.ai-subtitle');
  if (titleEl) titleEl.textContent = L.title;
  if (subEl) subEl.textContent = L.subtitle;
  if (inputEl) inputEl.placeholder = L.placeholder;
  if (suggEl) {
    suggEl.querySelectorAll('.ai-chip').forEach((chip, i) => {
      if (L.chips[i]) { chip.textContent = L.chips[i].label; chip.dataset.q = L.chips[i].q; }
    });
  }
  if (greetingBubble) greetingBubble.textContent = L.greeting;
}

// ---- Katalog ----
async function loadCatalog() {
  try {
    const [p, pr, m, c] = await Promise.all([
      DB.getProducts(), DB.getAllPricesGrouped(), DB.getMarkets(), DB.getCategories()
    ]);
    PRODUCTS = p; PRICES = pr; MARKETS = m; CATS = c;
    catalogReady = true;
  } catch (e) { console.error('Katalog yüklenemedi:', e); }
}

// Kullanıcının yazdığı dili kabaca algıla (Türkçe karakter veya yaygın kelimeler → tr)
function detectLang(text) {
  const t = ' ' + (text || '').toLowerCase() + ' ';
  if (/[ışğüöçİıĞŞ]/.test(text)) return 'tr';
  const trWords = [' ne ', ' lazım', ' gerek', ' yapaca', ' istiyor', ' sile', ' için ', ' bana ', ' nasıl', ' malzeme', ' alay', ' hazırla'];
  if (trWords.some(w => t.includes(w))) return 'tr';
  return 'en';
}

function norm(s) {
  return (s || '').toLowerCase()
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c')
    .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o')
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// HTML kaçışı — AI'dan gelen metni innerHTML'e koymadan önce güvenli hâle getir
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// qty metninden satın alınacak PAKET sayısını çıkar (örn. "2 adet"→2, "3 tane"→3).
// Ağırlık/hacim ("500 ml", "125 gr") tek paketle karşılanır kabul edilir → 1.
function parseQty(qtyStr) {
  const s = norm(qtyStr || '');
  const m = s.match(/(\d+(?:[.,]\d+)?)/);
  if (!m) return 1;
  const num = parseFloat(m[1].replace(',', '.'));
  if (!isFinite(num) || num <= 0) return 1;
  const discrete = /\b(adet|tane|paket|kutu|sise|sisesi|kavanoz|demet|bag|pack|piece|pcs|pc)\b/.test(s);
  const measure = /\b(kg|g|gr|gram|ml|cl|lt|l|litre|liter)\b/.test(s);
  if (discrete) return Math.max(1, Math.round(num));
  if (measure) return 1;            // sub-paket ölçü → tek paket yeterli
  return Math.max(1, Math.round(num)); // birimsiz sade sayı → adet say
}

function productPrices(p) { return PRICES[p.id] || p.prices || {}; }

function cheapestOf(p) {
  const pp = productPrices(p);
  const arr = Object.entries(pp)
    .filter(([m]) => MARKETS[m])
    .map(([m, v]) => ({ marketId: m, price: typeof v === 'object' ? v.price : v }))
    .filter(x => typeof x.price === 'number');
  arr.sort((a, b) => a.price - b.price);
  return arr[0] || null;
}

function priceMapOf(p) {
  const map = {};
  Object.entries(productPrices(p)).forEach(([m, v]) => {
    if (MARKETS[m]) map[m] = typeof v === 'object' ? v.price : v;
  });
  return map;
}

// Eşleştirmede yok sayılacak genel kelimeler (normalize edilmiş hâlleriyle)
const MATCH_STOPWORDS = new Set(['su', 'suyu', 'ile', 'icin', 'adet', 'paket', 'gr', 'kg', 'ml', 'lt', 'bir', 've', 'taze', 'tane']);

// Genel NİTELEYİCİLER: tek başlarına eşleşme KURAMAZLAR (yalnızca baş isim eşleşince bonus).
// Örn. "sıvı yağ"daki "sıvı" tek başına "Perwoll Siyah Sıvı Deterjan"a eşleşmesin.
const MATCH_GENERIC = new Set([
  'sivi', 'toz', 'siyah', 'beyaz', 'kirmizi', 'yesil', 'sari', 'klasik', 'hazir', 'dogal',
  'light', 'tam', 'yarim', 'yagli', 'yagsiz', 'buyuk', 'kucuk', 'mini', 'soguk', 'sicak',
  'geleneksel', 'ekstra', 'ozel', 'soslu', 'sade', 'kavrulmus', 'kizarmis', 'dilimli',
  'rende', 'ince', 'kalin', 'organik',
]);

// Katalog eş anlamlıları: kullanıcı/AI kelimesini katalogdaki karşılığına çevir
const MATCH_SYNONYMS = { tavuk: 'pilic' };

// Bir token, ürün adındaki bir KELİMEYLE eşleşiyor mu? (alt-dize değil — "süt" ≠ "sütaş")
// 10 = tam kelime eşleşmesi, 5 = ek toleranslı önek (deterjan ↔ deterjanı), 0 = yok.
function tokenWordScore(token, words) {
  let best = 0;
  for (const w of words) {
    if (token === w) return 10;                              // tam kelime — en güçlü
    if (token.length >= 4 && w.length >= 4 &&
        (w.startsWith(token) || token.startsWith(w))) best = Math.max(best, 5); // ek toleransı
  }
  return best;
}

// AI item adını katalogdaki en uygun ürünle eşleştir.
// KELİME-BAZLI + BAŞ İSİM KURALI: eşleşmenin geçerli olması için en az bir BAŞ İSİM
// (niteleyici olmayan kelime) ürün adında geçmeli. Niteleyiciler ("sıvı", "toz"…) tek
// başına eşleşme kuramaz; yalnızca baş isim eşleşince bonus verir. Gerçek eşleşme yoksa
// null döner (yanlış ürün göstermez). category sadece geçerli eşleşmeler arasında sıralar.
function matchProduct(name, category) {
  const q = norm(name);
  if (!q || !PRODUCTS.length) return null;
  // Eş anlamlıları uygula (tavuk → piliç), sonra anlamlı token'ları ayıkla
  let tokens = q.split(' ').filter(Boolean).map(t => MATCH_SYNONYMS[t] || t);
  let toks = tokens.filter(t => t.length >= 3 && !MATCH_STOPWORDS.has(t));
  if (!toks.length) toks = tokens.filter(t => t.length >= 3);
  if (!toks.length) return null;
  const headTokens = toks.filter(t => !MATCH_GENERIC.has(t));   // baş isimler
  const modTokens = toks.filter(t => MATCH_GENERIC.has(t));     // niteleyiciler
  if (!headTokens.length) return null;                          // sadece niteleyici → güvenilir eşleşme yok
  const cat = (category || '').trim();

  let bestP = null, bestScore = 0, bestPrice = Infinity;
  for (const p of PRODUCTS) {
    const words = norm(p.name).split(' ').filter(Boolean);
    let headScore = 0, headMatched = 0;
    for (const t of headTokens) {
      const ts = tokenWordScore(t, words);
      if (ts > 0) headMatched++;
      headScore += ts;
    }
    if (headMatched === 0) continue;               // baş isim eşleşmiyorsa ürün geçersiz
    let modScore = 0;                              // niteleyiciler yalnızca doğru ürünü pekiştirir
    for (const t of modTokens) { if (tokenWordScore(t, words) > 0) modScore += 2; }
    let score = headScore + modScore + headMatched;
    // Kategori uyumu yalnızca GEÇERLİ eşleşmeler arasında sıralamayı etkiler (eleme yapmaz)
    if (cat && p.category) score += (p.category === cat) ? 6 : -4;
    const c = cheapestOf(p);
    if (!c) continue;
    if (score > bestScore || (score === bestScore && c.price < bestPrice)) {
      bestP = p; bestScore = score; bestPrice = c.price;
    }
  }
  if (!bestP) return null;
  const c = cheapestOf(bestP);
  return { product: bestP, marketId: c.marketId, price: c.price };
}

// ---- Render ----
function addBubble(text, who) {
  const div = document.createElement('div');
  div.className = `ai-bubble ${who}`;
  div.textContent = text;
  messagesEl.appendChild(div);
  scrollDown();
  return div;
}

function scrollDown() { messagesEl.scrollTop = messagesEl.scrollHeight; }

// Animasyonlu "yazıyor…" balonu
function typingBubble() {
  const div = document.createElement('div');
  div.className = 'ai-bubble bot typing';
  div.innerHTML = '<span class="ai-typing"><span></span><span></span><span></span></span>';
  messagesEl.appendChild(div);
  scrollDown();
  return div;
}

// Hata balonu + "tekrar dene" düğmesi (son isteği yeniden çalıştırır)
function addErrorBubble(text) {
  const div = addBubble(text, 'bot');
  const retry = document.createElement('button');
  retry.className = 'ai-retry-btn';
  retry.textContent = asstTexts().retry;
  retry.onclick = () => { div.remove(); runAssistant(); };
  div.appendChild(retry);
}

function renderResults(items) {
  const L = asstTexts();
  const wrap = document.createElement('div');
  wrap.className = 'ai-results';

  // Eşleştir + AYNI ürünü tekille (farklı AI item'ları aynı ürüne düşerse tek kart, tek ekleme)
  const matched = [];               // { item, match, count }
  const seen = new Map();           // productId -> matched index
  const unmatched = [];             // { item, count }
  items.forEach(it => {
    const m = matchProduct(it.name, it.category);
    const count = parseQty(it.qty);
    if (m) {
      const idx = seen.get(m.product.id);
      if (idx != null) {
        matched[idx].count = Math.max(matched[idx].count, count); // çift mention → adedi şişirme
      } else {
        seen.set(m.product.id, matched.length);
        matched.push({ item: it, match: m, count });
      }
    } else {
      unmatched.push({ item: it, count });
    }
  });
  // Kartlar: önce eşleşen (tekil) ürünler, sonra bulunamayanlar
  matched.forEach(({ item, match, count }) => wrap.appendChild(resultCard(item, match, count)));
  unmatched.forEach(({ item, count }) => wrap.appendChild(resultCard(item, null, count)));

  // Özet: tüm eşleşenler için en ucuz market (miktar-duyarlı)
  if (matched.length) {
    const totals = {};
    matched.forEach(({ match, count }) => {
      Object.entries(priceMapOf(match.product)).forEach(([mId, price]) => {
        totals[mId] = (totals[mId] || 0) + price * count;
      });
    });
    // Yalnızca tüm ürünleri kapsayan marketleri kıyasla
    const fullMarkets = Object.keys(totals).filter(mId =>
      matched.every(({ match }) => priceMapOf(match.product)[mId] != null));
    const pool = fullMarkets.length ? fullMarkets : Object.keys(totals);
    pool.sort((a, b) => totals[a] - totals[b]);
    const bestM = pool[0];
    if (bestM && MARKETS[bestM]) {
      const summary = document.createElement('div');
      summary.className = 'ai-result-summary';
      summary.textContent = L.summary(MARKETS[bestM].name, totals[bestM].toFixed(2));
      wrap.appendChild(summary);
    }

    const actions = document.createElement('div');
    actions.className = 'ai-results-actions';
    const addAll = document.createElement('button');
    addAll.className = 'ai-btn primary';
    addAll.textContent = L.addAll;
    addAll.onclick = () => {
      matched.forEach(({ match, count }) => addToCart(
        { id: match.product.id, name: match.product.name, unit: match.product.unit, image: match.product.image },
        priceMapOf(match.product), count, true
      ));
      showToast(L.addedAllToast);
      addAll.textContent = L.added;
    };
    const goCart = document.createElement('a');
    goCart.className = 'ai-btn secondary';
    goCart.href = 'sepet.html';
    goCart.textContent = L.goCart;
    goCart.style.textDecoration = 'none';
    goCart.style.display = 'inline-flex';
    goCart.style.alignItems = 'center';
    actions.appendChild(addAll);
    actions.appendChild(goCart);
    wrap.appendChild(actions);
  }

  messagesEl.appendChild(wrap);
  scrollDown();
}

// Bir konuşma turunun bot kısmını çiz: ürün varsa yerelleştirilmiş giriş + kartlar,
// yoksa AI'ın serbest yanıtı (alışveriş dışı yönlendirme).
function renderTurnBot(turn) {
  const L = asstTexts();
  if (turn.items && turn.items.length) {
    addBubble(L.intro, 'bot');
    renderResults(turn.items);
  } else if (turn.reply) {
    addBubble(turn.reply, 'bot');
  }
}

// Tüm sohbeti seçili dile göre yeniden çiz (dil değişiminde çağrılır).
function renderConversation() {
  const L = asstTexts();
  messagesEl.innerHTML = '';
  greetingBubble = addBubble(L.greeting, 'bot');
  turns.forEach(turn => {
    if (turn.user) addBubble(turn.user, 'user');
    renderTurnBot(turn);
  });
}

// Ürün etiketi: TR sayfada Türkçe katalog adını, EN sayfada AI'ın display'ini kullan
function itemLabel(item, product) {
  const tr = asstLang() === 'tr';
  if (product) return tr ? product.name : (item.display || product.name);
  return tr ? (item.name || item.display) : (item.display || item.name);
}

function resultCard(item, match, count) {
  const L = asstTexts();
  count = count || 1;
  const card = document.createElement('div');
  card.className = 'ai-result-card';
  const qtyLabel = item.qty ? ` <span style="color:var(--text-subtle);font-weight:400">· ${esc(item.qty)}</span>` : '';
  if (match) {
    const p = match.product;
    const market = MARKETS[match.marketId];
    const lineTotal = match.price * count;
    const countLabel = count > 1 ? ` <span style="color:var(--text-subtle);font-weight:400">×${count}</span>` : '';
    card.innerHTML = `
      <img class="ai-result-img" src="${esc(p.image)}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1563636619-e9143da7973b?w=200&q=60'">
      <div class="ai-result-info">
        <div class="ai-result-name">${esc(itemLabel(item, p))}${countLabel}${qtyLabel}</div>
        <div class="ai-result-sub">${market ? esc(market.name) : ''} · ${L.cheapest}</div>
      </div>
      <span class="ai-result-price">₺${lineTotal.toFixed(2)}</span>
    `;
    const btn = document.createElement('button');
    btn.className = 'ai-add-btn';
    btn.textContent = '＋';
    btn.onclick = () => {
      addToCart({ id: p.id, name: p.name, unit: p.unit, image: p.image }, priceMapOf(p), count, true);
      btn.textContent = '✓';
      btn.classList.add('added');
      showToast(L.addedToast);
    };
    card.appendChild(btn);
    return card;
  }

  // Eşleşme yok → sade "bulunamadı" kartı (yanlış/benzer ürün önermeyiz)
  card.innerHTML = `
    <div class="ai-result-img" style="display:flex;align-items:center;justify-content:center;font-size:20px">🔍</div>
    <div class="ai-result-info">
      <div class="ai-result-name">${esc(itemLabel(item, null))}${qtyLabel}</div>
      <div class="ai-result-sub missing">${L.notFound}</div>
    </div>
  `;
  return card;
}

// ---- Gönderme ----
// Mevcut sohbet geçmişiyle proxy'ye sorar (hata sonrası "tekrar dene" de burayı çağırır,
// böylece kullanıcı mesajı ikinci kez eklenmez).
async function runAssistant() {
  sendEl.disabled = true;
  const typing = typingBubble();
  try {
    if (!catalogReady) await loadCatalog();
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    const res = await fetch(AI_PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        lang: detectLang(lastUser ? lastUser.content : ''),
        categories: CATS.map(c => c.slug),
      })
    });
    if (!res.ok) { const err = new Error('proxy ' + res.status); err.status = res.status; throw err; }
    const data = await res.json();
    typing.remove();

    const reply = data.reply || '';
    const items = Array.isArray(data.items) ? data.items : [];
    if (reply) messages.push({ role: 'assistant', content: reply });   // API bağlamı için ham yanıt
    const turn = { user: lastUser ? lastUser.content : '', reply, items };
    turns.push(turn);
    renderTurnBot(turn);                                                // kullanıcı balonu zaten gösterildi
  } catch (e) {
    console.error(e);
    typing.remove();
    const L = asstTexts();
    let msg = L.error;
    if (!navigator.onLine || (e && e.name === 'TypeError')) msg = L.offline;   // ağ/bağlantı sorunu
    else if (e && (e.status === 429 || e.status === 503)) msg = L.busy;         // kota/yoğunluk
    addErrorBubble(msg);
  } finally {
    sendEl.disabled = false;
    inputEl.focus();
  }
}

async function send(text) {
  text = (text || '').trim();
  if (!text) return;
  if (suggEl) suggEl.style.display = 'none';

  addBubble(text, 'user');
  messages.push({ role: 'user', content: text });
  inputEl.value = '';
  await runAssistant();
}

// ---- Events ----
formEl.addEventListener('submit', (e) => { e.preventDefault(); send(inputEl.value); });
if (suggEl) {
  suggEl.querySelectorAll('.ai-chip').forEach(chip => {
    chip.addEventListener('click', () => send(chip.dataset.q));
  });
}

// Karşılama (seçili dilde) + arayüz metinlerini uygula
renderConversation();
applyAsstUI();
// Dil değişince: tüm sohbeti (baloncuklar + sonuç kartları) ve arayüz metinlerini yeniden çiz
document.addEventListener('i18n:change', () => { renderConversation(); applyAsstUI(); });
loadCatalog();
