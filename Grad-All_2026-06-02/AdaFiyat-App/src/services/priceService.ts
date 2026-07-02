import { doc, getDoc, setDoc, serverTimestamp, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { MarketPrice } from './productService';

// Market names (web ile aynı 6 market)
export const MARKETS = {
    metropol: 'Metropol',
    sokmar: 'Şokmar',
    dima: 'Dima',
    macro: 'Macro',
    erulku: 'Erülkü',
    unimar: 'Ünimar',
};

export interface ProductData {
    name?: string;
    brand?: string;
    // NOT: Web admin paneli görseli `image` alanına yazıyor (urunler.html),
    // bazı eski/alternatif kayıtlarda ise `imageUrl`/`photo` olabiliyor. App tüm
    // bu alanları kontrol etmeli; aksi halde admin'den eklenen ürünlerde görsel boş gelir.
    image?: string;
    imageUrl?: string;
    photo?: string;
    category?: string;
    prices: {
        [marketName: string]: {
            price: number;
            updatedAt: any;
        };
    };
}

/**
 * Bir barkodun veritabanında saklanmış olabileceği eşdeğer biçimlerini üretir.
 * Tarayıcılar aynı ürünü kimi zaman UPC-A (12 hane), kimi zaman EAN-13 (başında 0
 * ile 13 hane) olarak döndürür. Veritabanı hangi biçimde kayıtlıysa onu yakalayabilmek
 * için tüm makul adayları sırayla deneriz. (Web tarafı barkodu hiç değiştirmeden
 * sakladığı/aradığı için burada da ASIL okunan değeri önce deneriz.)
 */
const buildBarcodeCandidates = (barcode: string): string[] => {
    const raw = String(barcode || '').trim();
    const candidates: string[] = [];
    const add = (b: string) => {
        if (b && !candidates.includes(b)) candidates.push(b);
    };

    add(raw); // her zaman önce okunan değerin kendisi

    // UPC-A (12 hane) <-> EAN-13 (başında 0): iki yönde de dene
    if (raw.length === 12) add('0' + raw);
    if (raw.length === 13 && raw.startsWith('0')) add(raw.substring(1));

    // EAN-8 bazen başında sıfırla 9 haneye uzayabilir
    if (raw.length === 9 && raw.startsWith('0')) add(raw.substring(1));

    return candidates;
};

/**
 * Fetch prices and product info from Firebase
 * Now uses products collection with barcode as document ID or queries by barcode field as fallback
 */
export const fetchPricesFromFirebase = async (barcode: string): Promise<{
    prices: MarketPrice[];
    name?: string;
    brand?: string;
    category?: string;
    imageUrl?: string;
}> => {
    try {
        if (!db) {
            console.error('Firebase not initialized');
            return { prices: [] };
        }

        let productData: ProductData | undefined;
        // Ürünün bulunduğu gerçek doküman kimliği (fiyat sorgusu bununla yapılır)
        let matchedId = '';

        // Okunan ham barkodu (kamera/galeri ortak akış) ve denenecek adayları logla.
        const candidates = buildBarcodeCandidates(barcode);
        console.log(
            `[BARCODE] lookup raw="${barcode}" (type=${typeof barcode}, len=${String(barcode).length}) → candidates=[${candidates.join(', ')}]`
        );

        // Olası barkod biçimlerini sırayla dene; ilk eşleşmede dur.
        for (const candidate of candidates) {
            // Firebase yol/doc-id için geçersiz karakterleri temizle
            const sanitizedBarcode = candidate.replace(/[\/\#\$\[\]]/g, '').trim();
            if (!sanitizedBarcode) continue;

            // 1) Doğrudan doküman kimliği (doc ID) ile dene
            const productRef = doc(db, 'products', sanitizedBarcode);
            const productSnap = await getDoc(productRef);
            if (productSnap.exists()) {
                productData = productSnap.data() as ProductData;
                matchedId = productSnap.id;
                console.log(`[BARCODE] MATCH via docId: read="${sanitizedBarcode}" == db.docId="${matchedId}" (name="${productData.name}")`);
                break;
            }

            // 2) Yedek: barcode alanı bu değere eşit olan dokümanı sorgula
            const q = query(collection(db, 'products'), where('barcode', '==', sanitizedBarcode));
            const snap = await getDocs(q);
            if (!snap.empty) {
                productData = snap.docs[0].data() as ProductData;
                matchedId = snap.docs[0].id;
                console.log(`[BARCODE] MATCH via 'barcode' field: read="${sanitizedBarcode}" == db.barcode (docId="${matchedId}", name="${productData.name}")`);
                break;
            }

            console.log(`[BARCODE] no match for candidate="${sanitizedBarcode}"`);
        }

        if (!productData) {
            console.log(`[BARCODE] NOT FOUND. read="${barcode}" tried=[${candidates.join(', ')}]`);
            return { prices: [] };
        }

        // Fiyatları prices koleksiyonundan çek (asıl veriler burada)
        const pricesQuery = query(collection(db, 'prices'), where('productId', '==', matchedId));
        const pricesSnap = await getDocs(pricesQuery);
        
        let prices: MarketPrice[] = [];
        
        if (!pricesSnap.empty) {
            pricesSnap.forEach(doc => {
                const data = doc.data();
                // Market ID'lerini düzgün isimlere çevir
                let marketName = data.marketId || data.market || 'Unknown';
                if (marketName === 'metropol') marketName = 'Metropol';
                else if (marketName === 'sokmar') marketName = 'Şokmar';
                else if (marketName === 'dima') marketName = 'Dima';
                else if (marketName === 'macro') marketName = 'Macro';
                else if (marketName === 'erulku') marketName = 'Erülkü';
                else if (marketName === 'unimar') marketName = 'Ünimar';
                
                prices.push({
                    market: marketName,
                    price: data.price,
                    lastUpdated: data.updatedAt?.toDate?.()?.toISOString() || undefined
                });
            });
        } else if (productData.prices) {
            // Eğer fiyat yoksa ürünün kendi içindeki eski fiyatları kullan
            prices = Object.entries(productData.prices).map(([market, data]) => ({
                market,
                price: (data as any).price,
                lastUpdated: (data as any).updatedAt?.toDate?.()?.toISOString() || undefined,
            }));
        }

        // Görsel alanını birden çok olası alandan çöz (image birincil — web admin böyle yazıyor).
        const resolvedImage = productData.image || productData.imageUrl || productData.photo || undefined;
        console.log(
            `[IMAGE] product "${matchedId}" fields → image=${productData.image ?? 'YOK'} ` +
            `imageUrl=${productData.imageUrl ?? 'YOK'} photo=${productData.photo ?? 'YOK'} ` +
            `→ resolved=${resolvedImage ?? 'YOK'}`
        );

        return {
            prices: prices.sort((a, b) => a.price - b.price),
            name: productData.name,
            brand: productData.brand,
            category: productData.category,
            imageUrl: resolvedImage
        };
    } catch (error) {
        console.error('Error fetching prices from Firebase:', error);
        return { prices: [] };
    }
};

/**
 * Search products from Firebase by name or barcode
 */
export const searchProductsFromFirebase = async (searchQuery: string): Promise<any[]> => {
    try {
        if (!db) return [];
        
        const productsRef = collection(db, 'products');
        const snap = await getDocs(productsRef);
        
        const lowerQuery = searchQuery.toLowerCase();
        const matchedProducts: any[] = [];
        
        snap.forEach(doc => {
            const data = doc.data();
            const id = doc.id;
            const name = (data.name || '').toLowerCase();
            const barcode = data.barcode || id;
            
            if (name.includes(lowerQuery) || barcode.includes(lowerQuery)) {
                matchedProducts.push({
                    id,
                    barcode,
                    ...data
                });
            }
        });
        
        // Limit results to 20 to avoid too many price queries
        const limitedMatches = matchedProducts.slice(0, 20);
        
        const results = await Promise.all(limitedMatches.map(async (prod) => {
            const pricesQuery = query(collection(db, 'prices'), where('productId', '==', prod.id));
            const pricesSnap = await getDocs(pricesQuery);
            
            let marketPrices: any[] = [];
            if (!pricesSnap.empty) {
                pricesSnap.forEach(pDoc => {
                    const pData = pDoc.data();
                    let marketName = pData.marketId || pData.market || 'Unknown';
                    if (marketName === 'metropol') marketName = 'Metropol';
                    else if (marketName === 'sokmar') marketName = 'Şokmar';
                    else if (marketName === 'dima') marketName = 'Dima';
                    else if (marketName === 'macro') marketName = 'Macro';
                    else if (marketName === 'erulku') marketName = 'Erülkü';
                    else if (marketName === 'unimar') marketName = 'Ünimar';
                    
                    marketPrices.push({
                        market: marketName,
                        price: pData.price,
                        lastUpdated: pData.updatedAt?.toDate?.()?.toISOString() || undefined
                    });
                });
            } else if (prod.prices) {
                marketPrices = Object.entries(prod.prices).map(([market, mData]: [string, any]) => ({
                    market,
                    price: mData.price,
                    lastUpdated: mData.updatedAt?.toDate?.()?.toISOString() || undefined
                }));
            }
            
            marketPrices.sort((a, b) => a.price - b.price);
            
            return {
                barcode: prod.barcode,
                name: prod.name || 'Unknown Product',
                brand: prod.brand || 'Unknown Brand',
                category: prod.category || 'all',
                imageUrl: prod.image || prod.imageUrl || prod.photo,
                marketPrices: marketPrices,
                cheapestPrice: marketPrices.length > 0 ? marketPrices[0].price : 0,
                cheapestMarket: marketPrices.length > 0 ? marketPrices[0].market : '',
            };
        }));
        
        return results;
    } catch (error) {
        console.error('Search products error:', error);
        return [];
    }
};

/**
 * Add or update product with prices in Firebase
 */
export const addProductToFirebase = async (
    barcode: string,
    productInfo: {
        name?: string;
        brand?: string;
        imageUrl?: string;
    },
    marketPrices: { [market: string]: number }
): Promise<boolean> => {
    try {
        if (!db) {
            console.error('Firebase not initialized');
            return false;
        }

        // Sanitize barcode - remove invalid characters for Firebase paths
        const sanitizedBarcode = barcode.replace(/[\/\#\$\[\]]/g, '').trim();

        if (!sanitizedBarcode) {
            console.error('Invalid barcode after sanitization');
            return false;
        }

        // Format prices with timestamps
        const prices: ProductData['prices'] = {};
        Object.entries(marketPrices).forEach(([market, price]) => {
            prices[market] = {
                price,
                updatedAt: serverTimestamp(),
            };
        });

        // Create/update product document
        const productRef = doc(db, 'products', sanitizedBarcode);
        await setDoc(productRef, {
            name: productInfo.name || 'Unknown Product',
            brand: productInfo.brand || 'Unknown',
            imageUrl: productInfo.imageUrl || null,
            prices,
        }, { merge: true });

        console.log(`Product ${barcode} updated successfully`);
        return true;
    } catch (error) {
        console.error('Error adding product to Firebase:', error);
        return false;
    }
};

/**
 * Get all markets
 */
export const getMarkets = (): string[] => {
    return Object.values(MARKETS);
};
