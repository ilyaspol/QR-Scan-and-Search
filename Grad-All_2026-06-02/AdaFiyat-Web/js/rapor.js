// ============================================
// AdaFiyat — Price Correction Report Page Logic
// ============================================

// Dil yardımcısı (i18n.js): seçili dile göre metin; i18n yoksa yedeğe düşer.
const T = (k, fb) => (window.t ? window.t(k) : fb);

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const barcodeParam = urlParams.get('barcode') || '';

  const barcodeInput = document.getElementById('barcode');
  const priceInput = document.getElementById('correctPrice');
  const storeInput = document.getElementById('storeName');
  const submitBtn = document.getElementById('submitBtn');
  const formError = document.getElementById('formError');
  const reportForm = document.getElementById('reportForm');

  // Set pre-filled barcode if available
  if (barcodeParam && barcodeInput) {
    barcodeInput.value = barcodeParam;
  }

  // Ensure user is logged in
  auth.onAuthStateChanged((user) => {
    if (!user) {
      showToast(T('login_to_feedback', 'Please login to submit feedback.'), 3000);
      setTimeout(() => {
        window.location.href = `login.html?redirect=rapor.html${window.location.search}`;
      }, 1500);
    }
  });

  if (reportForm) {
    reportForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const user = auth.currentUser;
      if (!user) {
        showToast(T('report_must_login', 'You must be logged in.'), 3000);
        return;
      }

      const barcodeVal = barcodeInput.value.trim();
      const priceVal = parseFloat(priceInput.value);
      const storeVal = storeInput.value.trim();

      // Reset errors
      formError.style.display = 'none';
      formError.textContent = '';
      document.querySelectorAll('.fb-error').forEach(el => {
        el.style.display = 'none';
        el.textContent = '';
      });

      let isValid = true;

      if (!barcodeVal) {
        showInputError('barcodeError', T('report_err_barcode_required', 'Barcode is required.'));
        isValid = false;
      } else if (!/^\d+$/.test(barcodeVal)) {
        showInputError('barcodeError', T('report_err_barcode_digits', 'Barcode must consist of digits only.'));
        isValid = false;
      }

      if (isNaN(priceVal) || priceVal <= 0) {
        showInputError('priceError', T('report_err_price', 'Please enter a valid price.'));
        isValid = false;
      }

      if (!storeVal) {
        showInputError('storeError', T('report_err_store_required', 'Store name is required.'));
        isValid = false;
      } else if (storeVal.length < 2) {
        showInputError('storeError', T('report_err_store_short', 'Store name must be at least 2 characters.'));
        isValid = false;
      }

      if (!isValid) return;

      // Loading state
      submitBtn.disabled = true;
      submitBtn.innerHTML = `${T('report_sending', 'Sending...')} <span style="margin-left: 8px;">⏳</span>`;
      submitBtn.style.opacity = '0.7';

      try {
        await db.collection('reports').add({
          userId: user.uid,
          userEmail: user.email || 'unknown',
          barcode: barcodeVal,
          correctPrice: priceVal,
          storeName: storeVal,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          status: 'pending'
        });

        showToast(T('report_success', 'Your feedback has been successfully submitted. Thank you!'), 3000);

        setTimeout(() => {
          window.history.back();
        }, 1500);
      } catch (err) {
        console.error('Error submitting feedback report:', err);
        formError.textContent = T('report_err_submit', 'An error occurred while sending feedback. Please try again.');
        formError.style.display = 'block';

        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span data-i18n="report_submit">${T('report_submit', 'Submit Report')}</span> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-left: 8px;"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`;
        submitBtn.style.opacity = '1';
      }
    });
  }
});

function showInputError(errorId, message) {
  const errorEl = document.getElementById(errorId);
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.style.display = 'block';
  }
}
