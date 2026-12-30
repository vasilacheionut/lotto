(function () {
  var deferredPrompt = null;
  var installButtons = [];
  var iosModal = null;
  var offlineBanner = null;

  function isStandaloneMode() {
    try {
      return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
      );
    } catch {
      return false;
    }
  }

  function isIOSDevice() {
    var ua = (window.navigator.userAgent || '').toLowerCase();
    return /iphone|ipad|ipod/.test(ua);
  }

  function setButtonsVisible(visible, mode) {
    for (var i = 0; i < installButtons.length; i++) {
      var btn = installButtons[i];
      if (!btn) continue;
      if (visible) {
        btn.classList.remove('hidden');
        btn.classList.add('inline-flex');
        btn.dataset.installMode = mode || 'prompt';
      } else {
        btn.classList.add('hidden');
        btn.classList.remove('inline-flex');
      }
    }
  }

  function openIOSGuide() {
    if (!iosModal) return;
    iosModal.classList.remove('hidden');
    iosModal.classList.add('flex');
    iosModal.setAttribute('aria-hidden', 'false');
  }

  function closeIOSGuide() {
    if (!iosModal) return;
    iosModal.classList.add('hidden');
    iosModal.classList.remove('flex');
    iosModal.setAttribute('aria-hidden', 'true');
  }

  function updateOnlineStatus() {
    if (!offlineBanner) return;
    var online = navigator.onLine !== false;
    offlineBanner.classList.toggle('hidden', online);
    offlineBanner.classList.toggle('flex', !online);
  }

  function init() {
    installButtons = Array.prototype.slice.call(document.querySelectorAll('[data-pwa-install]'));
    iosModal = document.getElementById('pwa-ios-modal');
    offlineBanner = document.getElementById('pwa-offline-banner');

    // Register service worker
    if ('serviceWorker' in navigator && (window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
      });
    }

    // Wire iOS modal close controls
    if (iosModal) {
      iosModal.addEventListener('click', function (e) {
        if (e.target === iosModal) closeIOSGuide();
      });
      iosModal.querySelectorAll('[data-pwa-ios-close]').forEach(function (el) {
        el.addEventListener('click', closeIOSGuide);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !iosModal.classList.contains('hidden')) {
          closeIOSGuide();
        }
      });
    }

    // Wire install buttons
    installButtons.forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (deferredPrompt) {
          try {
            deferredPrompt.prompt();
            var choice = await deferredPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
              deferredPrompt = null;
              setButtonsVisible(false);
            }
          } catch {
            // Ignore prompt interruption
          }
          return;
        }
        if (btn.dataset.installMode === 'ios') {
          openIOSGuide();
        }
      });
    });

    // If already installed as standalone PWA, hide install buttons
    if (isStandaloneMode()) {
      setButtonsVisible(false);
    } else if (isIOSDevice()) {
      setButtonsVisible(true, 'ios');
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (!isStandaloneMode()) {
        setButtonsVisible(true, 'prompt');
      }
    });

    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      setButtonsVisible(false);
      closeIOSGuide();
    });

    // Online / offline indicator
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
