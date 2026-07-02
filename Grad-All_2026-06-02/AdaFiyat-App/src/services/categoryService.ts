import { collection, getDocs, query, orderBy, where, Firestore } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Product, MarketPrice } from './productService';

export interface Category {
    id: string;
    slug: string;
    name: string;
    name_en?: string;
    icon: string;
    order: number;
    active: boolean;
}

// Fallback English names by slug (used when Firestore doesn't have name_en)
const CATEGORY_EN_NAMES: Record<string, string> = {
    'all': 'All Products',
    'sebze-meyve': 'Fruits & Vegetables',
    'et-balik': 'Meat & Fish',
    'sut-urunleri': 'Dairy Products',
    'ekmek-unlu': 'Bakery',
    'icecek': 'Beverages',
    'temizlik': 'Cleaning',
    'kisisel-bakim': 'Personal Care',
    'dondurulmus': 'Frozen Foods',
    'hazir-yemek': 'Ready Meals',
    'atistirmalik': 'Snacks',
    'kahvalti': 'Breakfast',
    'konserve': 'Canned Goods',
    'tahil-bakliyat': 'Grains & Legumes',
    'yag-sos': 'Oils & Sauces',
    'ev-yasam': 'Home & Living',
    'bebek': 'Baby',
    'hayvan-mamasi': 'Pet Food',
};

const CATEGORY_TR_NAMES: Record<string, string> = {
    'all': 'Tüm Ürünler',
    'sebze-meyve': 'Sebze & Meyve',
    'et-balik': 'Et & Balık',
    'sut-urunleri': 'Süt Ürünleri',
    'ekmek-unlu': 'Fırın & Pastane',
    'icecek': 'İçecekler',
    'temizlik': 'Temizlik',
    'kisisel-bakim': 'Kişisel Bakım',
    'dondurulmus': 'Dondurulmuş',
    'hazir-yemek': 'Hazır Yemek',
    'atistirmalik': 'Atıştırmalık',
    'kahvalti': 'Kahvaltılık',
    'konserve': 'Konserve',
    'tahil-bakliyat': 'Bakliyat',
    'yag-sos': 'Yağ & Sos',
    'ev-yasam': 'Ev & Yaşam',
    'bebek': 'Bebek',
    'hayvan-mamasi': 'Evcil Hayvan',
    // New slugs that might be in DB
    'meat-deli': 'Et & Şarküteri',
    'bakery-breakfast': 'Fırın & Kahvaltılık',
    'pantry-canned': 'Kiler & Konserve',
    'pasta-legumes': 'Makarna & Bakliyat',
    'beverages-tea': 'İçecek & Çay',
    'baby': 'Bebek',
};

// Fallback for when category.name is English (Partial match supported)
const FALLBACK_TR_BY_NAME: { key: string, value: string }[] = [
    { key: 'meat, deli', value: 'Et & Şarküteri' },
    { key: 'meat', value: 'Et & Balık' },
    { key: 'deli', value: 'Şarküteri' },
    { key: 'charcuterie', value: 'Şarküteri' },
    { key: 'bakery, breakfast', value: 'Fırın & Kahvaltılık' },
    { key: 'bakery', value: 'Fırın & Pastane' },
    { key: 'breakfast', value: 'Kahvaltılık' },
    { key: 'pantry, canned', value: 'Temel Gıda & Konserve' },
    { key: 'pantry', value: 'Temel Gıda' },
    { key: 'canned', value: 'Konserve' },
    { key: 'pasta, legumes', value: 'Makarna & Bakliyat' },
    { key: 'pasta', value: 'Makarna' },
    { key: 'legumes', value: 'Bakliyat' },
    { key: 'beverages, tea', value: 'İçecek & Çay' },
    { key: 'beverages', value: 'İçecekler' },
    { key: 'tea', value: 'Çay' },
    { key: 'baby', value: 'Bebek' },
];

/** Returns the display name for a category based on current language */
export const getCategoryDisplayName = (category: Category, language: string): string => {
    if (language === 'en') {
        return category.name_en
            || CATEGORY_EN_NAMES[category.slug]
            || category.name; // Use name directly if English
    }
    
    // Check by slug first
    if (CATEGORY_TR_NAMES[category.slug]) {
        return CATEGORY_TR_NAMES[category.slug];
    }
    
    // Check by partial name match if name is English
    if (category.name) {
        const lowerName = category.name.trim().toLowerCase();
        for (const fallback of FALLBACK_TR_BY_NAME) {
            if (lowerName.includes(fallback.key) || lowerName.startsWith(fallback.key)) {
                return fallback.value;
            }
        }
    }

    return category.name;
};

export const fetchCategories = async (): Promise<Category[]> => {
    try {
        if (!db) {
            console.error('Firebase not initialized');
            return [];
        }
        const categoriesRef = collection(db, 'categories');
        const q = query(categoriesRef, orderBy('order'));
        const snapshot = await getDocs(q);
        
        const categories: Category[] = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.active !== false) {
                categories.push({
                    id: doc.id,
                    slug: data.slug,
                    name: data.name,
                    name_en: data.name_en || undefined,
                    icon: data.icon || '🛍️',
                    order: data.order || 0,
                    active: data.active !== false
                });
            }
        });
        
        return categories;
    } catch (error) {
        console.error('Error fetching categories from Firebase:', error);
        return [];
    }
};

// Market id'lerini görünen ada çevirir (diğer servislerle aynı eşleme)
const mapMarketName = (id: string): string => {
    switch (id) {
        case 'metropol': return 'Metropol';
        case 'sokmar': return 'Şokmar';
        case 'dima': return 'Dima';
        case 'macro': return 'Macro';
        case 'erulku': return 'Erülkü';
        case 'unimar': return 'Ünimar';
        default: return id || 'Unknown';
    }
};

// 'prices' koleksiyonunu bir kez çekip productId'ye göre gruplar (asıl fiyat kaynağı)
const loadPricesByProduct = async (database: Firestore): Promise<Record<string, MarketPrice[]>> => {
    const map: Record<string, MarketPrice[]> = {};
    try {
        const pricesSnap = await getDocs(collection(database, 'prices'));
        pricesSnap.forEach(pDoc => {
            const pData = pDoc.data() as any;
            const pid = pData.productId;
            if (!pid) return;
            if (!map[pid]) map[pid] = [];
            map[pid].push({
                market: mapMarketName(pData.marketId || pData.market),
                price: pData.price,
                oldPrice: typeof pData.oldPrice === 'number' ? pData.oldPrice : undefined,
                lastUpdated: pData.updatedAt?.toDate?.()?.toISOString() || undefined
            });
        });
    } catch (e) {
        console.warn('prices koleksiyonu okunamadı, nested fiyatlara düşülüyor:', e);
    }
    return map;
};

// Bir ürün dokümanını + fiyatları Product nesnesine dönüştürür
const buildProduct = (id: string, data: any, pricesByProduct: Record<string, MarketPrice[]>): Product => {
    let marketPrices: MarketPrice[] = pricesByProduct[id] || [];
    if (marketPrices.length === 0 && data.prices) {
        marketPrices = Object.entries(data.prices).map(([market, priceData]: [string, any]) => ({
            market: mapMarketName(market),
            price: priceData.price,
            oldPrice: typeof priceData.oldPrice === 'number' ? priceData.oldPrice : undefined,
            lastUpdated: priceData.updatedAt?.toDate?.()?.toISOString() || undefined
        }));
    }
    const sortedPrices = [...marketPrices].sort((a, b) => a.price - b.price);
    return {
        barcode: id,
        name: data.name || 'Bilinmeyen Ürün',
        price: sortedPrices[0]?.price || 0,
        category: data.category || 'all',
        description: data.description || '',
        imageUrl: data.image || data.imageUrl || undefined,
        supermarket: sortedPrices[0]?.market || 'Bilinmeyen',
        brand: data.brand || 'Bilinmeyen Marka',
        quantity: data.unit || data.quantity || undefined,
        tag: data.tag || undefined,
        createdAt: data.createdAt || undefined,
        marketPrices: sortedPrices,
        cheapestPrice: sortedPrices[0]?.price || undefined,
        cheapestMarket: sortedPrices[0]?.market || undefined
    };
};

export const fetchProductsByCategory = async (categorySlug: string): Promise<Product[]> => {
    try {
        const database = db;
        if (!database) { console.error('Firebase not initialized'); return []; }

        const snapshot = await getDocs(query(collection(database, 'products'), where('category', '==', categorySlug)));
        const pricesByProduct = await loadPricesByProduct(database);

        const products: Product[] = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.active === false) return;
            products.push(buildProduct(doc.id, data, pricesByProduct));
        });
        return products;
    } catch (error) {
        console.error('Error fetching products by category:', error);
        return [];
    }
};

// TÜM ürünleri fiyatlarıyla getirir (web ana sayfası gibi)
export const fetchAllProducts = async (): Promise<Product[]> => {
    try {
        const database = db;
        if (!database) { console.error('Firebase not initialized'); return []; }

        const snapshot = await getDocs(collection(database, 'products'));
        const pricesByProduct = await loadPricesByProduct(database);

        const products: Product[] = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.active === false) return;
            products.push(buildProduct(doc.id, data, pricesByProduct));
        });
        return products;
    } catch (error) {
        console.error('Error fetching all products:', error);
        return [];
    }
};
