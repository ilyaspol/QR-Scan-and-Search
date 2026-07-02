// ============================================
// AdaFiyat — Firestore Database Helper
// ============================================
// Tüm Firestore okuma/yazma işlemleri bu modülden yapılır.
// firebase-config.js'den sonra yüklenmeli.
// ============================================

const DB = {
  // ===== MARKETS =====
  async getMarkets() {
    const snapshot = await db.collection('markets').orderBy('order').get();
    const markets = {};
    if (!snapshot.empty) {
      snapshot.forEach(doc => {
        markets[doc.id] = doc.data();
      });
    } else {
      // Fallback for mobile app structure
      markets['metropol'] = { name: 'Metropol', color: '#4A7C2E', short: 'MT', logo: 'metropol market.png', active: true, order: 1 };
      markets['sokmar'] = { name: 'Şokmar', color: '#0092D0', short: 'ŞM', logo: 'sokmar market.jpg', active: true, order: 2 };
      markets['dima'] = { name: 'Dima', color: '#0066A1', short: 'DM', logo: 'dima market.png', active: true, order: 3 };
      markets['macro'] = { name: 'Macro', color: '#E8642C', short: 'MC', logo: 'macro market.png', active: true, order: 4 };
      markets['erulku'] = { name: 'Erülkü', color: '#3AAA35', short: 'ER', logo: 'erulku market.jpg', active: true, order: 5 };
      markets['unimar'] = { name: 'Ünimar', color: '#E55C00', short: 'ÜN', logo: 'unimar market.jpg', active: true, order: 6 };
    }
    return markets;
  },

  async getMarket(marketId) {
    const doc = await db.collection('markets').doc(marketId).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  },

  async addMarket(marketId, data) {
    await db.collection('markets').doc(marketId).set({
      ...data,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },

  async updateMarket(marketId, data) {
    await db.collection('markets').doc(marketId).update({
      ...data,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },

  async deleteMarket(marketId) {
    await db.collection('markets').doc(marketId).update({ active: false });
  },

  // ===== CATEGORIES =====
  async getCategories() {
    const snapshot = await db.collection('categories').orderBy('order').get();
    const categories = [];
    if (!snapshot.empty) {
      snapshot.forEach(doc => {
        categories.push({ id: doc.id, ...doc.data() });
      });
    } else {
      categories.push(
        { slug: 'sut-urunleri',       name: 'Süt Ürünleri',        name_en: 'Dairy Products',        icon: '🥛', order: 1,  active: true },
        { slug: 'et-tavuk',           name: 'Et & Tavuk',          name_en: 'Meat & Poultry',        icon: '🥩', order: 2,  active: true },
        { slug: 'sarkuteri',          name: 'Şarküteri',           name_en: 'Deli & Charcuterie',    icon: '🧀', order: 3,  active: true },
        { slug: 'ekmek-firin',        name: 'Ekmek & Fırın',       name_en: 'Bakery & Bread',        icon: '🍞', order: 4,  active: true },
        { slug: 'kahvaltilik',        name: 'Kahvaltılık',         name_en: 'Breakfast Foods',       icon: '🍯', order: 5,  active: true },
        { slug: 'temel-gida',         name: 'Temel Gıda',          name_en: 'Staple Foods',          icon: '🍚', order: 6,  active: true },
        { slug: 'konserve-sos',       name: 'Konserve & Sos',      name_en: 'Canned Goods & Sauces', icon: '🥫', order: 7,  active: true },
        { slug: 'makarna-pirinc',     name: 'Makarna & Pirinç',    name_en: 'Pasta & Rice',          icon: '🍝', order: 8,  active: true },
        { slug: 'bakliyat-kuruyemis', name: 'Bakliyat & Kuruyemiş',name_en: 'Legumes & Nuts',        icon: '🌰', order: 9,  active: true },
        { slug: 'icecekler',          name: 'İçecekler',           name_en: 'Beverages',             icon: '🥤', order: 10, active: true },
        { slug: 'sicak-icecekler',    name: 'Çay & Kahve',         name_en: 'Tea & Coffee',          icon: '☕', order: 11, active: true },
        { slug: 'atistirmalik',       name: 'Atıştırmalık',        name_en: 'Snacks',                icon: '🍫', order: 12, active: true },
        { slug: 'bebek-urunleri',     name: 'Bebek Ürünleri',      name_en: 'Baby Products',         icon: '👶', order: 13, active: true },
        { slug: 'kisisel-bakim',      name: 'Kişisel Bakım',       name_en: 'Personal Care',         icon: '🧴', order: 14, active: true },
        { slug: 'temizlik',           name: 'Temizlik',            name_en: 'Cleaning Products',     icon: '🧹', order: 15, active: true }
      );
    }
    return categories;
  },

  async getCategoryBySlug(slug) {
    const snapshot = await db.collection('categories').where('slug', '==', slug).limit(1).get();
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() };
  },

  async addCategory(data) {
    return await db.collection('categories').add({
      ...data,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },

  async updateCategory(categoryId, data) {
    await db.collection('categories').doc(categoryId).update({
      ...data,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },

  async deleteCategory(categoryId) {
    await db.collection('categories').doc(categoryId).update({ active: false });
  },

  // ===== PRODUCTS =====
  async getProducts(filters = {}) {
    let query = db.collection('products');

    // Kategori filtresi varsa Firestore'da uygula
    if (filters.category && filters.category !== 'all') {
      query = query.where('category', '==', filters.category);
    }

    const snapshot = await query.get();
    let products = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      // Silinmiş ürünleri client-side filtrele (index gerektirmez)
      if (data.active === false) return;
      // NOT: Çözülen alanlar `...data`'dan SONRA gelmeli; aksi halde ham data
      // (örn. boş `image`) çözülen değerin üzerine yazar. Görsel alanı app ile
      // aynı sırayla çözülür: image → imageUrl → photo → placeholder.
      products.push({
        ...data,
        id: doc.id,
        barcode: data.barcode || doc.id,
        unit: data.unit || '',
        category: data.category || 'all',
        image: data.image || data.imageUrl || data.photo || 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80',
        rating: data.rating || 5.0
      });
    });

    // Client-side filtering
    if (filters.tag && filters.tag !== 'all') {
      products = products.filter(p => p.tag === filters.tag);
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      products = products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.category.includes(q) ||
        (p.unit && p.unit.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.includes(q))
      );
    }

    return products;
  },

  async getProductById(productId) {
    // 1) Doğrudan doküman kimliği (doc ID) ile dene — web admin'de eklenen ürünler
    //    auto-ID kullanır; mobilde eklenenlerde doc ID = barkod olabilir.
    let doc = await db.collection('products').doc(productId).get();
    // 2) Bulunamazsa: gelen değer barkod olabilir (ör. mobil sepetten gelen item.id
    //    barkodu taşır). 'barcode' alanına göre sorgulayıp gerçek dokümanı bul.
    if (!doc.exists) {
      const snapshot = await db.collection('products')
        .where('barcode', '==', String(productId))
        .limit(1)
        .get();
      if (snapshot.empty) {
        console.log(`[PRODUCT] "${productId}" ne doc ID ne de barcode olarak bulunamadı.`);
        return null;
      }
      doc = snapshot.docs[0];
      console.log(`[PRODUCT] "${productId}" barcode alanıyla eşleşti → gerçek doc ID="${doc.id}"`);
    }
    const data = doc.data();
    // Görsel alanını birden çok olası alandan çöz (app ile aynı: image → imageUrl → photo).
    const resolvedImage = data.image || data.imageUrl || data.photo || 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&q=80';
    console.log(`[IMAGE] product "${doc.id}" → image=${data.image ?? 'YOK'} imageUrl=${data.imageUrl ?? 'YOK'} photo=${data.photo ?? 'YOK'} → resolved=${resolvedImage}`);
    // Çözülen alanlar `...data`'dan SONRA gelmeli ki ham data üzerine yazmasın.
    // id: GERÇEK doküman kimliği (fiyat sorgusu bununla yapılmalı).
    return {
      ...data,
      id: doc.id,
      barcode: data.barcode || doc.id,
      unit: data.unit || '',
      category: data.category || 'all',
      image: resolvedImage,
      rating: data.rating || 5.0
    };
  },

  async getProductByBarcode(barcode) {
    // 1. Try fetching directly by doc ID first
    const doc = await db.collection('products').doc(barcode).get();
    if (doc.exists) {
      const data = doc.data();
      return { id: doc.id, barcode: data.barcode || doc.id, ...data };
    }
    // 2. Fallback to querying by barcode field
    const snapshot = await db.collection('products')
      .where('barcode', '==', barcode)
      .limit(1)
      .get();
    if (!snapshot.empty) {
      const foundDoc = snapshot.docs[0];
      const data = foundDoc.data();
      return { id: foundDoc.id, barcode: data.barcode || foundDoc.id, ...data };
    }
    return null;
  },

  async addProduct(data) {
    return await db.collection('products').add({
      ...data,
      active: true,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },

  async updateProduct(productId, data) {
    await db.collection('products').doc(productId).update({
      ...data,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },

  async deleteProduct(productId) {
    await db.collection('products').doc(productId).update({ active: false });
  },

  // Toplu ürün ekleme (CSV import için)
  async bulkAddProducts(productsArray) {
    const batch = db.batch();
    const results = { success: 0, errors: [] };

    for (let i = 0; i < productsArray.length; i++) {
      try {
        const ref = db.collection('products').doc();
        batch.set(ref, {
          ...productsArray[i],
          active: true,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        results.success++;

        // Firestore batch limiti: 500 işlem
        if ((i + 1) % 490 === 0) {
          await batch.commit();
        }
      } catch (err) {
        results.errors.push({ index: i, error: err.message });
      }
    }

    await batch.commit();
    return results;
  },

  // ===== PRICES =====
  async getPricesForProduct(productId) {
    const snapshot = await db.collection('prices')
      .where('productId', '==', productId)
      .get();
    const prices = {};
    if (!snapshot.empty) {
      snapshot.forEach(doc => {
        const data = doc.data();
        prices[data.marketId] = {
          id: doc.id,
          price: data.price,
          oldPrice: data.oldPrice || null,
          updatedAt: data.updatedAt
        };
      });
    } else {
      // Fallback: read from nested prices in product doc
      const doc = await db.collection('products').doc(productId).get();
      if (doc.exists && doc.data().prices) {
        for (const [marketId, priceObj] of Object.entries(doc.data().prices)) {
          prices[marketId] = {
            id: marketId,
            price: typeof priceObj === 'object' ? priceObj.price : priceObj,
            oldPrice: null,
            updatedAt: typeof priceObj === 'object' ? priceObj.updatedAt : null
          };
        }
      }
    }
    return prices;
  },

  async getAllPricesGrouped() {
    const grouped = {};
    const pricesSnap = await db.collection('prices').get();
    if (!pricesSnap.empty) {
      pricesSnap.forEach(doc => {
        const data = doc.data();
        if (!grouped[data.productId]) grouped[data.productId] = {};
        grouped[data.productId][data.marketId] = {
          price: data.price,
          oldPrice: data.oldPrice || null
        };
      });
    } else {
      // Fallback: Read nested prices from products
      const productsSnap = await db.collection('products').get();
      productsSnap.forEach(doc => {
        const data = doc.data();
        if (data.prices) {
          grouped[doc.id] = {};
          for (const [marketId, priceObj] of Object.entries(data.prices)) {
            grouped[doc.id][marketId] = {
              price: typeof priceObj === 'object' ? priceObj.price : priceObj,
              oldPrice: null
            };
          }
        }
      });
    }
    return grouped;
  },

  async setPrice(productId, marketId, price, oldPrice = null) {
    // Mevcut fiyat kaydını bul veya yeni oluştur
    const snapshot = await db.collection('prices')
      .where('productId', '==', productId)
      .where('marketId', '==', marketId)
      .limit(1)
      .get();

    const priceData = {
      productId,
      marketId,
      price,
      oldPrice,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    if (snapshot.empty) {
      await db.collection('prices').add(priceData);
    } else {
      await snapshot.docs[0].ref.update(priceData);
    }
  },

  // ===== USERS =====
  async getUser(uid) {
    const doc = await db.collection('users').doc(uid).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  },

  async createUser(uid, data) {
    await db.collection('users').doc(uid).set({
      ...data,
      role: 'user',
      savedProducts: [],
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  },

  async isAdmin(uid) {
    const user = await this.getUser(uid);
    return user && user.role === 'admin';
  },

  // ===== REPORTS (kullanıcının gönderdiği fiyat bildirimleri) =====
  async getUserReports(uid) {
    // orderBy + where bileşik indeks ister; indekse gerek kalmasın diye
    // sadece userId ile çekip tarihe göre istemcide sıralıyoruz.
    const snapshot = await db.collection('reports').where('userId', '==', uid).get();
    const reports = snapshot.docs.map(doc => {
      const d = doc.data();
      const created = d.createdAt && d.createdAt.toDate ? d.createdAt.toDate() : null;
      return {
        id: doc.id,
        barcode: d.barcode || '',
        correctPrice: d.correctPrice,
        storeName: d.storeName || '',
        status: d.status || 'pending',
        createdAt: created
      };
    });
    reports.sort((a, b) => (b.createdAt ? b.createdAt.getTime() : 0) - (a.createdAt ? a.createdAt.getTime() : 0));
    return reports;
  },

  async toggleSaveProduct(uid, productId) {
    const docRef = db.collection('favorites').doc(uid).collection('items').doc(productId);
    const doc = await docRef.get();

    if (doc.exists) {
      await docRef.delete();
      return false; // not saved
    } else {
      const product = await this.getProductById(productId);
      if (!product) throw new Error('Product not found: ' + productId);

      const pp = await this.getPricesForProduct(productId);
      const sorted = Object.entries(pp)
        .map(([m, v]) => [m, typeof v === 'object' ? v.price : v])
        .sort((a, b) => a[1] - b[1]);

      let cheapestPrice = null;
      let cheapestMarket = '';
      if (sorted.length > 0) {
        cheapestPrice = sorted[0][1];
        cheapestMarket = sorted[0][0];
      }

      await docRef.set({
        barcode: product.barcode || productId,
        name: product.name,
        brand: product.brand || 'Unknown',
        imageUrl: product.image || '',
        cheapestPrice: cheapestPrice,
        cheapestMarket: cheapestMarket,
        addedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      return true; // saved
    }
  },

  // ===== STATS (Admin Dashboard) =====
  async getStats() {
    const [productsSnap, marketsSnap, categoriesSnap, pricesSnap] = await Promise.all([
      db.collection('products').get(),
      db.collection('markets').get(),
      db.collection('categories').get(),
      db.collection('prices').get()
    ]);

    const products = { size: 0 };
    productsSnap.forEach(doc => { if (doc.data().active !== false) products.size++; });
    const markets = { size: 0 };
    marketsSnap.forEach(doc => { if (doc.data().active !== false) markets.size++; });
    const categories = { size: 0 };
    categoriesSnap.forEach(doc => { if (doc.data().active !== false) categories.size++; });
    const prices = pricesSnap;

    return {
      totalProducts: products.size,
      totalMarkets: markets.size,
      totalCategories: categories.size,
      totalPrices: prices.size
    };
  }
};

console.log('📦 DB modülü yüklendi');
