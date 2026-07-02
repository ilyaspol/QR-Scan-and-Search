document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const firstNameInput = document.getElementById('firstName');
  const lastNameInput = document.getElementById('lastName');
  const confirmInput = document.getElementById('confirmPassword');
  const nameFields = document.getElementById('nameFields');
  const confirmField = document.getElementById('confirmField');
  const submitBtn = document.getElementById('submitBtn');
  const errorMsg = document.getElementById('loginError');
  const switchBtn = document.getElementById('switchBtn');
  const switchText = document.getElementById('switchText');
  const pageTitle = document.getElementById('pageTitle');
  const pageDesc = document.getElementById('pageDesc');

  const T = (k, fb) => (window.t ? window.t(k) : fb);
  // ?mode=signup ile gelinirse (ör. giriş yapmadan sepete eklemeye çalışınca) kayıt modunda aç
  const params = new URLSearchParams(window.location.search);
  let isLoginMode = params.get('mode') !== 'signup';

  // Giriş yapılmışsa ana sayfaya yönlendir
  auth.onAuthStateChanged(user => {
    if (user) window.location.replace('index.html');
  });

  function showError(msg) {
    errorMsg.textContent = msg;
    errorMsg.style.display = 'block';
  }

  // Mod + dile göre tüm metinleri ve görünür alanları ayarla
  function applyMode() {
    nameFields.style.display = isLoginMode ? 'none' : 'block';
    confirmField.style.display = isLoginMode ? 'none' : 'block';
    pageTitle.textContent = isLoginMode ? T('login_title', 'Welcome') : T('signup_title', 'Create Account');
    pageDesc.textContent = isLoginMode ? T('login_desc', 'Log in to compare prices and save your favorites.') : T('signup_desc', 'Sign up in seconds and start enjoying AdaFiyat advantages.');
    submitBtn.textContent = isLoginMode ? T('login_action', 'Login') : T('signup_action', 'Sign Up');
    switchText.textContent = isLoginMode ? T('no_account', "Don't have an account?") : T('have_account', 'Already have an account?');
    switchBtn.textContent = isLoginMode ? T('signup_action', 'Sign Up') : T('login_action', 'Login');
  }

  switchBtn.addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    errorMsg.style.display = 'none';
    applyMode();
  });

  // Dil değişince metinleri güncelle (etiket/placeholder'ları i18n.js çevirir)
  document.addEventListener('i18n:change', applyMode);

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) return;

    let firstName = '', lastName = '';
    if (!isLoginMode) {
      firstName = (firstNameInput.value || '').trim();
      lastName = (lastNameInput.value || '').trim();
      const confirm = confirmInput.value;
      if (!firstName || !lastName) { showError(T('err_name_required', 'Please enter your first and last name.')); return; }
      if (password !== confirm) { showError(T('err_pw_match', 'Passwords do not match.')); return; }
    }

    submitBtn.disabled = true;
    submitBtn.textContent = T('please_wait', 'Please wait...');
    errorMsg.style.display = 'none';

    try {
      if (isLoginMode) {
        await auth.signInWithEmailAndPassword(email, password);
      } else {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        const displayName = `${firstName} ${lastName}`.trim();
        try { if (displayName) await cred.user.updateProfile({ displayName }); } catch (e) { /* kritik değil */ }
        await DB.createUser(cred.user.uid, { email: cred.user.email, firstName, lastName });
      }
      // Başarılı giriş/kayıt → onAuthStateChanged yönlendirir
    } catch (err) {
      console.error(err);
      let msg = T('err_generic', 'An error occurred.');
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        msg = T('err_bad_cred', 'Incorrect email or password.');
      } else if (err.code === 'auth/email-already-in-use') {
        msg = T('err_email_used', 'This email address is already in use.');
      } else if (err.code === 'auth/weak-password') {
        msg = T('err_weak_pw', 'Password is too weak (at least 6 characters).');
      } else if (err.code === 'auth/invalid-email') {
        msg = T('err_bad_email', 'Invalid email address.');
      }
      showError(msg);
      submitBtn.disabled = false;
      applyMode();
    }
  });

  // İlk yükleme: seçili dile göre metinleri kur
  applyMode();
});
