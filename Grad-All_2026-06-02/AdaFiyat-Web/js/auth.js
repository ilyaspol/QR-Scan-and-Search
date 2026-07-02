// ============================================
// AdaFiyat — Authentication & User Sync
// ============================================

const Auth = {
  currentUser: null,
  savedProducts: new Set(),
  isLoginMode: true,

  init() {
    this.bindEvents();

    // Güvenlik: Firebase 4 sn içinde yanıt vermezse yine de header'ı göster
    // (aksi halde auth hiç çözülmezse "Login" sonsuza dek gizli kalırdı).
    setTimeout(() => this.revealHeader(), 4000);

    // Kullanıcı giriş yapıp yapmadığını takip et
    auth.onAuthStateChanged(async (user) => {
      if (user) {
        console.log('User logged in:', user.email);
        this.currentUser = user;
        await this.loadUserData();
        this.updateUI(true);
      } else {
        console.log('User logged out');
        this.currentUser = null;
        this.savedProducts.clear();
        this.updateUI(false);
      }
      this.revealHeader();           // auth durumu artık kesin → header'ı göster (flash yok)
      this.updateFavoriteButtons();
      // Sepet kullanıcıya özel: girişliyse buluttan indir (içeride rozet+refresh yapar),
      // çıkışta sadece rozeti/sepeti tazele (boş gösterir).
      if (user && typeof hydrateCartFromCloud === 'function') {
        hydrateCartFromCloud();
      } else {
        if (typeof updateCartBadge === 'function') updateCartBadge();
        document.dispatchEvent(new CustomEvent('cart:refresh'));
      }
    });
  },

  // Auth durumu belli olunca header kullanıcı alanını görünür yap
  revealHeader() {
    const wrapper = document.getElementById('headerUserWrapper');
    if (wrapper) wrapper.classList.add('auth-ready');
  },

  bindEvents() {
    // Modalsız yapı - Sadece dropdown açma var

    const userMenuBtn = document.getElementById('headerUserBtn');
    if (userMenuBtn) {
      userMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('userDropdown')?.classList.toggle('open');
      });
    }

    // Boşluğa tıklayınca menüyü kapat
    document.addEventListener('click', (e) => {
      const dropdown = document.getElementById('userDropdown');
      if (dropdown && !e.target.closest('.header-user-wrapper')) {
        dropdown.classList.remove('open');
      }
    });
  },

  async loadUserData() {
    if (!this.currentUser) return;
    try {
      const snapshot = await db.collection('favorites').doc(this.currentUser.uid).collection('items').get();
      this.savedProducts = new Set();
      snapshot.forEach(doc => {
        this.savedProducts.add(doc.id);
      });
    } catch (err) {
      console.error('Error loading favorites:', err);
      this.savedProducts = new Set();
    }
  },

  // Giriş durumuna göre arayüzü güncelle
  updateUI(isLoggedIn) {
    const wrapper = document.getElementById('headerUserWrapper');
    if (!wrapper) return;
    const isTR = !!(window.getLang && window.getLang() === 'tr');

    if (isLoggedIn) {
      const emailStart = this.currentUser.email.substring(0, 2).toUpperCase();
      const displayName = (this.currentUser.displayName || '').trim();
      wrapper.innerHTML = `
        <button class="user-menu-btn" id="headerUserBtn">
          <div class="user-avatar">${emailStart}</div>
          ${isTR ? 'Hesabım' : 'My Account'}
          <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="2,4 6,8 10,4"/></svg>
        </button>
        <div class="user-dropdown" id="userDropdown">
          <div style="padding: 8px 16px; border-bottom: 1px solid var(--border-default); margin-bottom: 4px;">
            ${displayName ? `<div style="font-size:13px;font-weight:700;color:var(--text-default)">${displayName}</div>` : ''}
            <div style="font-size: 11px; color: var(--text-subtle);">${this.currentUser.email}</div>
          </div>
          <button class="user-dropdown-item" onclick="window.location.href='bildirimler.html'">🔔 ${isTR ? 'Bildirimler' : 'Notifications'}</button>
          <button class="user-dropdown-item" onclick="window.location.href='favoriler.html'">🔖 ${isTR ? 'Favorilerim' : 'Favorites'}</button>
          <button class="user-dropdown-item" onclick="window.location.href='sepet.html'">🛒 ${isTR ? 'Sepetim' : 'My Cart'}</button>
          <button class="user-dropdown-item" onclick="window.location.href='raporlarim.html'">📝 ${isTR ? 'Raporlarım' : 'My Reports'}</button>
          <button class="user-dropdown-item" onclick="Auth.logout()" style="color: var(--negative)">🚪 ${isTR ? 'Çıkış Yap' : 'Logout'}</button>
        </div>
      `;
    } else {
      wrapper.innerHTML = `
        <a href="login.html?v=3" class="user-menu-btn login-btn" id="headerLoginBtn" style="text-decoration:none;">
          ${isTR ? 'Giriş Yap' : 'Login'}
        </a>
      `;
    }
    this.bindEvents();

    // Mobile nav için de Giriş Yap linki ekle
    const mobileNav = document.getElementById('mobileNav');
    if (mobileNav) {
      const existingMobileLogin = document.getElementById('mobileLoginLink');
      if (existingMobileLogin) existingMobileLogin.remove();

      const link = document.createElement('a');
      link.id = 'mobileLoginLink';
      link.href = '#';
      link.className = 'mobile-nav-link';
      if (isLoggedIn) {
        link.onclick = (e) => { e.preventDefault(); Auth.logout(); toggleMobileMenu(); };
        link.innerHTML = `<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg> ${isTR ? 'Çıkış Yap' : 'Logout'}`;
      } else {
        link.onclick = (e) => { e.preventDefault(); window.location.href = 'login.html?v=3'; };
        link.innerHTML = `<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line></svg> ${isTR ? 'Giriş Yap / Kayıt Ol' : 'Login / Sign Up'}`;
      }
      mobileNav.appendChild(link);
    }
  },



  async logout() {
    await auth.signOut();
    window.location.reload();
  },

  // Favori ekleme / çıkarma işlemleri
  async toggleFavorite(productId) {
    if (!this.currentUser) {
      window.location.href = 'login.html?v=3';
      return;
    }

    // İnterneti beklemeden ekranı anında güncelle (hızlı hissettirsin diye)
    const isSaved = this.savedProducts.has(productId);
    if (isSaved) {
      this.savedProducts.delete(productId);
    } else {
      this.savedProducts.add(productId);
    }
    this.updateFavoriteButtons();

    // Şimdi asıl veritabanına yaz
    try {
      await DB.toggleSaveProduct(this.currentUser.uid, productId);
    } catch (err) {
      console.error('Failed to update favorite:', err);
      // Hata olursa işlemi geri al
      if (isSaved) this.savedProducts.add(productId);
      else this.savedProducts.delete(productId);
      this.updateFavoriteButtons();
    }
  },

  updateFavoriteButtons() {
    document.querySelectorAll('.card-save-btn').forEach(btn => {
      const productId = btn.dataset.product;
      if (!productId) return;
      
      const isSaved = this.savedProducts.has(productId);
      if (isSaved) {
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="var(--brand-pink)" stroke="var(--brand-pink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
        btn.classList.add('saved');
      } else {
        btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
        btn.classList.remove('saved');
      }
    });

    const detailBtn = document.getElementById('saveBtn');
    if (detailBtn) {
      // url'den id'yi al
      const urlParams = new URLSearchParams(window.location.search);
      const pid = urlParams.get('id');
      if (pid) {
        const isSaved = this.savedProducts.has(pid);
        const tt = (k, fb) => (window.t ? window.t(k) : fb);
        if (isSaved) {
          detailBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="var(--brand-pink)" stroke="var(--brand-pink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> ${tt('added_favorites', 'Added to Favorites')}`;
          detailBtn.style.color = 'var(--brand-pink)';
        } else {
          detailBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> ${tt('add_favorites', 'Add to Favorites')}`;
          detailBtn.style.color = '';
        }
      }
    }

    // Dropdown menüsündeki Favorilerim linkinin sayısını güncelle
    const favLink = document.querySelector('.user-dropdown-item[onclick*="favoriler.html"]');
    if (favLink) {
      const isTR = !!(window.getLang && window.getLang() === 'tr');
      favLink.textContent = `🔖 ${isTR ? 'Favorilerim' : 'Favorites'} (${this.savedProducts.size})`;
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  window.Auth = Auth;
  Auth.init();
});

// Dil değişince header'ı yeniden çiz: girişliyse hesap menüsü, değilse "Giriş Yap" linki
// hepsi seçili dile uysun.
document.addEventListener('i18n:change', () => {
  Auth.updateUI(!!Auth.currentUser);
  Auth.updateFavoriteButtons();
});
