/* Výpočty a ovládání kalkulaček. Výpočty jsou čisté funkce, testuje je testy.mjs. */
(function () {
  'use strict';

  /* Rok 2027: sdělení MPSV č. 185/2026 Sb. (redukční hranice), OSVČ minimální základ 10 000 Kč.
     Každý rok v lednu zkontrolovat a přepsat jen tady. */
  var ROK = {
    hranice: [1723, 2584, 5167],
    osvcMinPlatba: 270,
    osvcSazba: 0.027,
    slevaPoplatnik: 2570,
    danHranice: 154989 // trojnásobek průměrné mzdy, nad ním 23 %
  };

  function nahoru(x) { return Math.ceil(x - 1e-9); }

  function redukuj(x, h) {
    return 0.9 * Math.min(x, h[0]) +
      0.6 * Math.max(0, Math.min(x, h[1]) - h[0]) +
      0.3 * Math.max(0, Math.min(x, h[2]) - h[1]);
  }

  function cistaOdhad(hruba) {
    var dan = 0.15 * Math.min(hruba, ROK.danHranice) + 0.23 * Math.max(0, hruba - ROK.danHranice);
    return Math.round((hruba * (1 - 0.071 - 0.045) - Math.max(0, dan - ROK.slevaPoplatnik)) / 100) * 100;
  }

  // Kolik přijde za konkrétní den nemoci (den 1 = první den)
  function davkaZaDen(den, v) {
    if (den <= 14) return v.nahradaDen;
    var sazba = den <= 30 ? 0.6 : den <= 60 ? 0.66 : 0.72;
    return nahoru(v.zaklad * sazba);
  }

  function nemoc(o) {
    var v = { nahradaDen: 0, zaklad: 0 };
    if (o.typ === 'osvc') {
      var mesicniZaklad = (o.platba || 0) / ROK.osvcSazba;
      v.zaklad = nahoru(redukuj(mesicniZaklad * 12 / 365, ROK.hranice));
    } else {
      v.zaklad = nahoru(redukuj(o.hruba * 12 / 365, ROK.hranice));
      // Náhrada mzdy: 40 hodin týdně, hodinové hranice = denní × 0,175. Rozpočítáno na 14 dní.
      var hodina = o.hruba * 12 / (365 / 7 * 40);
      var hh = ROK.hranice.map(function (h) { return nahoru(h * 0.175 * 100) / 100; });
      v.nahradaDen = redukuj(hodina, hh) * 0.6 * 80 / 14;
    }
    var mesice = [], den = 1, celkem = 0, rezerva = o.rezerva || 0, vydrzi = 0, dosla = false;
    for (var m = 1; m <= o.mesice; m++) {
      var konec = Math.round(m * 365 / 12), prijde = 0;
      for (; den <= konec; den++) prijde += davkaZaDen(den, v);
      var chybi = Math.max(0, o.cista - prijde), zRezervy = Math.min(rezerva, chybi);
      if (!dosla) {
        if (zRezervy < chybi) { vydrzi += chybi ? zRezervy / chybi : 1; dosla = true; } else vydrzi += 1;
      }
      rezerva -= zRezervy;
      celkem += prijde;
      mesice.push({ prijde: prijde, zRezervy: zRezervy, chybi: chybi - zRezervy });
    }
    var chybiCelkem = mesice.reduce(function (s, x) { return s + x.zRezervy + x.chybi; }, 0);
    return {
      prijdeMesicne: celkem / o.mesice, chybiMesicne: chybiCelkem / o.mesice, chybiCelkem: chybiCelkem,
      rezervaMesicu: vydrzi, rezervaStaci: !dosla, mesice: mesice
    };
  }

  function hypoteka(castka, sazba, roky) {
    var n = roky * 12, i = sazba / 1200;
    var splatka = i ? castka * i / (1 - Math.pow(1 + i, -n)) : castka / n;
    var dluh = castka, uroky = 0, jistinaR = [0], urokyR = [0];
    for (var m = 1; m <= n; m++) {
      var u = dluh * i; uroky += u; dluh -= splatka - u;
      if (m % 12 === 0) { jistinaR.push(castka - dluh); urokyR.push(uroky); }
    }
    return { splatka: splatka, uroky: uroky, celkem: castka + uroky, jistinaR: jistinaR, urokyR: urokyR };
  }

  // Renta = 4 % z kapitálu ročně. Výnos se snižuje o 2% inflaci, výsledek je v dnešních cenách.
  function renta(chci, mam, vklad, vynos) {
    var cil = chci * 12 / 0.04, r = Math.pow((1 + vynos / 100) / 1.02, 1 / 12) - 1;
    var mam0 = mam, vlozeno = mam, rada = [mam], vklady = [mam], m = 0;
    while (mam < cil && m < 720) {
      mam = mam * (1 + r) + vklad; vlozeno += vklad; m++;
      if (m % 12 === 0) { rada.push(mam); vklady.push(vlozeno); }
    }
    if (m % 12) { rada.push(mam); vklady.push(vlozeno); }
    return { cil: cil, mesicu: mam >= cil ? m : null, vlozeno: vlozeno, mam: mam0, rada: rada, vklady: vklady };
  }

  if (typeof module !== 'undefined') {
    module.exports = { nemoc: nemoc, hypoteka: hypoteka, renta: renta, cistaOdhad: cistaOdhad, redukuj: redukuj, ROK: ROK };
    return;
  }

  /* ---------- Ovládání ---------- */
  function cislo(x, des) { return x.toLocaleString('cs-CZ', { maximumFractionDigits: des || 0, minimumFractionDigits: 0 }); }
  function kc(x) { return cislo(Math.round(x)) + ' Kč'; }
  function kratce(x) { return x >= 1e6 ? cislo(x / 1e6, 1) + ' mil.' : x >= 1e3 ? cislo(Math.round(x / 1e3)) + ' tis.' : cislo(Math.round(x)); }
  function sklon(n, a, b, c) { return n === 1 ? a : n >= 2 && n <= 4 ? b : c; }
  function dobaTextem(m) {
    var r = Math.floor(m / 12), z = m % 12, t = [];
    if (r) t.push(r + ' ' + sklon(r, 'rok', 'roky', 'let'));
    if (z) t.push(z + ' ' + sklon(z, 'měsíc', 'měsíce', 'měsíců'));
    return t.join(' a ') || 'hned';
  }

  function graf(el, serie, popisX) {
    var W = 560, H = 230, L = 78, P = 8, N = 12, D = 28;
    var max = Math.max.apply(null, serie.reduce(function (s, x) { return s.concat(x.data); }, [1]));
    var n = serie[0].data.length - 1 || 1;
    function x(i) { return L + (W - L - P) * i / n; }
    function y(v) { return N + (H - N - D) * (1 - v / max); }
    var s = '';
    for (var g = 0; g <= 4; g++) {
      var v = max * g / 4;
      s += '<line x1="' + L + '" x2="' + (W - P) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="mrizka"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + kratce(v) + '</text>';
    }
    var krok = Math.max(1, Math.ceil(n / 8));
    for (var k = 0; k <= n; k += krok) s += '<text x="' + x(k) + '" y="' + (H - 6) + '" text-anchor="middle">' + k + '</text>';
    serie.forEach(function (r) {
      var b = r.data.map(function (v, i) { return x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' L');
      s += '<path class="plocha ' + r.trida + '" d="M' + x(0) + ' ' + y(0) + ' L' + b + ' L' + x(n) + ' ' + y(0) + 'Z"/><path class="cara ' + r.trida + '" d="M' + b + '"/>';
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + popisX + '">' + s + '</svg>';
  }

  function sloupce(el, r, cista) {
    el.innerHTML = r.mesice.map(function (m, i) {
      function v(x) { return (100 * x / Math.max(1, cista)).toFixed(1) + '%'; }
      var popis = (i + 1) + '. měsíc: přijde ' + kc(m.prijde) + ', z rezervy ' + kc(m.zRezervy) + ', chybí ' + kc(m.chybi);
      return '<div class="sl" title="' + popis + '"><div class="sl__telo" role="img" aria-label="' + popis + '">' +
        '<i class="sl__chybi" style="height:' + v(m.chybi) + '"></i><i class="sl__rezerva" style="height:' + v(m.zRezervy) + '"></i><i class="sl__prijde" style="height:' + v(m.prijde) + '"></i></div><span>' + (i + 1) + '</span></div>';
    }).join('');
  }

  document.querySelectorAll('[data-kalk]').forEach(function (box) {
    var druh = box.dataset.kalk, dotcenaCista = false;
    var pole = {};
    box.querySelectorAll('.posuvnik').forEach(function (p) {
      var text = p.querySelector('input[type=text]'), range = p.querySelector('input[type=range]'), des = +(p.dataset.des || 0);
      var f = pole[p.dataset.pole] = {
        el: p, hodnota: +range.value,
        nastav: function (v, zText) {
          v = Math.min(+p.dataset.max || +range.max, Math.max(+range.min, isFinite(v) ? v : +range.min));
          f.hodnota = v; range.value = v;
          range.style.setProperty('--p', 100 * (range.value - range.min) / (range.max - range.min) + '%');
          if (!zText) text.value = cislo(v, des);
        }
      };
      f.nastav(f.hodnota);
      range.addEventListener('input', function () { f.nastav(+range.value); if (p.dataset.pole === 'cista') dotcenaCista = true; prepocti(); });
      text.addEventListener('input', function () {
        var v = parseFloat(text.value.replace(/[^\d,.]/g, '').replace(',', '.'));
        if (p.dataset.pole === 'cista') dotcenaCista = true;
        f.nastav(v || 0, true); prepocti();
      });
      text.addEventListener('blur', function () { f.nastav(f.hodnota); });
      text.addEventListener('keydown', function (e) { if (e.key === 'Enter') text.blur(); });
    });
    box.querySelectorAll('input[type=radio]').forEach(function (r) { r.addEventListener('change', prepocti); });

    function volba(n) { var r = box.querySelector('input[data-volba="' + n + '"]:checked'); return r && r.value; }
    function vypis(n, t) { box.querySelectorAll('[data-vystup="' + n + '"]').forEach(function (e) { e.textContent = t; }); }
    function ukaz(n, ano) { box.querySelectorAll('[data-kdyz="' + n + '"]').forEach(function (e) { e.hidden = !ano; }); }

    function prepocti() {
      var r;
      if (druh === 'hypoteka') {
        r = hypoteka(pole.castka.hodnota, pole.sazba.hodnota, pole.roky.hodnota);
        vypis('hlavni', cislo(Math.round(r.splatka)));
        vypis('uroky', kc(r.uroky)); vypis('celkem', kc(r.celkem));
        vypis('roky-slovo', sklon(pole.roky.hodnota, 'rok', 'roky', 'let'));
        graf(box.querySelector('.graf'), [{ data: r.jistinaR, trida: 'a' }, { data: r.urokyR, trida: 'b' }], 'Vývoj splacené jistiny a zaplacených úroků po letech');
      } else if (druh === 'renta') {
        r = renta(pole.renta.hodnota, pole.mam.hodnota, pole.vklad.hodnota, +volba('vynos'));
        vypis('hlavni', r.mesicu === null ? 'přes 60 let' : dobaTextem(r.mesicu));
        vypis('cil', kc(r.cil)); vypis('vlozeno', r.mesicu === null ? '–' : kc(r.vlozeno));
        vypis('vynos', r.mesicu === null ? '–' : kc(Math.max(0, r.rada[r.rada.length - 1] - r.vlozeno)));
        graf(box.querySelector('.graf'), [{ data: r.rada, trida: 'a' }, { data: r.vklady, trida: 'b' }], 'Vývoj hodnoty investice a vložených peněz po letech');
      } else {
        var typ = volba('typ'), poj = volba('pojisteni');
        ukaz('zam', typ === 'zam'); ukaz('osvc', typ === 'osvc'); ukaz('vic', typ === 'osvc' && poj === 'vic');
        if (typ === 'zam' && !dotcenaCista) pole.cista.nastav(cistaOdhad(pole.hruba.hodnota));
        var platba = poj === 'min' ? ROK.osvcMinPlatba : poj === 'vic' ? pole.platba.hodnota : 0;
        r = nemoc({ typ: typ, hruba: pole.hruba.hodnota, cista: pole.cista.hodnota, platba: platba, rezerva: pole.rezerva.hodnota, mesice: +volba('mesice') });
        vypis('hlavni', cislo(Math.round(r.chybiMesicne)));
        vypis('ted', kc(pole.cista.hodnota)); vypis('prijde', kc(r.prijdeMesicne)); vypis('celkem', kc(r.chybiCelkem));
        var m = Math.floor(r.rezervaMesicu * 10) / 10;
        vypis('vydrzi', r.rezervaStaci ? 'celou dobu' : m < 0.1 ? 'žádná' : cislo(m, 1) + ' měs.');
        sloupce(box.querySelector('.sloupce'), r, pole.cista.hodnota);
        box.shrnuti = {
          typ: typ === 'osvc' ? 'OSVČ' : 'zaměstnanec', hruba: typ === 'zam' ? pole.hruba.hodnota : null, cista: pole.cista.hodnota,
          platbaNemocenske: typ === 'osvc' ? platba : null, rezerva: pole.rezerva.hodnota, mesice: +volba('mesice'), chybiMesicne: Math.round(r.chybiMesicne)
        };
      }
    }
    prepocti();
  });
})();
