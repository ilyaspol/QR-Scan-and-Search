// ============================================
// AdaFiyat — Firebase Configuration
// ============================================
// ADIM 1: Firebase Console'da proje oluşturun → https://console.firebase.google.com
// ADIM 2: Proje ayarları → Genel → Web uygulaması ekle
// ADIM 3: Aşağıdaki değerleri kendi Firebase projenizin bilgileriyle doldurun
// ============================================

const firebaseConfig = {
  apiKey: "AIzaSyCj9ZNH94rWcPMWpRXBZdSrTWifOjpCqro",
  authDomain: "qr-price-scanner.firebaseapp.com",
  projectId: "qr-price-scanner",
  storageBucket: "qr-price-scanner.firebasestorage.app",
  messagingSenderId: "672013360684",
  appId: "1:672013360684:web:1833800987904ce54f3b89"
};

// Firebase'i başlat
firebase.initializeApp(firebaseConfig);

// Servisleri dışa aktar
const db = firebase.firestore();
const auth = firebase.auth();

// Oturum tarayıcıda kalıcı olsun (sayfa yenileme/gezinme sonrası giriş düşmesin).
// LOCAL zaten varsayılandır; açıkça belirtmek bazı uç durumları (ör. eski state) önler.
auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch((e) => console.warn('Auth persistence:', e));

// Firestore ayarları — cache kullan, offline destek
db.settings({
  cacheSizeBytes: firebase.firestore.CACHE_SIZE_UNLIMITED
});

db.enablePersistence({ synchronizeTabs: true }).catch(err => {
  if (err.code === 'failed-precondition') {
    console.warn('Firestore persistence: Birden fazla sekme açık, sadece birinde aktif.');
  } else if (err.code === 'unimplemented') {
    console.warn('Firestore persistence: Bu tarayıcı desteklemiyor.');
  }
});

console.log('🔥 Firebase başarıyla başlatıldı');
