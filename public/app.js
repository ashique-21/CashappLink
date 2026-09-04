/* ============================================================
   Pay Cash App — Frontend Application Logic (Direct Pay Redirect)
   ============================================================ */

(function () {
  'use strict';

  // ---- DOM References ----
  const loadingOverlay = document.getElementById('loading-overlay');
  const errorBanner = document.getElementById('error-banner');
  const amountDisplay = document.getElementById('amount-display');
  const payBtn = document.getElementById('pay-btn');
  const numpad = document.getElementById('numpad');

  // ---- State Variables ----
  let amountString = '';

  // ---- Utility Functions ----

  function formatUSD(amount) {
    return '$' + parseFloat(amount).toFixed(2);
  }

  function showLoading(show) {
    if (loadingOverlay) loadingOverlay.classList.toggle('active', show);
  }

  function updateDisplay() {
    if (amountString === '' || amountString === '0') {
      amountDisplay.textContent = '$0';
      payBtn.disabled = true;
    } else {
      const val = parseFloat(amountString);
      if (isNaN(val) || val <= 0) {
        amountDisplay.textContent = '$0';
        payBtn.disabled = true;
      } else {
        if (amountString.includes('.')) {
          amountDisplay.textContent = '$' + amountString;
        } else {
          amountDisplay.textContent = '$' + val.toLocaleString('en-US');
        }
        payBtn.disabled = false;
      }
    }

    amountDisplay.classList.add('bump');
    setTimeout(() => amountDisplay.classList.remove('bump'), 100);
  }

  function getSelectedAmount() {
    const val = parseFloat(amountString);
    return isNaN(val) || val <= 0 ? 0 : val;
  }

  // ---- Numpad Logic ----

  if (numpad) {
    numpad.addEventListener('click', (e) => {
      const btn = e.target.closest('.numpad-btn');
      if (!btn) return;

      const value = btn.dataset.value;

      if (value === 'backspace') {
        amountString = amountString.slice(0, -1);
      } else if (value === '.') {
        if (amountString.includes('.')) return;
        if (amountString === '') {
          amountString = '0.';
        } else {
          amountString += '.';
        }
      } else {
        if (amountString.includes('.')) {
          const decimalPart = amountString.split('.')[1];
          if (decimalPart && decimalPart.length >= 2) return;
        }
        if (amountString === '0' && value !== '.') {
          amountString = value;
        } else {
          if (amountString.replace('.', '').length >= 7) return;
          amountString += value;
        }
      }

      updateDisplay();
    });
  }

  // ---- Keyboard Support ----
  document.addEventListener('keydown', (e) => {
    if (e.key >= '0' && e.key <= '9') {
      simulateNumpadPress(e.key);
    } else if (e.key === '.' || e.key === ',') {
      simulateNumpadPress('.');
    } else if (e.key === 'Backspace') {
      simulateNumpadPress('backspace');
    } else if (e.key === 'Enter') {
      if (payBtn && !payBtn.disabled) payBtn.click();
    }
  });

  function simulateNumpadPress(value) {
    if (value === 'backspace') {
      amountString = amountString.slice(0, -1);
    } else if (value === '.') {
      if (amountString.includes('.')) return;
      if (amountString === '') {
        amountString = '0.';
      } else {
        amountString += '.';
      }
    } else {
      if (amountString.includes('.')) {
        const decimalPart = amountString.split('.')[1];
        if (decimalPart && decimalPart.length >= 2) return;
      }
      if (amountString === '0' && value !== '.') {
        amountString = value;
      } else {
        if (amountString.replace('.', '').length >= 7) return;
        amountString += value;
      }
    }

    updateDisplay();

    const matchingBtn = document.querySelector(`.numpad-btn[data-value="${value}"]`);
    if (matchingBtn) {
      matchingBtn.style.backgroundColor = 'rgba(255, 255, 255, 0.15)';
      setTimeout(() => {
        matchingBtn.style.backgroundColor = '';
      }, 120);
    }
  }

  // ---- Pay Button Click (Direct Redirect to Cash App) ----

  if (payBtn) {
    payBtn.addEventListener('click', async () => {
      const selectedAmount = getSelectedAmount();
      if (selectedAmount <= 0) return;

      if (errorBanner) errorBanner.classList.add('hidden');
      showLoading(true);

      try {
        const response = await fetch('/api/create-charge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: selectedAmount,
            description: `Pay Cash App ${formatUSD(selectedAmount)} payment`,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to create charge');
        }

        // Direct redirect to Cash App Lightning deep link
        window.location.href = data.lightningUri;

      } catch (err) {
        showLoading(false);
        if (errorBanner) {
          errorBanner.textContent = err.message || 'Payment failed. Please try again.';
          errorBanner.classList.remove('hidden');
          setTimeout(() => {
            errorBanner.classList.add('hidden');
          }, 5000);
        }
      }
    });
  }

})();
