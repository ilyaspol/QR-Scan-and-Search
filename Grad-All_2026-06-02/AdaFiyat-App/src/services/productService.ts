export interface MarketPrice {
    market: string;
    price: number;
    oldPrice?: number;       // yalnızca indirimde (oldPrice > price) anlamlı
    lastUpdated?: string;
}

export interface Product {
    barcode: string;
    name: string;
    price: number;
    category: string;
    description: string;
    imageUrl?: string;
    supermarket: string;
    brand?: string;
    quantity?: string;
    ingredients?: string;
    nutriscore?: string;
    tag?: string;            // 'indirimli' | 'yeni' | 'en-ucuz' ...
    createdAt?: any;         // Firestore Timestamp
    // Firebase prices
    marketPrices?: MarketPrice[];
    cheapestPrice?: number;
    cheapestMarket?: string;
    // Data source tracking
    fromOpenFoodFacts?: boolean;
}

// ============================================
// Fırsat / Yeni / İndirim yardımcıları (web ile aynı mantık)
// ============================================

// En yüksek indirim yüzdesi (yalnızca oldPrice > price olan marketlerden)
export const getDealInfo = (marketPrices?: MarketPrice[]): { isDeal: boolean; bestPct: number; oldPrice?: number; newPrice?: number } => {
    let bestPct = 0;
    let oldPrice: number | undefined;
    let newPrice: number | undefined;
    (marketPrices || []).forEach(mp => {
        if (typeof mp.oldPrice === 'number' && mp.oldPrice > mp.price) {
            const pct = (mp.oldPrice - mp.price) / mp.oldPrice * 100;
            if (pct > bestPct) { bestPct = pct; oldPrice = mp.oldPrice; newPrice = mp.price; }
        }
    });
    return { isDeal: bestPct > 0, bestPct: Math.round(bestPct), oldPrice, newPrice };
};

// Ürün fırsat mı? tag 'indirimli' VEYA bir markette fiyatı düşmüş
export const isProductDeal = (p: Product): boolean => {
    if (p.tag === 'indirimli') return true;
    return getDealInfo(p.marketPrices).isDeal;
};

// Ürün "yeni" mi? Bu tarihten önce eklenenler hariç; sonra eklenenler 21 gün New.
const NEW_PRODUCT_CUTOFF = new Date('2026-06-02T00:00:00').getTime();
const NEW_PRODUCT_DAYS = 21;
export const isProductNew = (p: Product): boolean => {
    if (p.tag === 'yeni') return true;
    const ts: any = p.createdAt;
    if (!ts) return false;
    let ms: number | null = null;
    if (typeof ts.toMillis === 'function') ms = ts.toMillis();
    else if (ts.seconds != null) ms = ts.seconds * 1000;
    else if (typeof ts === 'number') ms = ts;
    else { const d = new Date(ts); if (!isNaN(d.getTime())) ms = d.getTime(); }
    if (ms == null) return false;
    if (ms < NEW_PRODUCT_CUTOFF) return false;
    return (Date.now() - ms) <= NEW_PRODUCT_DAYS * 24 * 60 * 60 * 1000;
};

interface OpenFoodFactsProduct {
    code: string;
    product: {
        product_name?: string;
        product_name_en?: string;
        product_name_tr?: string;
        brands?: string;
        categories?: string;
        quantity?: string;
        image_url?: string;
        image_front_url?: string;
        image_front_small_url?: string;
        ingredients_text?: string;
        nutriscore_grade?: string;
    };
    status: number;
    status_verbose: string;
}

// Open Food Facts API endpoint
const OPEN_FOOD_FACTS_API = 'https://world.openfoodfacts.org/api/v0/product';

export const fetchProductByBarcode = async (barcode: string): Promise<Product | null> => {
    try {
        console.log(`Fetching product data for barcode: ${barcode}`);

        // Fetch only from Open Food Facts for product information
        const response = await fetch(`${OPEN_FOOD_FACTS_API}/${barcode}.json`);
        const openFoodData: OpenFoodFactsProduct = await response.json();

        let productInfo: Product = {
            barcode,
            name: 'Unknown Product',
            price: 0,
            category: 'Uncategorized',
            description: `Barcode: ${barcode}`,
            supermarket: 'Unknown',
        };

        // Process Open Food Facts data if available
        if (openFoodData.status === 1 && openFoodData.product) {
            const product = openFoodData.product;

            // Get product name (prefer Turkish, then English, then default)
            const productName = product.product_name_tr ||
                product.product_name_en ||
                product.product_name ||
                'Unknown Product';

            // Extract category (first category if multiple)
            const category = product.categories
                ? product.categories.split(',')[0].trim()
                : 'Uncategorized';

            productInfo = {
                ...productInfo,
                name: productName,
                brand: product.brands || 'Unknown Brand',
                category,
                description: product.ingredients_text || 'No description available',
                imageUrl: product.image_front_url || product.image_url || undefined,
                quantity: product.quantity || undefined,
                nutriscore: product.nutriscore_grade?.toUpperCase() || undefined,
                ingredients: product.ingredients_text,
                fromOpenFoodFacts: true, // Mark that this data came from Open Food Facts
            };
        }

        // Prices will be fetched from Firebase separately
        return productInfo;
    } catch (error) {
        console.error('Error fetching product:', error);

        // Return a fallback product on error
        return {
            barcode,
            name: 'Error Loading Product',
            price: 0,
            category: 'Error',
            description: 'Failed to fetch product data. Please try again.',
            supermarket: 'Unknown',
        };
    }
};
