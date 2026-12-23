/*
 * Orça3D · app instalável (PWA).
 * - Registra o service worker (abre sem internet).
 * - Android/Chrome/Edge: usa o pedido de instalação do próprio navegador.
 * - iPhone/iPad: o Safari não tem botão automático, então mostramos o passo a passo
 *   (Compartilhar > Adicionar à Tela de Início).
 * - Já instalado (aberto pela tela inicial): esconde tudo de instalação.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const KEY = 'orca3d.instalar.dispensado';

  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isInApp = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|GSA\/|Snapchat|TikTok|musical_ly/i.test(ua);
  const iosBrowser = /CriOS/.test(ua) ? 'Chrome' : /FxiOS/.test(ua) ? 'Firefox' : /EdgiOS/.test(ua) ? 'Edge' : 'Safari';
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  let deferredPrompt = null;

  document.documentElement.classList.toggle('standalone', isStandalone());
  document.documentElement.classList.toggle('touch', isTouch);

  /* ---------- modo offline ---------- */
  const secure = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && secure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(err => console.warn('Service worker não registrado:', err));
    });
  }

  /* ---------- oferecer instalação ---------- */
  function canOffer() {
    if (isStandalone()) return false;
    return Boolean(deferredPrompt) || isIOS || isAndroid;
  }

  function dismissed() {
    try { return Boolean(localStorage.getItem(KEY)); } catch (_) { return false; }
  }

  function remember(value) {
    try { localStorage.setItem(KEY, value); } catch (_) { /* sem armazenamento */ }
  }

  function refresh() {
    const offer = canOffer();
    $('installBtn').hidden = !offer;
    const showBanner = offer && isTouch && !dismissed();
    $('installBanner').hidden = !showBanner;
    document.body.classList.toggle('has-banner', showBanner);
  }

  function showInstructions() {
    $('stepsIos').hidden = !isIOS;
    $('stepsAndroid').hidden = isIOS;
    $('installInApp').hidden = !(isIOS && isInApp);
    if (isIOS) {
      $('iosShareWhere').textContent = iosBrowser === 'Safari'
        ? 'na barra do Safari (no iOS 26, fica dentro do botão ⋯)'
        : iosBrowser === 'Chrome'
          ? 'no topo, ao lado do endereço do site'
          : `no menu do ${iosBrowser}`;
    }
    $('installDialog').showModal();
  }

  async function install() {
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      prompt.prompt();
      try {
        const choice = await prompt.userChoice;
        if (choice && choice.outcome === 'accepted') remember('instalado');
      } catch (_) { /* usuário fechou */ }
      refresh();
      return;
    }
    showInstructions();
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    refresh();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (window.czmTracking) window.czmTracking.acao('app_instalado', true);
    remember('instalado');
    refresh();
  });

  $('installBtn').addEventListener('click', install);
  $('bannerInstall').addEventListener('click', () => {
    remember('viu-instrucoes'); // já viu como instalar: o aviso não volta (o botão do topo continua)
    $('installBanner').hidden = true;
    document.body.classList.remove('has-banner');
    install();
  });
  $('bannerClose').addEventListener('click', () => {
    remember('agora-nao');
    refresh();
  });
  $('installClose').addEventListener('click', () => $('installDialog').close());
  $('installDialog').addEventListener('click', event => {
    if (event.target === $('installDialog')) $('installDialog').close(); // toque fora fecha
  });

  refresh();
  window.Orca3DPwa = { isIOS, isAndroid, isTouch, isInApp, isStandalone, install };
})();
