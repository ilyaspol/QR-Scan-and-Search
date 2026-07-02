// ============================================
// AdaFiyat — Push Bildirim Cloud Functions
// Firestore tetikleyicileri: fiyat düşünce (indirim) ve yeni ürün eklenince
// kayıtlı Expo push token'larına bildirim gönderir.
// Deploy: firebase deploy --only functions
// ============================================
const { onDocumentCreated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();

// Tüm kullanıcıların Expo push token'larını topla
async function getTokens() {
    const snap = await db.collection('users').get();
    const tokens = [];
    snap.forEach((d) => {
        const t = d.data().expoPushToken;
        if (t && typeof t === 'string' && t.startsWith('ExponentPushToken')) tokens.push(t);
    });
    return tokens;
}

// Expo Push API'ye gönder (100'lük gruplar)
async function sendPush(title, body, data) {
    const tokens = await getTokens();
    if (!tokens.length) return;
    const messages = tokens.map((to) => ({ to, sound: 'default', title, body, data: data || {} }));
    for (let i = 0; i < messages.length; i += 100) {
        const chunk = messages.slice(i, i + 100);
        try {
            await fetch('https://exp.host/--/api/v2/push/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(chunk),
            });
        } catch (e) {
            console.error('Expo push error:', e);
        }
    }
}

// Yeni ürün eklenince
exports.onProductCreated = onDocumentCreated('products/{id}', async (event) => {
    const p = event.data && event.data.data();
    if (!p || p.active === false) return;
    await sendPush('✨ Yeni ürün', `${p.name || 'Yeni ürün'} eklendi`, { barcode: event.params.id });
});

// Fiyat değişince — yalnızca DÜŞÜŞ (indirim) ise bildir
exports.onPriceChanged = onDocumentWritten('prices/{id}', async (event) => {
    const before = event.data && event.data.before && event.data.before.data();
    const after = event.data && event.data.after && event.data.after.data();
    if (!after) return;
    const oldP = before && before.price;
    const newP = after.price;
    if (typeof oldP === 'number' && typeof newP === 'number' && newP < oldP) {
        const pct = Math.round(((oldP - newP) / oldP) * 100);
        await sendPush('🔥 İndirim!', `Bir üründe %${pct} indirim`, { productId: after.productId, marketId: after.marketId });
    }
});
