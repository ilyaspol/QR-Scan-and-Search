import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Product } from './productService';
import { auth, db } from '../config/firebase';

// Sepet KULLANICIYA özeldir ve giriş gerektirir. KAYNAK: Firestore 'carts/<uid>'
// (web ile senkron). AsyncStorage yalnızca çevrimdışı önbellek olarak tutulur.
// Giriş yoksa sepet boştur (okuma boş döner, yazma yapılmaz).
const CART_KEY_BASE = 'adafiyat_cart';
const currentUid = (): string | null => auth?.currentUser?.uid || null;
const localKey = (uid: string): string => `${CART_KEY_BASE}_${uid}`;

export interface CartItem {
    id: string;                         // barcode
    name: string;
    image?: string;
    quantity?: string;                  // birim etiketi (ör. 1L)
    prices: { [market: string]: number };
    qty: number;
}

export const getCart = async (): Promise<CartItem[]> => {
    const uid = currentUid();
    if (!uid) return [];                          // giriş yoksa boş
    // Önce buluttan oku → web'de yapılan değişiklikler de görünür
    try {
        if (db) {
            const snap = await getDoc(doc(db, 'carts', uid));
            if (snap.exists()) {
                const items = (snap.data() as any)?.items;
                const arr: CartItem[] = Array.isArray(items) ? items : [];
                try { await AsyncStorage.setItem(localKey(uid), JSON.stringify(arr)); } catch {}
                return arr;
            }
        }
    } catch (e) { /* çevrimdışı / kural yok → önbelleğe düş */ }
    try {
        const raw = await AsyncStorage.getItem(localKey(uid));
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
};

const saveCart = async (cart: CartItem[]): Promise<void> => {
    const uid = currentUid();
    if (!uid) return;                             // giriş yoksa yazma
    const items = JSON.parse(JSON.stringify(cart || []));   // undefined alanları temizle
    try { await AsyncStorage.setItem(localKey(uid), JSON.stringify(items)); } catch {}
    try {
        if (db) await setDoc(doc(db, 'carts', uid), { items, updatedAt: serverTimestamp() });
    } catch (e) { /* çevrimdışı / kural yok → yerelde kalır, sonra senkronlanır */ }
};

// Sepet yazmalarını sıraya alır: birden fazla ekleme aynı anda gelse bile
// her biri güncel sepeti okuyup üzerine yazar (yarış/last-write-wins önlenir).
let writeLock: Promise<unknown> = Promise.resolve();
const runExclusive = <T>(task: () => Promise<T>): Promise<T> => {
    const next = writeLock.then(task, task);
    writeLock = next.then(() => undefined, () => undefined);
    return next as Promise<T>;
};

// Tek bir ürünü mevcut sepete ekler/artırır (yerinde değiştirir).
const pushOrIncrement = (cart: CartItem[], product: Product): void => {
    const existing = cart.find(i => i.id === product.barcode);
    if (existing) {
        existing.qty += 1;
        return;
    }
    const prices: { [market: string]: number } = {};
    (product.marketPrices || []).forEach(mp => {
        if (typeof mp.price === 'number') prices[mp.market] = mp.price;
    });
    cart.push({
        id: product.barcode,
        // Görsel alanı: imageUrl birincil; bazı kayıtlarda `image` olarak gelebilir.
        image: product.imageUrl || (product as any).image,
        name: product.name,
        quantity: product.quantity,
        prices,
        qty: 1,
    });
};

export const addToCart = (product: Product): Promise<void> => runExclusive(async () => {
    const cart = await getCart();
    pushOrIncrement(cart, product);
    await saveCart(cart);
});

// Birden fazla ürünü tek seferde ekler (sepeti bir kez okur/yazar) — "Tümünü sepete ekle".
export const addManyToCart = (products: Product[]): Promise<void> => runExclusive(async () => {
    const cart = await getCart();
    products.forEach(p => { if (p && p.barcode) pushOrIncrement(cart, p); });
    await saveCart(cart);
});

export const removeFromCart = (id: string): Promise<void> => runExclusive(async () => {
    const cart = await getCart();
    await saveCart(cart.filter(i => i.id !== id));
});

export const setQty = (id: string, qty: number): Promise<void> => runExclusive(async () => {
    let cart = await getCart();
    if (qty <= 0) {
        cart = cart.filter(i => i.id !== id);
    } else {
        const item = cart.find(i => i.id === id);
        if (item) item.qty = qty;
    }
    await saveCart(cart);
});

export const clearCart = async (): Promise<void> => { await saveCart([]); };

export const getCartCount = async (): Promise<number> => {
    const cart = await getCart();
    return cart.reduce((s, i) => s + (i.qty || 1), 0);
};

export const isInCart = async (id: string): Promise<boolean> => {
    const cart = await getCart();
    return cart.some(i => i.id === id);
};
