// ============================================
// AdaFiyat — Raporlarım (kullanıcının gönderdiği fiyat bildirimleri)
// ============================================

const contentEl = document.getElementById('reportsContent');
const titleEl = document.getElementById('pageTitle');
const subEl = document.getElementById('pageSubtitle');

const isTR = () => !!(window.getLang && window.getLang() === 'tr');
const TXT = {
  tr: {
    title: '📝 Raporlarım', sub: 'Gönderdiğin fiyat bildirimleri',
    loading: 'Raporların yükleniyor...',
    login_title: 'Lütfen Giriş Yap', login_desc: 'Gönderdiğin raporları görmek için giriş yapmalısın.', login_btn: 'Giriş Yap / Kayıt Ol',
    empty_title: 'Henüz rapor yok', empty_desc: 'Bir ürün sayfasından hatalı fiyat bildirdiğinde raporların burada listelenir.', browse: 'Ürünlere göz at',
    price: 'Bildirilen fiyat', store: 'Market', barcode: 'Barkod', fail: 'Veriler yüklenemedi.',
    st_pending: 'Beklemede', st_approved: 'Onaylandı', st_rejected: 'Reddedildi'
  },
  en: {
    title: '📝 My Reports', sub: 'Price reports you have submitted',
    loading: 'Loading your reports...',
    login_title: 'Please Login', login_desc: 'You must log in to view your reports.', login_btn: 'Login / Sign Up',
    empty_title: 'No reports yet', empty_desc: 'When you report an incorrect price from a product page, your reports appear here.', browse: 'Browse products',
    price: 'Reported price', store: 'Store', barcode: 'Barcode', fail: 'Failed to load data.',
    st_pending: 'Pending', st_approved: 'Approved', st_rejected: 'Rejected'
  }
};
const L = () => TXT[isTR() ? 'tr' : 'en'];

let nameByBarcode = {};
let lastReports = null;

function applyHeaderText() {
  if (titleEl) titleEl.textContent = L().title;
  if (subEl) subEl.textContent = L().sub;
}

function loadingHTML() {
  return `<div style="text-align:center;padding:120px 16px;color:var(--text-subtle)">
    <div style="font-size:40px;margin-bottom:12px">⏳</div>${L().loading}</div>`;
}

function showLoginPrompt() {
  lastReports = null;
  contentEl.innerHTML = `
    <div class="auth-prompt">
      <div class="auth-prompt-icon">🔒</div>
      <h2 class="auth-prompt-title">${L().login_title}</h2>
      <p class="auth-prompt-desc">${L().login_desc}</p>
      <a href="login.html?v=3" class="auth-btn">${L().login_btn}</a>
    </div>`;
}

function statusBadge(status) {
  const map = {
    pending: ['st_pending', '#9A6700', 'rgba(212,167,44,0.15)'],
    approved: ['st_approved', 'var(--positive)', 'var(--positive-bg)'],
    rejected: ['st_rejected', 'var(--negative)', 'var(--negative-bg)']
  };
  const [key, color, bg] = map[status] || map.pending;
  return `<span style="font-size:12px;font-weight:700;color:${color};background:${bg};padding:4px 10px;border-radius:999px;white-space:nowrap">${L()[key]}</span>`;
}

function renderReports(reports) {
  lastReports = reports;
  if (!reports.length) {
    contentEl.innerHTML = `
      <div class="auth-prompt">
        <div class="auth-prompt-icon">📝</div>
        <h2 class="auth-prompt-title">${L().empty_title}</h2>
        <p class="auth-prompt-desc">${L().empty_desc}</p>
        <a href="index.html" class="auth-btn">${L().browse}</a>
      </div>`;
    return;
  }

  const locale = isTR() ? 'tr-TR' : 'en-GB';
  const cards = reports.map(r => {
    const name = nameByBarcode[r.barcode] || (L().barcode + ' ' + r.barcode);
    const date = r.createdAt ? r.createdAt.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' }) : '';
    const price = typeof r.correctPrice === 'number' ? `₺${r.correctPrice.toFixed(2)}` : '-';
    return `<div style="display:flex;flex-direction:column;gap:8px;padding:16px 18px;background:var(--bg-page);border:1px solid var(--border-default);border-radius:var(--radius-l);box-shadow:var(--shadow-card);margin-bottom:12px">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
        <div style="font-size:15px;font-weight:600;color:var(--text-default);line-height:1.3">${name}</div>
        ${statusBadge(r.status)}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;color:var(--text-subtle)">
        <span>🏪 ${L().store}: <strong style="color:var(--text-body)">${r.storeName || '-'}</strong></span>
        <span>💵 ${L().price}: <strong style="color:var(--positive)">${price}</strong></span>
        ${date ? `<span>📅 ${date}</span>` : ''}
      </div>
      <div style="font-size:12px;color:var(--text-disabled)">${L().barcode}: ${r.barcode || '-'}</div>
    </div>`;
  }).join('');

  contentEl.innerHTML = `<div style="max-width:760px;margin:0 auto">${cards}</div>`;
}

function init() {
  applyHeaderText();
  auth.onAuthStateChanged(async (user) => {
    applyHeaderText();
    if (!user) { showLoginPrompt(); return; }
    contentEl.innerHTML = loadingHTML();
    try {
      Auth.currentUser = user;
      const [reports, products] = await Promise.all([DB.getUserReports(user.uid), DB.getProducts()]);
      nameByBarcode = {};
      products.forEach(p => { if (p.barcode) nameByBarcode[p.barcode] = p.name; });
      renderReports(reports);
    } catch (err) {
      console.error('Reports load error:', err);
      contentEl.innerHTML = `<div style="text-align:center;padding:48px;color:var(--negative)">${L().fail}</div>`;
    }
  });
}

// Dil değişince başlık + listeyi yeniden çiz
document.addEventListener('i18n:change', () => {
  applyHeaderText();
  if (lastReports) renderReports(lastReports);
  else if (!auth.currentUser) showLoginPrompt();
});

init();
