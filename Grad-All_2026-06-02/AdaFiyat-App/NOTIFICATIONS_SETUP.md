# AdaFiyat — Bildirimler (Notifications)

İki katmanlı bildirim sistemi:

## 1) Uygulama içi + Yerel bildirim (sunucu GEREKMEZ, hazır çalışır)
- `src/services/notificationService.ts` uygulama açıldığında/yenilendiğinde, **bir önceki açılışa göre** yeni indirim / yeni ürün olup olmadığını tespit eder.
- Yeni varsa: cihaza **gerçek bir yerel sistem bildirimi** (örn. "2 indirim · 1 yeni ürün") gönderir ve uygulama içindeki **🔔 çan listesine** ekler (hesap menüsü → Bildirimler).
- Hesap avatarında okunmamış sayısı rozeti çıkar.
- Bu katman Expo Go / dev build'de çalışır. Tek koşul: bildirim izni verilmesi (uygulama ilk açılışta sorar).

## 2) Uzaktan Push (uygulama kapalıyken bile) — Cloud Function (DEPLOY gerekir)
Gerçek "bir markette fiyat düşünce / yeni ürün eklenince herkese push" için:

### a) İstemci hazır
- `registerForPushNotifications()` izin alır, **Expo push token** üretir ve `users/{uid}.expoPushToken` alanına yazar (giriş yapan kullanıcılarda otomatik).

### b) Cloud Function deploy et
`cloud-functions/` klasöründeki `index.js` + `package.json` Firebase Functions kodudur. Firestore tetikleyicileri:
- `prices/{id}` yazılınca fiyat **düştüyse** → "🔥 İndirim!" push.
- `products/{id}` oluşunca → "✨ Yeni ürün" push.

Deploy adımları (Firebase CLI kurulu olmalı, Blaze planı gerekir):
```bash
npm install -g firebase-tools
firebase login
# Firebase proje kökünde (firestore.rules'ın olduğu yer):
firebase init functions      # mevcut projeyi seç, JavaScript
# Sonra cloud-functions/index.js ve package.json içeriğini functions/ klasörüne kopyala
cd functions && npm install
firebase deploy --only functions
```

### c) Önemli — Expo Go sınırı
- **Uzaktan push, Expo Go'da (Android, SDK 53+) ÇALIŞMAZ.** Gerçek push test/yayını için **development build** veya production build gerekir:
  ```bash
  npx expo run:android      # veya EAS build
  ```
- Yerel bildirimler (1. katman) Expo Go'da da çalışır.

## Özet
- Hiçbir şey deploy etmezsen: uygulama açıkken yeni indirim/ürün için yerel bildirim + çan listesi çalışır.
- Cloud Function deploy + dev build yaparsan: uygulama kapalıyken bile push gelir.
