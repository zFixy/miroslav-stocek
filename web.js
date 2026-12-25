/* Chování webu: hlavička, menu, kroky, videa, rezervace, formulář, cookies. */
(function () {
  'use strict';
  var body = document.body, N = body.dataset;
  var klid = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, k) { return (k || document).querySelector(s); }
  function $$(s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); }

  /* Hlavička: nad fotkou průhledná, na mobilu se při scrollu dolů schová */
  var hlavicka = $('.hlavicka'), plakat = $('.plakat'), menu = $('#mobilni-menu'), hamb = $('.hamburger'), lista = $('.spodni-lista');
  var minule = 0;
  function hlidejScroll() {
    var y = scrollY, otevreno = menu && !menu.hidden;
    hlavicka.classList.toggle('nad-fotkou', !!plakat && !otevreno && y < plakat.offsetHeight - 90);
    hlavicka.classList.toggle('schovana', !otevreno && innerWidth < 1100 && y > 300 && y > minule);
    if (Math.abs(y - minule) > 4) minule = y;
    if (lista) {
      var r = $('#schuzka'), p = $('.paticka'), h = innerHeight;
      var uRezervace = r && r.getBoundingClientRect().top < h * 0.7 && r.getBoundingClientRect().bottom > h * 0.3;
      lista.classList.toggle('videt', y > h * 0.7 && !uRezervace && p.getBoundingClientRect().top > h * 0.8);
    }
    kroky();
  }

  if (hamb) {
    var otevri = function (ano) {
      menu.hidden = !ano; hamb.setAttribute('aria-expanded', ano); hamb.setAttribute('aria-label', ano ? 'Zavřít menu' : 'Otevřít menu');
      body.classList.toggle('menu-otevrene', ano); hlidejScroll();
    };
    hamb.addEventListener('click', function () { otevri(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) otevri(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { otevri(false); hamb.focus(); } });
    matchMedia('(min-width:1100px)').addEventListener('change', function (e) { if (e.matches) otevri(false); });
  }

  /* Kroky spolupráce: linka se plní podle toho, kde zrovna jste */
  var seznam = $('.kroky');
  function kroky() {
    if (!seznam) return;
    var b = seznam.getBoundingClientRect(), stred = innerHeight * 0.55, body_ = $$('li', seznam), aktivni = 0;
    seznam.style.setProperty('--plneni', Math.max(0, Math.min(1, (stred - b.top) / b.height)));
    body_.forEach(function (li, i) {
      var je = li.getBoundingClientRect().top < stred; li.classList.toggle('hotovo', je); if (je) aktivni = i;
    });
    var p = $('.pocitadlo b'); if (p) p.textContent = '0' + (aktivni + 1);
  }

  addEventListener('scroll', hlidejScroll, { passive: true });
  addEventListener('resize', hlidejScroll);
  hlidejScroll();

  /* Odhalení při scrollu */
  if (!klid && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (z) {
      z.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('je-videt'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.odhal').forEach(function (e) { if (e.getBoundingClientRect().top > innerHeight) { e.classList.add('ceka'); io.observe(e); } });
  }

  /* Videa se stáhnou až po kliknutí */
  $$('.video__hrat').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = $('video', b.parentNode); if (!v) return;
      $$('video').forEach(function (x) { if (x !== v) x.pause(); });
      v.hidden = false; b.hidden = true; v.play().catch(function () { /* přehrání pustí ovládání videa */ }); v.focus();
    });
  });

  /* Rezervace: Calendly se načte až po kliknutí */
  var kal = $('#kalendar'), kalTl = $('#kalendar-otevrit');
  if (kalTl) kalTl.addEventListener('click', function () {
    kal.innerHTML = '<p class="kalendar__stav" role="status">Načítám volné termíny…</p>';
    var f = document.createElement('iframe'), url = new URL(N.calendly);
    url.searchParams.set('embed_type', 'Inline'); url.searchParams.set('embed_domain', location.hostname); url.searchParams.set('hide_gdpr_banner', '1');
    f.src = url; f.title = 'Rezervace schůzky v kalendáři Calendly';
    var cas = setTimeout(function () { $('.kalendar__stav', kal).textContent = 'Kalendář teď neodpovídá. Domluvíme se i po telefonu.'; }, 9000);
    f.addEventListener('load', function () { clearTimeout(cas); $('.kalendar__stav', kal).remove(); f.classList.add('hotovo'); });
    kal.appendChild(f); udalost('rezervace_otevrena');
  });
  addEventListener('message', function (e) {
    if (e.origin !== 'https://calendly.com' || !e.data) return;
    if (e.data.event === 'calendly.page_height') { var h = parseInt(e.data.payload.height, 10), f = $('#kalendar iframe'); if (f && h > 300) f.style.height = h + 'px'; }
    if (e.data.event === 'calendly.event_scheduled') udalost('schuzka_rezervovana');
  });

  /* Formulář u kalkulačky nemocenské */
  var form = $('#kontakt-formular');
  if (form) {
    var stav = $('.formular__stav', form), zacatek = Date.now();
    var zkusebni = N.navrh === '1' || /^(localhost|127\.0\.0\.1|)$/.test(location.hostname);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var chyba = null;
      $$('[required]', form).forEach(function (p) { var ok = p.checkValidity(); p.setAttribute('aria-invalid', !ok); if (!ok && !chyba) chyba = p; });
      if (chyba) { chyba.focus(); stav.className = 'formular__stav chyba'; stav.textContent = 'Zkontrolujte prosím označená pole.'; return; }
      if (zkusebni) { stav.className = 'formular__stav'; stav.textContent = 'Zkušební režim: formulář je v pořádku, ale nic se neodeslalo.'; return; }
      var tl = $('button[type=submit]', form); tl.disabled = true; stav.className = 'formular__stav'; stav.textContent = 'Odesílám…';
      fetch('/api/lead', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jmeno: form.jmeno.value, telefon: form.telefon.value, email: form.email.value, web: form.web.value,
          souhlas: form.souhlas.checked, doba: Date.now() - zacatek, vysledek: ($('[data-kalk]') || {}).shrnuti
        })
      }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.innerHTML = '<h3 tabindex="-1">Díky, mám to.</h3><p>Ozvu se vám co nejdřív. Kdybyste nechtěli čekat, vyberte si rovnou termín níže.</p>'; $('h3', form).focus(); udalost('kontakt_odeslan');
      }).catch(function () {
        tl.disabled = false; stav.className = 'formular__stav chyba'; stav.textContent = 'Zprávu se nepodařilo doručit. Zkuste to za chvíli, nebo mi zavolejte.';
      });
    });
  }

  /* Měření jen se souhlasem. Bez vyplněných ID se lišta vůbec neukáže a web nic neukládá. */
  var KLIC = 'souhlas-mereni', okno = $('#cookies');
  function udalost(n) { if (window.gtag) window.gtag('event', n); if (window.clarity) window.clarity('event', n); }
  function skript(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  function zapniMereni() {
    if (window.__mereni) return; window.__mereni = true;
    if (N.ga) {
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date()); window.gtag('config', N.ga); skript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(N.ga));
    }
    if (N.clarity) {
      $$('[data-kalk], form, input, .kalendar').forEach(function (e) { e.setAttribute('data-clarity-mask', 'True'); });
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      skript('https://www.clarity.ms/tag/' + encodeURIComponent(N.clarity)); window.clarity('consent');
    }
  }
  function smazCookies() {
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim(); if (!/^(_ga|_clck|_clsk)/.test(n)) return;
      ['', '; domain=.' + location.hostname.split('.').slice(-2).join('.')].forEach(function (d) { document.cookie = n + '=; Max-Age=0; path=/' + d; });
    });
  }
  if (okno && (N.ga || N.clarity)) {
    var volba = null;
    try { volba = JSON.parse(localStorage.getItem(KLIC)); } catch (e) { /* úložiště zakázané */ }
    if (volba && Date.now() - volba.kdy > (volba.ano ? 365 : 183) * 864e5) volba = null;
    if (volba && volba.ano) zapniMereni();
    okno.hidden = !!volba;
    okno.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var ano = b.value === 'ano';
      try { localStorage.setItem(KLIC, JSON.stringify({ ano: ano, kdy: Date.now() })); } catch (err) { /* nevadí */ }
      okno.hidden = true;
      if (ano) zapniMereni(); else { smazCookies(); if (window.__mereni) location.reload(); }
    });
    $$('.cookies-nastaveni').forEach(function (b) { b.addEventListener('click', function () { okno.hidden = false; $('button', okno).focus(); }); });
  }
})();
