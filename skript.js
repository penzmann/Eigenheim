/* Wohnung in St. Valentin: kleine Helfer. Ohne JavaScript funktioniert die Seite auch. */
(function () {
  'use strict';
  var MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var inhalt = window.INHALT || {};
  var fotos = inhalt.fotos || {};
  var alle = function (s, wo) { return Array.prototype.slice.call((wo || document).querySelectorAll(s)); };
  var eins = function (s) { return document.querySelector(s); };

  function monat(wert) {
    var t = /^(\d{4})-(\d{2})/.exec(wert || '');
    return t && MONATE[+t[2] - 1] ? MONATE[+t[2] - 1] + ' ' + t[1] : '';
  }

  /* 1. Fotos: Stand, Ausschnitt, Bildtext und Seitenverhältnis aus inhalt.js */
  alle('img[data-foto]').forEach(function (bild) {
    var name = bild.dataset.foto, f = fotos[name];
    if (!f) return;
    var rahmen = bild.closest('.bild');
    if (!f.datum || f.zeigen === false) {
      bild.hidden = true;
      if (rahmen) rahmen.hidden = true;
      return;
    }
    var marke = f.stand > 1 ? '?stand=' + encodeURIComponent(f.stand) : '', pfad = 'fotos/' + name + '.jpg' + marke;
    if (bild.hasAttribute('data-src') || f.stand > 1) {
      if (!rahmen) {                     /* im Plan reicht am Handy die kleine Fassung */
        var klein = f.klein && f.klein[1] === f.stand && f.breite > 0 ? f.klein[0] : 0;
        if (klein) bild.srcset = 'fotos/klein/' + name + '.jpg' + marke + ' ' + klein + 'w, ' + pfad + ' ' + f.breite + 'w';
        else bild.removeAttribute('srcset');
      }
      bild.src = pfad;
    }
    bild.hidden = false;
    if (!rahmen) {
      if (f.fokus) {
        bild.style.setProperty('--p', f.fokus);
        bild.style.setProperty('--pq', f.fokusQuer || f.fokus);
      }
      return;
    }
    rahmen.hidden = false;
    rahmen.href = pfad;
    if (f.text) { rahmen.dataset.gross = f.text; bild.alt = f.text; }
    if (f.breite > 0 && f.hoehe > 0) rahmen.style.setProperty('--r', (f.breite / f.hoehe).toFixed(3));
    /* Falls ein Foto von Hand getauscht wurde: echtes Seitenverhältnis übernehmen */
    var messen = function () {
      if (bild.naturalWidth > 0) rahmen.style.setProperty('--r', (bild.naturalWidth / bild.naturalHeight).toFixed(3));
    };
    if (bild.complete) messen(); else bild.addEventListener('load', messen, { once: true });
  });

  /* 2. Hinweis zum Alter der Fotos */
  (function () {
    var ziel = eins('#fotostand'), daten = {};
    Object.keys(fotos).forEach(function (n) { if (fotos[n].datum && fotos[n].zeigen !== false) daten[fotos[n].datum.slice(0, 7)] = 1; });
    var liste = Object.keys(daten).sort();
    if (!ziel || !liste.length) return;
    if (liste.length === 1) {
      var jetzt = new Date(), alter = jetzt.getFullYear() * 12 + jetzt.getMonth() - (liste[0].slice(0, 4) * 12 + (liste[0].slice(5, 7) - 1));
      ziel.textContent = 'Die Fotos sind vom ' + monat(liste[0]) + '.' + (alter > 6 ? ' Möbel und Zustand siehst du so, wie sie damals waren.' : '');
    } else {
      ziel.textContent = 'Die Fotos stammen aus der Zeit von ' + monat(liste[0]) + ' bis ' + monat(liste[liste.length - 1]) + '. Wann ein Bild gemacht wurde, steht dabei, wenn du es groß anschaust.';
    }
  })();

  /* 3. Energieausweis zeigen, sobald das PDF da ist */
  (function () {
    var a = inhalt.energieausweis || {};
    if (!a.datei) return;
    alle('[data-energie="ohne"]').forEach(function (el) { el.hidden = true; });
    alle('[data-energie="mit"]').forEach(function (el) {
      el.hidden = false;
      var link = el.querySelector('a');
      if (link) link.href = a.datei;
    });
    var d = eins('[data-energie-datum]');
    if (d && monat(a.ausgestellt)) d.textContent = 'Ausgestellt im ' + monat(a.ausgestellt) + '.';
  })();

  /* 4. Texte, die sich mit dem Verkaufsstart ändern */
  var heute = new Date();
  var tag = heute.getFullYear() + '-' + ('0' + (heute.getMonth() + 1)).slice(-2) + '-' + ('0' + heute.getDate()).slice(-2);
  alle('[data-bis]').forEach(function (el) { el.hidden = tag >= el.dataset.bis; });
  alle('[data-ab]').forEach(function (el) { el.hidden = tag < el.dataset.ab; });

  /* 5. Fotos groß anschauen */
  (function () {
    var dialog = eins('#gross'), bild = eins('#gross-bild'), text = eins('#gross-text');
    if (!dialog || !dialog.showModal) return;
    var liste = [], nr = 0, start = null;
    function zeige(i) {
      nr = (i + liste.length) % liste.length;
      var link = liste[nr], klein = link.querySelector('img'), f = fotos[klein.dataset.foto] || {};
      bild.src = link.href;
      bild.alt = klein.alt;
      text.textContent = link.dataset.gross + (monat(f.datum) ? ' (' + monat(f.datum) + ')' : '') + ', Bild ' + (nr + 1) + ' von ' + liste.length;
      [1, -1].forEach(function (s) { new Image().src = liste[(nr + s + liste.length) % liste.length].href; });
    }
    alle('.bild').forEach(function (link) {
      link.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        liste = alle('.bild').filter(function (b) { return !b.hidden; });
        zeige(liste.indexOf(link));
        dialog.showModal();
      });
    });
    eins('#gross-weiter').addEventListener('click', function () { zeige(nr + 1); });
    eins('#gross-zurueck').addEventListener('click', function () { zeige(nr - 1); });
    eins('#gross-zu').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') zeige(nr + 1);
      if (e.key === 'ArrowLeft') zeige(nr - 1);
    });
    bild.addEventListener('click', function () { zeige(nr + 1); });
    dialog.addEventListener('touchstart', function (e) { start = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    dialog.addEventListener('touchend', function (e) {
      if (start === null) return;
      var weg = e.changedTouches[0].clientX - start;
      start = null;
      if (Math.abs(weg) > 50) zeige(nr + (weg < 0 ? 1 : -1));
    }, { passive: true });
    dialog.addEventListener('close', function () { if (liste[nr]) liste[nr].focus({ preventScroll: false }); });
  })();

  /* 6. Link weiterschicken */
  (function () {
    var knopf = eins('#weiterschicken'), meldung = eins('#weiter-meldung');
    if (!knopf) return;
    knopf.hidden = false;
    knopf.addEventListener('click', function () {
      var adresse = location.href.split('#')[0];
      var kopieren = function () {
        var fertig = function () { meldung.textContent = 'Der Link ist kopiert. Du kannst ihn jetzt einfügen.'; };
        var hand = function () { meldung.textContent = 'Hier ist der Link: ' + adresse; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(adresse).then(fertig, hand); else hand();
      };
      if (navigator.share) {
        navigator.share({ title: document.title, text: 'Schau dir diese Wohnung in St. Valentin an:', url: adresse }).catch(function (f) {
          if (!f || f.name !== 'AbortError') kopieren();
        });
      } else kopieren();
    });
  })();

  /* Beim Drucken sollen alle Fotos da sein, auch die noch nicht geladenen */
  window.addEventListener('beforeprint', function () { alle('img[loading="lazy"]').forEach(function (b) { b.loading = 'eager'; }); });

  /* 7. Leiste am Handy: nur zeigen, wenn gerade kein anderer Kontaktknopf im Bild ist */
  (function () {
    var leiste = eins('#leiste'), felder = alle('.einstieg .knoepfe, #kontakt');
    if (!leiste || !('IntersectionObserver' in window)) return;
    var sichtbar = new Set();
    var beobachter = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (x) { if (x.isIntersecting) sichtbar.add(x.target); else sichtbar.delete(x.target); });
      leiste.classList.toggle('da', sichtbar.size === 0);
    });
    felder.forEach(function (f) { beobachter.observe(f); });
  })();
})();
