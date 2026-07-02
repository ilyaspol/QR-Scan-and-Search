// ============================================
// AdaFiyat — Admin Auth Helper
// ============================================

const AdminAuth = {
  // Giriş yap
  async login(email, password) {
    const cred = await auth.signInWithEmailAndPassword(email, password);
    const uid = cred.user.uid;

    // Admin rolünü kontrol et
    const userDoc = await db.collection('users').doc(uid).get();
    if (!userDoc.exists || userDoc.data().role !== 'admin') {
      await auth.signOut();
      throw new Error('This account does not have admin privileges.');
    }

    return cred.user;
  },

  // Çıkış yap
  async logout() {
    await auth.signOut();
    window.location.href = 'index.html';
  },

  // Mevcut admin kontrolü — sayfa yüklendiğinde çağrılır
  requireAdmin(callback, onUnauth) {
    auth.onAuthStateChanged(async (user) => {
      if (!user) {
        // Giriş yapılmamış — login sayfasına yönlendir
        if (!window.location.pathname.endsWith('index.html') && !window.location.pathname.endsWith('admin/')) {
          window.location.href = 'index.html';
        } else if (onUnauth) {
          onUnauth();
        }
        return;
      }

      try {
        const userDoc = await db.collection('users').doc(user.uid).get();
        if (!userDoc.exists || userDoc.data().role !== 'admin') {
          await auth.signOut();
          window.location.href = 'index.html';
          return;
        }

        // Admin onaylandı
        if (callback) callback(user, userDoc.data());
      } catch (err) {
        console.error('Admin check error:', err);
        window.location.href = 'index.html';
      }
    });
  }
};
