// ============================================
// AdaFiyat — Web çoklu dil (TR/EN)
// Kullanım: [data-i18n="key"] metin, [data-i18n-ph="key"] placeholder.
// Ayrıca menü, footer ve login seçici ile otomatik çevrilir (her sayfada).
// ============================================
(function () {
  const DICT = {
    en: {
      // Header / nav
      nav_home: 'Home', nav_nearme: 'Near Me', nav_assistant: 'Assistant', nav_deals: 'Deals',
      login: 'Login',
      // Footer
      footer_desc1: 'AdaFiyat is an independent price comparison platform aiming to help consumers in North Cyprus find the best prices.',
      footer_desc2: 'You can compare prices in Metropol, Şokmar, Dima, Macro, Erülkü, and Ünimar markets.',
      // Home — hero
      hero_title_1: 'Search, compare,', hero_title_2: 'save money',
      hero_subtitle: 'Compare prices of over 200 products from 5 markets in North Cyprus with AdaFiyat',
      search_ph: 'Search product',
      // Home — section / grid
      all_products: 'All Products', products_found: 'products found', select_category: 'Select Category',
      tag_all: 'All', tag_discounted: '🔥 Discounted', tag_cheapest: '💰 Cheapest', tag_new: '✨ New',
      f_markets: 'Markets', f_price: 'Price Range', f_sort: 'Sort By',
      sort_relevance: 'Recommended', sort_price_asc: 'Price: Low to High', sort_price_desc: 'Price: High to Low',
      sort_savings: 'Most Savings', sort_name: 'A-Z Sort',
      empty_title: 'No results found', empty_desc: 'Try a different search term or filter.',
      deals_of_week: "This Week's Deals 🔥", see_all: 'See all →',
      // Dinamik (JS)
      save: 'Save', more_stores: 'more stores',
      home: 'Home', prev: 'Previous', next: 'Next', products_word: 'products',
      // Sepet
      my_cart: 'My Cart',
      cart_empty_title: 'Your cart is empty',
      cart_empty_desc: 'Add products to compare which market is cheapest for your whole basket.',
      browse_products: 'Browse products',
      cheapest_basket: 'Cheapest basket',
      markets_compared: 'All markets compared',
      lowest_total: 'Lowest total', same_total: 'Same total',
      products_label: 'Products', clear_cart: 'Clear cart',
      items_word: 'items', item_word: 'item', items_available: 'items available',
      vs_word: 'vs',
      split_plan_title: 'Smart shopping plan', split_plan_sub: 'Buy each item where it is cheapest',
      split_total: 'Split total', split_save_pre: 'Save', split_save_post: 'more vs a single store',
      split_same: 'Same as the cheapest single store', split_item_word: 'item', split_items_word: 'items',
      // Giriş / Kayıt
      login_title: 'Welcome', login_desc: 'Log in to compare prices and save your favorites.',
      signup_title: 'Create Account', signup_desc: 'Sign up in seconds and start enjoying AdaFiyat advantages.',
      email_label: 'Email Address', password_label: 'Password', confirm_label: 'Confirm Password',
      firstname_label: 'First Name', lastname_label: 'Last Name',
      firstname_ph: 'Your first name', lastname_ph: 'Your last name', confirm_ph: 'Re-enter your password',
      login_action: 'Login', signup_action: 'Sign Up',
      no_account: "Don't have an account?", have_account: 'Already have an account?',
      please_wait: 'Please wait...',
      err_generic: 'An error occurred.', err_bad_cred: 'Incorrect email or password.',
      err_email_used: 'This email address is already in use.',
      err_weak_pw: 'Password is too weak (at least 6 characters).',
      err_bad_email: 'Invalid email address.', err_pw_match: 'Passwords do not match.',
      err_name_required: 'Please enter your first and last name.',
      // Genel
      loading: 'Loading...', load_failed: 'Failed to load data. Please refresh the page.',
      load_failed_short: 'Failed to load data.',
      badge_popular: 'Popular', badge_sale: 'Price Dropped', badge_watched: 'Watched', badge_stock: 'In Stock',
      // Fırsatlar
      deals_title: 'Deals 🔥', discounted_products: 'discounted products', all_deals: 'All Deals',
      deals_empty_title: 'No deals right now',
      deals_empty_desc: 'There are no discounted products at the moment. Check back soon!',
      // Favoriler
      fav_title: '❤️ My Favorites', fav_subtitle: 'Current price comparisons of your saved products',
      loading_favorites: 'Loading your favorites...',
      fav_login_title: 'Please Login',
      fav_login_desc: 'You must login to save your favorite products and follow their current price comparisons.',
      login_signup: 'Login / Sign Up',
      fav_empty_title: 'No Favorites Yet',
      fav_empty_desc: 'You can add and track products in your favorites by clicking the heart button on their card.',
      // Yakınımda
      nearme_title: '📍 Markets Near Me',
      nearme_subtitle: 'View the nearest markets to your location, sorted by distance',
      loc_prompt_title: 'Share your location',
      loc_prompt_desc: 'You need to grant location permission so we can show you the nearest markets. Your location is only used to calculate distance.',
      find_location: 'Find My Location', getting_location: 'Getting location...', try_again: 'Try Again',
      loc_no_support: 'Your browser does not support location features.',
      loc_denied: 'Location permission denied. Please allow in browser settings.',
      loc_unavailable: 'Location information could not be retrieved. Check your internet connection.',
      loc_timeout: 'Location request timed out. Please try again.',
      loc_generic: 'Location could not be retrieved.',
      loc_received: 'Location received', branches_found: 'market branches found', nearest_word: 'Nearest',
      open_word: 'Open', min_word: 'min', directions: 'Directions',
      // Ürün detay
      err_product_not_found: 'Product not found.',
      err_product_removed: 'This product was not found or has been removed.',
      err_refresh: 'An error occurred. Please refresh the page.',
      err_no_price: 'Price information not found.',
      go_home: '← Go to Homepage', loading_product: 'Loading product details...', cat_general: 'General',
      share: 'Share', add_favorites: 'Add to Favorites', added_favorites: 'Added to Favorites',
      best_price: 'Best Price', price_range_word: 'Between', in_cart: 'In Cart', add_to_cart: 'Add to Cart',
      price_asc_short: 'Price ↑', price_desc_short: 'Price ↓',
      related_title: 'Related Products', related_desc: 'We selected similar products that might interest you.',
      price_history: 'Price History',
      price_history_desc: 'The price chart shows the lowest price change in markets over the last 30 days.',
      current_lowest: 'Current lowest', alltime_lowest: 'All-time lowest', market_diff_label: 'Difference between markets',
      specifications: 'Specifications', spec_product_name: 'Product Name', spec_barcode: 'Barcode', spec_category: 'Category',
      feedback_text: 'Did you see an incorrect price for this product? Let us know, we will fix it.',
      submit_feedback: 'Submit Feedback', login_to_feedback: 'Please login to submit feedback.',
      cheapest_check: '✓ Cheapest', in_stock: 'In Stock', today_word: 'Today', days_ago: 'd ago',
      // Fiyat hatası bildir (rapor)
      report_title: 'Report Price Error',
      report_subtitle: 'Help protect Cyprus shopping budgets by reporting incorrect price or store information.',
      report_barcode_label: 'Barcode', report_barcode_ph: 'Enter product barcode',
      report_price_label: 'Correct Price (TL)', report_price_ph: 'Example: 45.90',
      report_store_label: 'Store Name', report_store_ph: 'Example: Metropol, Sokmar',
      report_submit: 'Submit Report', report_back: '← Go Back',
      report_must_login: 'You must be logged in.',
      report_sending: 'Sending...',
      report_success: 'Your feedback has been successfully submitted. Thank you!',
      report_err_submit: 'An error occurred while sending feedback. Please try again.',
      report_err_barcode_required: 'Barcode is required.',
      report_err_barcode_digits: 'Barcode must consist of digits only.',
      report_err_price: 'Please enter a valid price.',
      report_err_store_required: 'Store name is required.',
      report_err_store_short: 'Store name must be at least 2 characters.',
    },
    tr: {
      nav_home: 'Ana Sayfa', nav_nearme: 'Yakınımda', nav_assistant: 'Asistan', nav_deals: 'Fırsatlar',
      login: 'Giriş Yap',
      footer_desc1: 'AdaFiyat, Kuzey Kıbrıs’taki tüketicilerin en uygun fiyatları bulmasına yardımcı olmayı amaçlayan bağımsız bir fiyat karşılaştırma platformudur.',
      footer_desc2: 'Metropol, Şokmar, Dima, Macro, Erülkü ve Ünimar marketlerindeki fiyatları karşılaştırabilirsiniz.',
      hero_title_1: 'Ara, karşılaştır,', hero_title_2: 'paradan tasarruf et',
      hero_subtitle: 'AdaFiyat ile Kuzey Kıbrıs’taki marketlerde 200’den fazla ürünün fiyatını karşılaştır',
      search_ph: 'Ürün ara',
      all_products: 'Tüm Ürünler', products_found: 'ürün bulundu', select_category: 'Kategori Seç',
      tag_all: 'Tümü', tag_discounted: '🔥 İndirimli', tag_cheapest: '💰 En Ucuz', tag_new: '✨ Yeni',
      f_markets: 'Marketler', f_price: 'Fiyat Aralığı', f_sort: 'Sırala',
      sort_relevance: 'Önerilen', sort_price_asc: 'Fiyat: Düşükten Yükseğe', sort_price_desc: 'Fiyat: Yüksekten Düşüğe',
      sort_savings: 'En Çok Tasarruf', sort_name: 'A-Z Sırala',
      empty_title: 'Sonuç bulunamadı', empty_desc: 'Farklı bir arama veya filtre dene.',
      deals_of_week: 'Bu Haftanın Fırsatları 🔥', see_all: 'Tümünü gör →',
      save: 'Kazan', more_stores: 'market daha',
      home: 'Ana Sayfa', prev: 'Önceki', next: 'Sonraki', products_word: 'ürün',
      // Sepet
      my_cart: 'Sepetim',
      cart_empty_title: 'Sepetin boş',
      cart_empty_desc: 'Tüm sepetin için en ucuz marketi görmek üzere ürün ekle.',
      browse_products: 'Ürünlere göz at',
      cheapest_basket: 'En ucuz sepet',
      markets_compared: 'Marketlere göre',
      lowest_total: 'En düşük', same_total: 'Aynı tutar',
      products_label: 'Ürünler', clear_cart: 'Temizle',
      items_word: 'ürün', item_word: 'ürün', items_available: 'ürün mevcut',
      vs_word: 'şuna göre:',
      split_plan_title: 'Akıllı alışveriş planı', split_plan_sub: 'Her ürünü en ucuz olduğu marketten al',
      split_total: 'Dağıtılmış toplam', split_save_pre: 'Tek markete göre', split_save_post: 'daha ucuz',
      split_same: 'En ucuz tek markete eşit', split_item_word: 'ürün', split_items_word: 'ürün',
      // Giriş / Kayıt
      login_title: 'Hoş geldin', login_desc: 'Fiyatları karşılaştırmak ve favorilerini kaydetmek için giriş yap.',
      signup_title: 'Hesap Oluştur', signup_desc: 'Saniyeler içinde kayıt ol ve AdaFiyat avantajlarından yararlan.',
      email_label: 'E-posta Adresi', password_label: 'Şifre', confirm_label: 'Şifre Tekrar',
      firstname_label: 'Ad', lastname_label: 'Soyad',
      firstname_ph: 'Adınız', lastname_ph: 'Soyadınız', confirm_ph: 'Şifreyi tekrar girin',
      login_action: 'Giriş Yap', signup_action: 'Kayıt Ol',
      no_account: 'Hesabın yok mu?', have_account: 'Zaten hesabın var mı?',
      please_wait: 'Lütfen bekle...',
      err_generic: 'Bir hata oluştu.', err_bad_cred: 'E-posta veya şifre hatalı.',
      err_email_used: 'Bu e-posta adresi zaten kullanılıyor.',
      err_weak_pw: 'Şifre çok zayıf (en az 6 karakter).',
      err_bad_email: 'Geçersiz e-posta adresi.', err_pw_match: 'Şifreler eşleşmiyor.',
      err_name_required: 'Lütfen ad ve soyadını gir.',
      // Genel
      loading: 'Yükleniyor...', load_failed: 'Veriler yüklenemedi. Lütfen sayfayı yenileyin.',
      load_failed_short: 'Veriler yüklenemedi.',
      badge_popular: 'Popüler', badge_sale: 'Fiyat Düştü', badge_watched: 'Takipte', badge_stock: 'Stokta',
      // Fırsatlar
      deals_title: 'Fırsatlar 🔥', discounted_products: 'indirimli ürün', all_deals: 'Tüm Fırsatlar',
      deals_empty_title: 'Şu an fırsat yok',
      deals_empty_desc: 'Şu anda indirimli ürün yok. Yakında tekrar bak!',
      // Favoriler
      fav_title: '❤️ Favorilerim', fav_subtitle: 'Kaydettiğin ürünlerin güncel fiyat karşılaştırmaları',
      loading_favorites: 'Favorilerin yükleniyor...',
      fav_login_title: 'Lütfen Giriş Yap',
      fav_login_desc: 'Favori ürünlerini kaydetmek ve güncel fiyat karşılaştırmalarını takip etmek için giriş yapmalısın.',
      login_signup: 'Giriş Yap / Kayıt Ol',
      fav_empty_title: 'Henüz Favori Yok',
      fav_empty_desc: 'Ürün kartındaki kalp butonuna tıklayarak ürünleri favorilerine ekleyip takip edebilirsin.',
      // Yakınımda
      nearme_title: '📍 Yakınımdaki Marketler',
      nearme_subtitle: 'Konumuna en yakın marketleri mesafeye göre sıralı gör',
      loc_prompt_title: 'Konumunu paylaş',
      loc_prompt_desc: 'En yakın marketleri gösterebilmemiz için konum iznini vermen gerekiyor. Konumun yalnızca mesafe hesaplamak için kullanılır.',
      find_location: 'Konumumu Bul', getting_location: 'Konum alınıyor...', try_again: 'Tekrar Dene',
      loc_no_support: 'Tarayıcın konum özelliklerini desteklemiyor.',
      loc_denied: 'Konum izni reddedildi. Lütfen tarayıcı ayarlarından izin ver.',
      loc_unavailable: 'Konum bilgisi alınamadı. İnternet bağlantını kontrol et.',
      loc_timeout: 'Konum isteği zaman aşımına uğradı. Lütfen tekrar dene.',
      loc_generic: 'Konum alınamadı.',
      loc_received: 'Konum alındı', branches_found: 'market şubesi bulundu', nearest_word: 'En yakın',
      open_word: 'Açık', min_word: 'dk', directions: 'Yol Tarifi',
      // Ürün detay
      err_product_not_found: 'Ürün bulunamadı.',
      err_product_removed: 'Bu ürün bulunamadı ya da kaldırılmış.',
      err_refresh: 'Bir hata oluştu. Lütfen sayfayı yenile.',
      err_no_price: 'Fiyat bilgisi bulunamadı.',
      go_home: '← Ana Sayfaya Git', loading_product: 'Ürün detayları yükleniyor...', cat_general: 'Genel',
      share: 'Paylaş', add_favorites: 'Favorilere Ekle', added_favorites: 'Favorilere Eklendi',
      best_price: 'En İyi Fiyat', price_range_word: 'Arası', in_cart: 'Sepette', add_to_cart: 'Sepete Ekle',
      price_asc_short: 'Fiyat ↑', price_desc_short: 'Fiyat ↓',
      related_title: 'Benzer Ürünler', related_desc: 'İlgini çekebilecek benzer ürünleri seçtik.',
      price_history: 'Fiyat Geçmişi',
      price_history_desc: 'Fiyat grafiği son 30 günde marketlerdeki en düşük fiyat değişimini gösterir.',
      current_lowest: 'Şu anki en düşük', alltime_lowest: 'Tüm zamanların en düşüğü', market_diff_label: 'Marketler arası fark',
      specifications: 'Özellikler', spec_product_name: 'Ürün Adı', spec_barcode: 'Barkod', spec_category: 'Kategori',
      feedback_text: 'Bu ürün için hatalı bir fiyat mı gördün? Bize bildir, düzeltelim.',
      submit_feedback: 'Geri Bildirim Gönder', login_to_feedback: 'Geri bildirim göndermek için giriş yap.',
      cheapest_check: '✓ En ucuz', in_stock: 'Stokta', today_word: 'Bugün', days_ago: 'g önce',
      // Fiyat hatası bildir (rapor)
      report_title: 'Fiyat Hatası Bildir',
      report_subtitle: 'Hatalı fiyat veya market bilgisini bildirerek Kıbrıs’taki alışveriş bütçelerini korumaya yardımcı ol.',
      report_barcode_label: 'Barkod', report_barcode_ph: 'Ürün barkodunu girin',
      report_price_label: 'Doğru Fiyat (TL)', report_price_ph: 'Örnek: 45.90',
      report_store_label: 'Market Adı', report_store_ph: 'Örnek: Metropol, Şokmar',
      report_submit: 'Raporu Gönder', report_back: '← Geri Dön',
      report_must_login: 'Giriş yapmış olmalısın.',
      report_sending: 'Gönderiliyor...',
      report_success: 'Bildirimin başarıyla gönderildi. Teşekkürler!',
      report_err_submit: 'Bildirim gönderilirken bir hata oluştu. Lütfen tekrar dene.',
      report_err_barcode_required: 'Barkod gerekli.',
      report_err_barcode_digits: 'Barkod yalnızca rakamlardan oluşmalı.',
      report_err_price: 'Lütfen geçerli bir fiyat gir.',
      report_err_store_required: 'Market adı gerekli.',
      report_err_store_short: 'Market adı en az 2 karakter olmalı.',
    },
  };

  let LANG = localStorage.getItem('adafiyat_lang') || 'en';

  function t(key) {
    return (DICT[LANG] && DICT[LANG][key]) || DICT.en[key] || key;
  }

  // Menü linklerini href'e göre, footer'ı seçiciyle çevir (her sayfada otomatik)
  function applyChrome() {
    document.querySelectorAll('.header-link').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (href.includes('index')) a.textContent = t('nav_home');
      else if (href.includes('yakinimda')) a.textContent = '📍 ' + t('nav_nearme');
      else if (href.includes('asistan')) a.textContent = '🤖 ' + t('nav_assistant');
      else if (href.includes('firsat')) a.textContent = '🔥 ' + t('nav_deals');
    });
    // Mobil nav: SVG'yi bozmadan yalnızca sondaki metin düğümünü değiştir
    document.querySelectorAll('.mobile-nav-link').forEach((a) => {
      const href = a.getAttribute('href') || '';
      let label = '';
      if (href.includes('index')) label = t('nav_home');
      else if (href.includes('yakinimda')) label = t('nav_nearme');
      else if (href.includes('asistan')) label = t('nav_assistant');
      else if (href.includes('firsat')) label = t('nav_deals');
      else if (href.includes('kategori')) label = (LANG === 'tr' ? 'Kategoriler' : 'Categories');
      if (!label) return;
      const textNode = [...a.childNodes].reverse().find((n) => n.nodeType === 3 && n.textContent.trim());
      if (textNode) textNode.textContent = ' ' + label;
    });
    const loginBtn = document.getElementById('headerLoginBtn');
    if (loginBtn) loginBtn.textContent = t('login');
    const footers = document.querySelectorAll('.footer-desc');
    if (footers[0]) footers[0].textContent = t('footer_desc1');
    if (footers[1]) footers[1].textContent = t('footer_desc2');
    const lt = document.getElementById('langToggle');
    if (lt) lt.textContent = LANG.toUpperCase();
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
    });
    applyChrome();
    document.dispatchEvent(new CustomEvent('i18n:change', { detail: { lang: LANG } }));
  }

  function toggleLang() {
    LANG = LANG === 'en' ? 'tr' : 'en';
    localStorage.setItem('adafiyat_lang', LANG);
    applyI18n();
  }

  // ===== Kategori adı çevirisi (veritabanı adları İngilizce olabilir) =====
  const CAT_TR_BY_SLUG = {
    'sut-urunleri': 'Süt Ürünleri', 'et-tavuk': 'Et & Tavuk', 'et-balik': 'Et & Balık',
    'sarkuteri': 'Şarküteri', 'ekmek-firin': 'Ekmek & Fırın', 'ekmek-unlu': 'Fırın & Pastane',
    'kahvaltilik': 'Kahvaltılık', 'kahvalti': 'Kahvaltılık', 'temel-gida': 'Temel Gıda',
    'konserve-sos': 'Konserve & Sos', 'konserve': 'Konserve', 'makarna-pirinc': 'Makarna & Pirinç',
    'bakliyat-kuruyemis': 'Bakliyat & Kuruyemiş', 'tahil-bakliyat': 'Bakliyat', 'icecekler': 'İçecekler',
    'icecek': 'İçecekler', 'sicak-icecekler': 'Çay & Kahve', 'atistirmalik': 'Atıştırmalık',
    'bebek-urunleri': 'Bebek Ürünleri', 'bebek': 'Bebek', 'kisisel-bakim': 'Kişisel Bakım',
    'temizlik': 'Temizlik', 'sebze-meyve': 'Sebze & Meyve', 'meyve-sebze': 'Meyve & Sebze',
    'dondurulmus': 'Dondurulmuş', 'dondurma': 'Dondurma', 'hazir-yemek': 'Hazır Yemek',
    'yag-sos': 'Yağ & Sos', 'ev-yasam': 'Ev & Yaşam', 'hayvan-mamasi': 'Evcil Hayvan Maması',
    'meat-deli': 'Et & Şarküteri', 'bakery-breakfast': 'Fırın & Kahvaltılık',
    'pantry-canned': 'Temel Gıda & Konserve', 'pasta-legumes': 'Makarna & Bakliyat',
    'beverages-tea': 'İçecek & Çay', 'baby': 'Bebek',
  };
  const CAT_TR_BY_NAME = {
    'dairy products': 'Süt Ürünleri', 'meat & poultry': 'Et & Tavuk', 'meat and poultry': 'Et & Tavuk',
    'meat & fish': 'Et & Balık', 'deli & charcuterie': 'Şarküteri', 'charcuterie': 'Şarküteri',
    'bakery & bread': 'Ekmek & Fırın', 'bakery': 'Fırın & Pastane', 'breakfast foods': 'Kahvaltılık',
    'breakfast': 'Kahvaltılık', 'staple foods': 'Temel Gıda', 'canned goods & sauces': 'Konserve & Sos',
    'canned goods': 'Konserve', 'pasta & rice': 'Makarna & Pirinç', 'legumes & nuts': 'Bakliyat & Kuruyemiş',
    'beverages': 'İçecekler', 'drinks': 'İçecekler', 'tea & coffee': 'Çay & Kahve', 'snacks': 'Atıştırmalık',
    'baby products': 'Bebek Ürünleri', 'baby': 'Bebek', 'personal care': 'Kişisel Bakım',
    'cleaning products': 'Temizlik', 'cleaning': 'Temizlik', 'fruits & vegetables': 'Sebze & Meyve',
    'vegetables & fruits': 'Sebze & Meyve', 'frozen foods': 'Dondurulmuş', 'frozen': 'Dondurulmuş',
    'ready meals': 'Hazır Yemek', 'oils & sauces': 'Yağ & Sos', 'home & living': 'Ev & Yaşam',
    'pet food': 'Evcil Hayvan Maması', 'ice cream': 'Dondurma',
  };

  // cat: { slug, name, name_en } → seçili dilde ad
  window.translateCategory = function (cat) {
    if (!cat) return '';
    if (LANG === 'tr') {
      const byName = CAT_TR_BY_NAME[(cat.name || '').trim().toLowerCase()] || CAT_TR_BY_NAME[(cat.name_en || '').trim().toLowerCase()];
      return CAT_TR_BY_SLUG[cat.slug] || byName || cat.name || cat.name_en || '';
    }
    return cat.name_en || cat.name || '';
  };

  // Genel erişim (app.js vb. dinamik metinler için)
  window.t = t;
  window.toggleLang = toggleLang;
  window.getLang = () => LANG;

  document.addEventListener('DOMContentLoaded', applyI18n);
})();
