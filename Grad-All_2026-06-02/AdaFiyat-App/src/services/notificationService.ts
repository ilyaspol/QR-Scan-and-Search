import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Product, isProductDeal, isProductNew, getDealInfo } from './productService';

// Uygulama ön plandayken bildirim banner'ı göster
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

/**
 * Bildirim izni ister, Expo push token alır ve (kullanıcı varsa) Firestore'a kaydeder.
 * Token, Cloud Function'ın uzaktan push göndermesi için kullanılır.
 */
export async function registerForPushNotifications(userId?: string): Promise<string | null> {
    try {
        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('default', {
                name: 'Bildirimler',
                importance: Notifications.AndroidImportance.DEFAULT,
            });
        }
        if (!Device.isDevice) return null; // Emülatör push token alamaz

        const { status: existing } = await Notifications.getPermissionsAsync();
        let status = existing;
        if (existing !== 'granted') {
            const req = await Notifications.requestPermissionsAsync();
            status = req.status;
        }
        if (status !== 'granted') return null;

        const projectId =
            (Constants?.expoConfig as any)?.extra?.eas?.projectId ||
            (Constants as any)?.easConfig?.projectId;
        const tokenData = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined as any);
        const token = tokenData.data;

        if (token && userId && db) {
            try {
                await setDoc(doc(db, 'users', userId), { expoPushToken: token, tokenUpdatedAt: serverTimestamp() }, { merge: true });
            } catch (e) { /* kurallar engellerse sessiz geç */ }
        }
        return token;
    } catch (e) {
        console.warn('Push registration failed:', e);
        return null;
    }
}

/** Anında yerel bildirim gönderir (sunucu gerekmez). */
export async function fireLocalNotification(title: string, body: string): Promise<void> {
    try {
        await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
    } catch (e) { /* yoksay */ }
}

// ===== Uygulama içi bildirim listesi (çan) =====
const SEEN_DEALS_KEY = 'adafiyat_seen_deals';
const SEEN_PRODUCTS_KEY = 'adafiyat_seen_products';
const NOTIF_LIST_KEY = 'adafiyat_notifications';

export interface AppNotification {
    id: string;
    type: 'deal' | 'new';
    title: string;
    body: string;
    barcode: string;
    at: number;
    read?: boolean;
}

const L = (lang: string, tr: string, en: string) => (lang === 'en' ? en : tr);

/**
 * Ürünleri son görülenle kıyaslar; YENİ indirim/yeni ürünler için bildirim üretir,
 * yerel bildirim gönderir ve listeye ekler. İlk açılışta sessizdir (baz alır).
 */
export async function detectAndNotify(products: Product[], lang: string): Promise<AppNotification[]> {
    const fresh: AppNotification[] = [];
    try {
        const seenDealsRaw = await AsyncStorage.getItem(SEEN_DEALS_KEY);
        const seenProdsRaw = await AsyncStorage.getItem(SEEN_PRODUCTS_KEY);
        const firstRun = seenDealsRaw === null && seenProdsRaw === null;
        const seenDeals = new Set<string>(seenDealsRaw ? JSON.parse(seenDealsRaw) : []);
        const seenProds = new Set<string>(seenProdsRaw ? JSON.parse(seenProdsRaw) : []);

        const currentDeals = products.filter(isProductDeal);
        const currentNew = products.filter(isProductNew);

        if (!firstRun) {
            currentDeals.forEach(p => {
                if (!seenDeals.has(p.barcode)) {
                    const d = getDealInfo(p.marketPrices);
                    fresh.push({
                        id: 'deal-' + p.barcode, type: 'deal', barcode: p.barcode, at: Date.now(),
                        title: L(lang, '🔥 İndirim!', '🔥 Deal!'),
                        body: `${p.name}${d.bestPct ? ` (-%${d.bestPct})` : ''} ${L(lang, 'indirimde', 'is on sale')}`,
                    });
                }
            });
            currentNew.forEach(p => {
                if (!seenProds.has(p.barcode)) {
                    fresh.push({
                        id: 'new-' + p.barcode, type: 'new', barcode: p.barcode, at: Date.now(),
                        title: L(lang, '✨ Yeni ürün', '✨ New product'),
                        body: p.name,
                    });
                }
            });
        }

        // Görülenleri güncelle
        await AsyncStorage.setItem(SEEN_DEALS_KEY, JSON.stringify(currentDeals.map(p => p.barcode)));
        await AsyncStorage.setItem(SEEN_PRODUCTS_KEY, JSON.stringify(currentNew.map(p => p.barcode)));

        if (fresh.length) {
            // Listeye ekle (en yeni üstte, max 50)
            const list = await getStoredNotifications();
            const merged = [...fresh, ...list].slice(0, 50);
            await AsyncStorage.setItem(NOTIF_LIST_KEY, JSON.stringify(merged));

            // Tek bir özet yerel bildirim gönder (gerçek sistem bildirimi)
            const dealCount = fresh.filter(n => n.type === 'deal').length;
            const newCount = fresh.filter(n => n.type === 'new').length;
            const parts: string[] = [];
            if (dealCount) parts.push(`${dealCount} ${L(lang, 'indirim', 'deal' + (dealCount > 1 ? 's' : ''))}`);
            if (newCount) parts.push(`${newCount} ${L(lang, 'yeni ürün', 'new product' + (newCount > 1 ? 's' : ''))}`);
            await fireLocalNotification('AdaFiyat', parts.join(' · '));
        }
    } catch (e) { /* yoksay */ }
    return fresh;
}

export async function getStoredNotifications(): Promise<AppNotification[]> {
    try {
        const raw = await AsyncStorage.getItem(NOTIF_LIST_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch { return []; }
}

export async function markNotificationsRead(): Promise<void> {
    try {
        const list = await getStoredNotifications();
        await AsyncStorage.setItem(NOTIF_LIST_KEY, JSON.stringify(list.map(n => ({ ...n, read: true }))));
    } catch { /* yoksay */ }
}

export async function clearNotifications(): Promise<void> {
    try { await AsyncStorage.setItem(NOTIF_LIST_KEY, JSON.stringify([])); } catch { /* yoksay */ }
}

export async function getUnreadCount(): Promise<number> {
    const list = await getStoredNotifications();
    return list.filter(n => !n.read).length;
}
