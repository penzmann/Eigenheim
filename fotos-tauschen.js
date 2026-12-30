/* Fotos tauschen
   Verkleinert neue Fotos im Browser, entfernt dabei alle Metadaten (auch GPS), schreibt inhalt.js neu
   und lädt beides entweder direkt zu GitHub hoch oder speichert es als ZIP. */
(function () {
  'use strict';
  var KOPF = /*KOPF*/ "/*\n  Angaben, die sich später ändern können. Das Werkzeug fotos-tauschen.html schreibt diese Datei selbst.\n  Von Hand geht es auch:\n    datum   Monat der Aufnahme, zum Beispiel \"2027-03\". Bleibt es leer, wird das Foto nicht gezeigt.\n    fokus   Welche Stelle im Plan ganz oben sichtbar bleibt (von links, von oben).\n            fokusQuer gilt für den quer liegenden Plan am Computer (freiwillig).\n    stand   Nach jedem Tausch um 1 erhöhen, dann laden alle Besucher das neue Bild.\n    klein   Breite und Stand der kleinen Fassung in fotos/klein, sie macht den Plan am Handy schnell.\n            Passt der Stand nicht zum Foto, nimmt die Seite das große Foto.\n    text    Eigener Bildtext (freiwillig).\n    zeigen  false blendet ein Foto aus (freiwillig).\n*/\n" /*ENDE*/;
  var MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var LANG = 1600;                       // längere Seite der fertigen Fotos in Pixel
  var el = function (id) { return document.getElementById(id); };
  var daten = JSON.parse(el('daten').textContent);
  var platz = {};
  daten.plaetze.forEach(function (p) { platz[p.name] = p; });

  var inhalt = null;                     // Stand aus inhalt.js
  var neu = {};                          // Name -> { blob, url, breite, hoehe, datum, fokus, text }
  var sicht = {};                        // Name -> true oder false, wenn sich die Anzeige ändert
  var ausweis = null;                    // { blob, ausgestellt }
  var hier = {};                         // Name -> Adresse eines gerade hochgeladenen Fotos
  var entwurf = null;                    // Foto, das gerade bearbeitet wird
  var laeuft = false;
  var unten = false;                     // ist der Abschnitt „Hochladen“ gerade im Bild?

  /* ---------- Kleine Helfer ---------- */
  function h(art, eigenschaften, kinder) {
    var e = document.createElement(art);
    Object.keys(eigenschaften || {}).forEach(function (k) {
      if (k === 'klick') e.addEventListener('click', eigenschaften[k]);
      else if (k in e) e[k] = eigenschaften[k]; else e.setAttribute(k, eigenschaften[k]);
    });
    (kinder || []).forEach(function (k) { if (k) e.append(k); });
    return e;
  }
  function melden(wo, text, fehler) {
    var m = el(wo);
    m.classList.toggle('fehler', !!fehler);
    m.textContent = '';
    if (typeof text === 'string') m.textContent = text; else if (text) m.append.apply(m, text);
  }
  function monat(wert) {
    var t = /^(\d{4})-(\d{2})/.exec(wert || '');
    return t && MONATE[t[2] - 1] ? MONATE[t[2] - 1] + ' ' + t[1] : '';
  }
  function auswahl(m, j) {
    MONATE.forEach(function (n, i) { m.append(h('option', { value: ('0' + (i + 1)).slice(-2), textContent: n })); });
    for (var y = new Date().getFullYear(); y >= 2012; y--) j.append(h('option', { value: String(y), textContent: String(y) }));
  }
  function setzen(m, j, wert) {
    if (!/^\d{4}-\d{2}$/.test(wert)) return;
    if (!Array.prototype.some.call(j.options, function (o) { return o.value === wert.slice(0, 4); })) j.append(h('option', { value: wert.slice(0, 4), textContent: wert.slice(0, 4) }));
    j.value = wert.slice(0, 4);
    m.value = wert.slice(5, 7);
  }
  function flaeche(b, hoch) { var c = document.createElement('canvas'); c.width = b; c.height = hoch; return c; }
  function alsBlob(c, guete) { return new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', guete); }); }
  function bildLaden(adresse) {
    return new Promise(function (ok, nein) {
      var b = new Image();
      b.onload = function () { ok(b); };
      b.onerror = function () { nein(new Error('Bild nicht lesbar')); };
      b.src = adresse;
    });
  }

  /* ---------- Übersicht ---------- */
  function adresse(name) {
    if (neu[name]) return neu[name].url;
    if (hier[name]) return hier[name];
    var f = inhalt.fotos[name];
    return 'fotos/' + name + '.jpg' + (f && f.stand > 1 ? '?stand=' + f.stand : '');
  }
  function gezeigt(name) {
    if (name in sicht) return sicht[name];
    return neu[name] ? true : inhalt.fotos[name].zeigen !== false;
  }
  function karte(p) {
    if (!inhalt.fotos[p.name]) inhalt.fotos[p.name] = { datum: '', breite: 0, hoehe: 0, stand: 1 };
    var f = inhalt.fotos[p.name], n = neu[p.name], vorhanden = n || f.datum, da = gezeigt(p.name);
    var eingabe = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    eingabe.setAttribute('aria-label', 'Neues Foto für: ' + p.titel);
    eingabe.addEventListener('change', function () { var d = eingabe.files[0]; eingabe.value = ''; if (d) gewaehlt(p.name, d); });
    var foto = h('div', { className: 'flaeche-foto' }, [
      vorhanden ? h('img', { src: adresse(p.name), alt: '' }) : h('span', { className: 'leer', textContent: 'Hier fehlt noch ein Foto.' }),
      n ? h('span', { className: 'marke-neu', textContent: 'neu' }) : null
    ]);
    if (n && p.zelle) foto.querySelector('img').style.objectPosition = n.fokus;
    var wann = n ? monat(n.datum) : monat(f.datum);
    var k = h('article', { className: 'platz' + (vorhanden && !da ? ' aus' : ''), id: 'platz-' + p.name }, [
      foto,
      h('h3', { textContent: p.titel }),
      h('p', { className: 'wann', textContent: vorhanden ? wann + (da ? '' : ', ausgeblendet') : 'wird erst gezeigt, wenn es da ist' }),
      h('div', { className: 'reihe' }, [
        h('label', { className: 'knopf hell klein' }, [n ? 'Anderes Foto' : 'Neues Foto', eingabe]),
        n ? h('button', { type: 'button', className: 'schlicht', textContent: 'Verwerfen', klick: function () { URL.revokeObjectURL(n.url); delete neu[p.name]; zeigen(p.name); } }) : null,
        !n && vorhanden ? h('button', { type: 'button', className: 'schlicht', textContent: da ? 'Ausblenden' : 'Wieder zeigen', klick: function () {
          var ziel = !da;
          if (ziel === (f.zeigen !== false)) delete sicht[p.name]; else sicht[p.name] = ziel;
          zeigen(p.name);
        } }) : null
      ])
    ]);
    return k;
  }
  function zeigen(name) {
    var alt = el('platz-' + name), k = karte(platz[name]);
    if (alt) alt.replaceWith(k); else el(platz[name].zelle ? 'im-plan' : 'im-rundgang').append(k);
    stand();
  }
  function aenderungen() { return Object.keys(neu).length + Object.keys(sicht).length + (ausweis ? 1 : 0); }
  function stand() {
    var n = aenderungen(), satz = n === 1 ? '1 Änderung, noch nicht online.' : n + ' Änderungen, noch nicht online.';
    el('zaehler').textContent = n ? satz : 'Noch ist nichts geändert.';
    el('balken-text').textContent = satz;
    el('balken').hidden = !n || unten;
    el('direkt').disabled = el('zip').disabled = !n || laeuft;
    var a = inhalt.energieausweis || {};
    el('ausweis-stand').textContent = ausweis ? 'Das neue PDF wird mit hochgeladen.' : a.datei ? 'Auf der Homepage liegt ein Ausweis' + (monat(a.ausgestellt) ? ' vom ' + monat(a.ausgestellt) : '') + '.' : 'Auf der Homepage stehen die Kennwerte, aber noch kein PDF.';
    el('a-weg').hidden = !ausweis;
  }

  /* ---------- Aufnahmedatum aus den Metadaten lesen ---------- */
  function aufnahme(datei) {
    return datei.slice(0, 262144).arrayBuffer().then(function (puffer) {
      var d = new DataView(puffer), p = 2;
      if (d.getUint16(0) !== 0xFFD8) return '';
      while (p + 4 < d.byteLength) {
        var m = d.getUint16(p);
        if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) return '';
        if (m === 0xFFE1 && d.getUint32(p + 4) === 0x45786966) {
          var t = p + 10, le = d.getUint16(t) === 0x4949;
          var suche = function (ab, nr) {
            for (var i = 0, n = d.getUint16(ab, le); i < n; i++) if (d.getUint16(ab + 2 + i * 12, le) === nr) return ab + 2 + i * 12;
            return 0;
          };
          var ifd = t + d.getUint32(t + 4, le), zeiger = suche(ifd, 0x8769);
          var e = (zeiger && suche(t + d.getUint32(zeiger + 8, le), 0x9003)) || suche(ifd, 0x0132);
          if (!e) return '';
          var ab = t + d.getUint32(e + 8, le), s = '';
          for (var i = 0; i < 7; i++) s += String.fromCharCode(d.getUint8(ab + i));
          return /^(19|20)\d{2}:(0[1-9]|1[0-2])$/.test(s) ? s.replace(':', '-') : '';
        }
        p += 2 + d.getUint16(p + 2);
      }
      return '';
    }).catch(function () { return ''; });
  }

  /* ---------- Neues Foto vorbereiten ---------- */
  function gewaehlt(name, datei) {
    melden('oben-meldung', 'Moment, das Foto wird vorbereitet …');
    var quelle = URL.createObjectURL(datei);
    Promise.all([bildLaden(quelle), aufnahme(datei)]).then(function (r) {
      var d = new Date(datei.lastModified || Date.now());
      entwurf = { name: name, quelle: r[0], adresse: quelle, dreh: 0, fokus: [50, 50], datum: r[1] || d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) };
      return rechnen().then(function () { melden('oben-meldung', ''); oeffnen(); });
    }).catch(function () {
      URL.revokeObjectURL(quelle);
      entwurf = null;
      var heic = /\.hei[cf]$/i.test(datei.name) || /hei[cf]/.test(datei.type);
      melden('oben-meldung', heic
        ? 'Dieses iPhone-Foto (HEIC) kann der Browser hier nicht öffnen. Mach diese Seite direkt am iPhone auf und wähl das Foto dort aus, dann klappt es.'
        : 'Dieses Foto lässt sich nicht öffnen. Am sichersten klappt es mit JPG.', true);
      el('oben-meldung').scrollIntoView({ block: 'center' });
    });
  }
  function verkleinern(q, b, hoch, ziel) {
    while (b / 2 >= ziel) {              // in Halbschritten, das bleibt schärfer
      var c = flaeche(Math.round(b / 2), Math.round(hoch / 2)), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(q, 0, 0, c.width, c.height);
      q = c; b = c.width; hoch = c.height;
    }
    return q;
  }
  /* Kleine Fassung für den Plan ganz oben, damit die Homepage am Handy schnell da ist */
  function kleinMass(v) {
    var f = Math.min(1, 900 / Math.max(v.breite, v.hoehe));
    return [Math.round(v.breite * f), Math.round(v.hoehe * f)];
  }
  function kleineFassung(v) {
    return bildLaden(v.url).then(function (b) {
      var m = kleinMass(v), c = flaeche(m[0], m[1]), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(verkleinern(b, b.naturalWidth, b.naturalHeight, m[0]), 0, 0, m[0], m[1]);
      return alsBlob(c, 0.78);
    }).catch(function () { return null; });
  }
  function rechnen() {
    var e = entwurf, x;
    if (!e.klein) {                      // einmal auf Endgröße bringen, danach nur noch drehen
      var b = e.quelle.naturalWidth, hoch = e.quelle.naturalHeight, f = Math.min(1, LANG / Math.max(b, hoch));
      var zb = Math.max(1, Math.round(b * f)), zh = Math.max(1, Math.round(hoch * f));
      e.klein = flaeche(zb, zh);
      x = e.klein.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, zb, zh);
      x.imageSmoothingQuality = 'high';
      x.drawImage(verkleinern(e.quelle, b, hoch, zb), 0, 0, zb, zh);
    }
    var quer = e.dreh % 2 === 1, c = flaeche(quer ? e.klein.height : e.klein.width, quer ? e.klein.width : e.klein.height);
    x = c.getContext('2d');
    x.translate(c.width / 2, c.height / 2);
    x.rotate(e.dreh * Math.PI / 2);
    x.drawImage(e.klein, -e.klein.width / 2, -e.klein.height / 2);
    var versuch = function (guete) {
      return alsBlob(c, guete).then(function (blob) {
        if (!blob) throw new Error('leer');
        return blob.size > 480000 && guete > 0.62 ? versuch(guete - 0.07) : blob;
      });
    };
    return versuch(0.84).then(function (blob) {
      if (e.url) URL.revokeObjectURL(e.url);
      e.blob = blob;
      e.url = URL.createObjectURL(blob);
      e.breite = c.width;
      e.hoehe = c.height;
    });
  }
  function fokusText() { return entwurf.fokus[0] + '% ' + entwurf.fokus[1] + '%'; }
  function malen() {
    var p = platz[entwurf.name];
    el('b-bild').src = entwurf.url;
    el('b-punkt').hidden = el('b-tipp').hidden = el('b-planblock').hidden = !p.zelle;
    el('b-ausschnitt').classList.toggle('waehlbar', !!p.zelle);
    if (p.zelle) {
      el('b-ausschnitt').tabIndex = 0;
      el('b-ausschnitt').setAttribute('aria-label', 'Wichtigste Stelle wählen, auch mit den Pfeiltasten');
      [['b-plan', p.zelle], ['b-plan-quer', 1 / p.zelle]].forEach(function (x) {
        var kasten = el(x[0]), klein = kasten.querySelector('img');
        kasten.style.aspectRatio = x[1];
        kasten.style.width = x[1] > 1.2 ? '170px' : '110px';
        klein.src = entwurf.url;
        klein.style.objectPosition = fokusText();
      });
      el('b-punkt').style.left = entwurf.fokus[0] + '%';
      el('b-punkt').style.top = entwurf.fokus[1] + '%';
    } else el('b-ausschnitt').removeAttribute('tabindex');
    var lang = Math.max(entwurf.breite, entwurf.hoehe);
    el('b-warnung').hidden = lang >= 1000;
    el('b-warnung').textContent = 'Das Foto ist nur ' + lang + ' Pixel groß und wirkt groß angezeigt unscharf. Nimm wenn möglich das Original statt einer Kopie aus WhatsApp.';
  }
  function oeffnen() {
    var p = platz[entwurf.name];
    el('b-titel').textContent = p.titel;
    el('b-text').value = p.titel;
    setzen(el('b-monat'), el('b-jahr'), entwurf.datum);
    malen();
    el('bearbeiten').showModal();
    el('bearbeiten').scrollTop = 0;
  }
  function verwerfen() {
    if (!entwurf) return;
    URL.revokeObjectURL(entwurf.adresse);
    if (entwurf.url && !entwurf.fertig) URL.revokeObjectURL(entwurf.url);
    entwurf = null;
  }
  el('b-ausschnitt').addEventListener('click', function (e) {
    if (!platz[entwurf.name].zelle) return;
    var r = el('b-bild').getBoundingClientRect();
    var teil = function (wert) { return Math.min(100, Math.max(0, Math.round(wert * 100))); };
    entwurf.fokus = [teil((e.clientX - r.left) / r.width), teil((e.clientY - r.top) / r.height)];
    malen();
  });
  el('b-ausschnitt').addEventListener('keydown', function (e) {
    var weg = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (!weg || !platz[entwurf.name].zelle) return;
    e.preventDefault();
    entwurf.fokus = entwurf.fokus.map(function (w, i) { return Math.min(100, Math.max(0, w + weg[i])); });
    malen();
  });
  el('b-drehen').addEventListener('click', function () {
    var knoepfe = [el('b-drehen'), el('b-ok')], sperren = function (ja) { knoepfe.forEach(function (k) { k.disabled = ja; }); };
    entwurf.dreh = (entwurf.dreh + 1) % 4;
    entwurf.fokus = [100 - entwurf.fokus[1], entwurf.fokus[0]];   // die gewählte Stelle dreht sich mit
    sperren(true);
    rechnen().then(function () { if (entwurf) malen(); }).then(function () { sperren(false); el('b-drehen').focus(); });
  });
  el('b-ok').addEventListener('click', function () {
    var n = entwurf.name;
    if (neu[n]) URL.revokeObjectURL(neu[n].url);
    neu[n] = { blob: entwurf.blob, url: entwurf.url, breite: entwurf.breite, hoehe: entwurf.hoehe, datum: el('b-jahr').value + '-' + el('b-monat').value, fokus: fokusText(), text: el('b-text').value.trim() || platz[n].titel };
    delete sicht[n];
    entwurf.fertig = true;
    el('bearbeiten').close();
    zeigen(n);
    melden('meldung', '');
  });
  el('b-ab').addEventListener('click', function () { el('bearbeiten').close(); });
  el('bearbeiten').addEventListener('close', verwerfen);

  /* ---------- Energieausweis ---------- */
  function ausweisDatum() {
    var wert = el('a-jahr').value + '-' + el('a-monat').value, d = new Date();
    if (ausweis) ausweis.ausgestellt = wert;
    var alter = d.getFullYear() * 12 + d.getMonth() - (wert.slice(0, 4) * 12 + (wert.slice(5) - 1));
    el('ausweis-alt').textContent = alter >= 120 ? 'Ein Energieausweis gilt zehn Jahre. Dieser hier wäre schon abgelaufen.' : '';
    return wert;
  }
  el('a-monat').addEventListener('change', ausweisDatum);
  el('a-jahr').addEventListener('change', ausweisDatum);
  el('a-datei').addEventListener('change', function () {
    var d = el('a-datei').files[0];
    el('a-datei').value = '';
    if (!d) return;
    d.slice(0, 5).text().then(function (anfang) {
      if (anfang !== '%PDF-' || d.size > 20e6) {
        el('ausweis-alt').textContent = anfang !== '%PDF-' ? 'Das ist kein PDF.' : 'Das PDF ist größer als 20 MB. Bitte vorher verkleinern.';
        return;
      }
      ausweis = { blob: d, ausgestellt: '' };
      ausweisDatum();
      stand();
    });
  });
  el('a-weg').addEventListener('click', function () { ausweis = null; stand(); });

  /* ---------- inhalt.js lesen und schreiben ---------- */
  function lesen(text) {
    var a = text.indexOf('{', text.indexOf('window.INHALT')), b = text.lastIndexOf('}');
    var r = JSON.parse(text.slice(a, b + 1));
    if (!r.fotos) throw new Error('fotos fehlt');
    return r;
  }
  function zusammen(basis) {
    var r = JSON.parse(JSON.stringify(basis));
    Object.keys(neu).forEach(function (n) {
      var v = neu[n], alt = r.fotos[n] || {}, f = { datum: v.datum, breite: v.breite, hoehe: v.hoehe };
      if (platz[n].zelle) f.fokus = v.fokus;
      f.stand = (parseInt(alt.stand, 10) || 1) + 1;
      if (platz[n].zelle) f.klein = [kleinMass(v)[0], f.stand];
      f.text = v.text;
      r.fotos[n] = f;
    });
    Object.keys(sicht).forEach(function (n) { if (sicht[n]) delete r.fotos[n].zeigen; else r.fotos[n].zeigen = false; });
    if (ausweis) r.energieausweis = { datei: 'unterlagen/energieausweis.pdf', ausgestellt: ausweis.ausgestellt };
    return r;
  }
  function schreiben(r) {
    var zeile = function (o) { return '{' + Object.keys(o).map(function (k) { return JSON.stringify(k) + ': ' + JSON.stringify(o[k]); }).join(', ') + '}'; };
    var rest = Object.keys(r).filter(function (k) { return k !== 'fotos'; }).map(function (k) { return '  ' + JSON.stringify(k) + ': ' + (r[k] && typeof r[k] === 'object' ? zeile(r[k]) : JSON.stringify(r[k])); });
    return KOPF + 'window.INHALT = {\n' + rest.concat(['  "fotos": {\n' + Object.keys(r.fotos).map(function (n) { return '    ' + JSON.stringify(n) + ': ' + zeile(r.fotos[n]); }).join(',\n') + '\n  }']).join(',\n') + '\n};\n';
  }

  /* ---------- Vorschaubild für WhatsApp neu malen (nur online möglich) ---------- */
  function vorschaubild(r) {
    var P = daten.plan, betroffen = P.zellen.some(function (z) { return z.foto && (neu[z.foto] || z.foto in sicht); });
    if (!betroffen) return Promise.resolve(null);
    var schriften = ['800 104px', '700 36px', '500 20px', '400 36px'].map(function (s) { return document.fonts.load(s + ' "Alegreya Sans"'); });
    var bilder = {};
    var holen = P.zellen.filter(function (z) { var f = z.foto && r.fotos[z.foto]; return f && f.datum && f.zeigen !== false; }).map(function (z) {
      return bildLaden(adresse(z.foto)).then(function (b) { bilder[z.foto] = b; });
    });
    return Promise.all(schriften.concat(holen)).then(function () {
      var c = flaeche(1200, 630), x = c.getContext('2d'), k = 470 / P.breite, petrol = '#0b3a47';
      x.fillStyle = '#bfe7ea'; x.fillRect(0, 0, 1200, 630);
      x.imageSmoothingQuality = 'high';
      x.fillStyle = petrol;
      x.font = '800 104px "Alegreya Sans"';
      try { x.letterSpacing = '-1.2px'; } catch (e) { /* ältere Browser */ }
      ['3 Zimmer,', 'Südbalkon,', 'barrierefrei'].forEach(function (t, i) { x.fillText(t, 64, 142 + i * 96.7); });
      try { x.letterSpacing = '0px'; } catch (e) { /* ältere Browser */ }
      x.font = '400 36px "Alegreya Sans"';
      ['70 m² in St. Valentin, 3. Stock mit Lift,', 'absperrbarer Laubengang, Tiefgarage'].forEach(function (t, i) { x.fillText(t, 64, 415 + i * 45); });
      x.font = '700 36px "Alegreya Sans"';
      var t = 'Verkaufsstart: 1. Mai 2027';
      x.fillStyle = '#ffcb2e'; x.fillRect(64, 506, x.measureText(t).width + 40, 65);
      x.fillStyle = petrol; x.fillText(t, 84, 549);
      x.save();
      x.translate(678 - P.x0 * k, -236.4 - P.y0 * k);
      x.scale(k, k);
      x.fillStyle = '#e9c493'; x.fill(new Path2D(P.boden));
      P.zellen.forEach(function (z) {
        var b = bilder[z.foto];
        if (!b) { if (z.grund) { x.fillStyle = z.grund; x.fillRect(z.x, z.y, z.b, z.h); } return; }
        var s = Math.max(z.b / b.naturalWidth, z.h / b.naturalHeight), bb = b.naturalWidth * s, bh = b.naturalHeight * s;
        var fokus = (r.fotos[z.foto].fokus || '50% 50%').split(' ').map(parseFloat);
        x.save();
        x.beginPath();
        if (z.name === 'Schlafen') { x.rect(z.x, z.y, z.b * 0.354, z.h); x.rect(z.x, z.y + z.h * 0.156, z.b, z.h * 0.844); } else x.rect(z.x, z.y, z.b, z.h);
        x.clip();
        x.drawImage(b, z.x + (z.b - bb) * fokus[0] / 100, z.y + (z.h - bh) * fokus[1] / 100, bb, bh);
        x.restore();
      });
      x.fillStyle = petrol; x.fill(new Path2D(P.wand));
      x.fillStyle = '#fff'; x.fill(new Path2D(P.glas));
      x.strokeStyle = petrol; x.lineWidth = 2.6; x.stroke(new Path2D(P.linie));
      x.lineWidth = 4; x.stroke(new Path2D(P.gelaender));
      x.restore();
      P.zellen.forEach(function (z) {
        var links = 678 + (z.x - P.x0) * k, unten = -236.4 + (z.y + z.h - P.y0) * k, zeilen = z.m2 ? [z.name, z.m2] : [z.name];
        x.font = '700 22px "Alegreya Sans"'; var b1 = x.measureText(zeilen[0]).width;
        x.font = '500 19.4px "Alegreya Sans"'; var b2 = zeilen[1] ? x.measureText(zeilen[1]).width : 0;
        var hoch = zeilen[1] ? 56.4 : 34.8;
        if (bilder[z.foto] || !z.grund) { x.fillStyle = '#fff'; x.fillRect(links, unten - hoch, Math.max(b1, b2) + 21, hoch); }
        x.fillStyle = petrol;
        x.font = '700 22px "Alegreya Sans"'; x.fillText(zeilen[0], links + 9.9, unten - hoch + 22.5);
        if (zeilen[1]) { x.font = '500 19.4px "Alegreya Sans"'; x.fillText(zeilen[1], links + 9.9, unten - hoch + 45.5); }
      });
      return alsBlob(c, 0.86);
    }).catch(function () { return 'alt'; });   // zum Beispiel, wenn die Seite nur als Datei geöffnet ist
  }

  /* ---------- Alles, was hochgeladen werden muss ---------- */
  function dateien(basis) {
    var r = zusammen(basis), imPlan = Object.keys(neu).filter(function (n) { return platz[n].zelle; });
    return Promise.all([vorschaubild(r)].concat(imPlan.map(function (n) { return kleineFassung(neu[n]); }))).then(function (fertig) {
      var bild = fertig[0], liste = Object.keys(neu).map(function (n) { return { pfad: 'fotos/' + n + '.jpg', blob: neu[n].blob }; });
      imPlan.forEach(function (n, i) {
        if (fertig[i + 1]) liste.push({ pfad: 'fotos/klein/' + n + '.jpg', blob: fertig[i + 1] }); else delete r.fotos[n].klein;
      });
      if (bild instanceof Blob) liste.push({ pfad: 'bilder/vorschau.jpg', blob: bild });
      if (ausweis) liste.push({ pfad: 'unterlagen/energieausweis.pdf', blob: ausweis.blob });
      return { inhalt: r, text: schreiben(r), liste: liste, vorschauAlt: bild === 'alt' };
    });
  }
  function kurz() {
    var teile = Object.keys(neu).map(function (n) { return platz[n].titel; });
    Object.keys(sicht).forEach(function (n) { teile.push(platz[n].titel + (sicht[n] ? ' eingeblendet' : ' ausgeblendet')); });
    if (ausweis) teile.push('Energieausweis');
    return 'Homepage: ' + teile.join(', ');
  }

  /* ---------- Weg 1: ZIP ---------- */
  function pruefsumme(b) {
    if (!pruefsumme.t) {
      pruefsumme.t = new Uint32Array(256);
      for (var i = 0; i < 256; i++) { var w = i; for (var j = 0; j < 8; j++) w = w & 1 ? 0xEDB88320 ^ (w >>> 1) : w >>> 1; pruefsumme.t[i] = w >>> 0; }
    }
    var c = 0xFFFFFFFF;
    for (var k = 0; k < b.length; k++) c = pruefsumme.t[(c ^ b[k]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function packen(liste) {
    var jetzt = new Date(), uhr = jetzt.getHours() << 11 | jetzt.getMinutes() << 5 | jetzt.getSeconds() >> 1, tag = (jetzt.getFullYear() - 1980) << 9 | (jetzt.getMonth() + 1) << 5 | jetzt.getDate();
    return Promise.all(liste.map(function (d) { return d.blob.arrayBuffer().then(function (p) { return { name: new TextEncoder().encode(d.pfad), daten: new Uint8Array(p) }; }); })).then(function (alle) {
      var teile = [], verzeichnis = [], ort = 0, laenge = 0;
      alle.forEach(function (d) {
        var n = d.daten.length, summe = pruefsumme(d.daten);
        var werte = [[2, 20], [2, 0x0800], [2, 0], [2, uhr], [2, tag], [4, summe], [4, n], [4, n], [2, d.name.length], [2, 0]];
        var satz = function (kopf, felder) {
          var g = kopf.length + felder.reduce(function (s, f) { return s + f[0]; }, 0), v = new DataView(new ArrayBuffer(g)), o = 0;
          kopf.forEach(function (b) { v.setUint8(o++, b); });
          felder.forEach(function (f) { if (f[0] === 2) v.setUint16(o, f[1], true); else v.setUint32(o, f[1], true); o += f[0]; });
          return new Uint8Array(v.buffer);
        };
        var kopf = satz([0x50, 0x4B, 3, 4], werte);
        teile.push(kopf, d.name, d.daten);
        var eintrag = satz([0x50, 0x4B, 1, 2, 20, 0], werte.concat([[2, 0], [2, 0], [2, 0], [4, 0], [4, ort]]));
        verzeichnis.push(eintrag, d.name);
        laenge += eintrag.length + d.name.length;
        ort += kopf.length + d.name.length + n;
      });
      var e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054B50, true); e.setUint16(8, alle.length, true); e.setUint16(10, alle.length, true); e.setUint32(12, laenge, true); e.setUint32(16, ort, true);
      return new Blob(teile.concat(verzeichnis, [new Uint8Array(e.buffer)]), { type: 'application/zip' });
    });
  }
  el('zip').addEventListener('click', function () {
    beschaeftigt(true);
    var zusatz = '';
    dateien(inhalt).then(function (r) {
      if (r.vorschauAlt) zusatz = ' Das Vorschaubild beim Weiterschicken zeigt vorerst noch die alten Fotos. Mit erneuert wird es, wenn du dieses Werkzeug auf der Homepage selbst öffnest.';
      return packen(r.liste.concat([{ pfad: 'inhalt.js', blob: new Blob([r.text]) }]));
    }).then(function (zip) {
      var d = new Date(), a = h('a', { href: URL.createObjectURL(zip), download: 'homepage-aenderungen-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.zip' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      melden('meldung', 'Die ZIP-Datei ist gespeichert. Jetzt noch entpacken und den Inhalt auf GitHub hochladen, dann ist alles online.' + zusatz);
    }).catch(function (f) { melden('meldung', 'Das hat nicht geklappt: ' + f.message, true); }).then(function () { beschaeftigt(false); });
  });

  /* ---------- Weg 2: direkt zu GitHub ---------- */
  var SPEICHER = 'wohnung-fotos-tauschen';
  function merken(wert) { try { if (wert) localStorage.setItem(SPEICHER, JSON.stringify(wert)); else localStorage.removeItem(SPEICHER); return true; } catch (e) { return false; } }
  function gemerkt() { try { return JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch (e) { return {}; } }
  function standardRepo() {
    var m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname), teil = location.pathname.split('/').filter(Boolean)[0];
    return m ? m[1] + '/' + (teil && !/\.html$/.test(teil) ? teil : m[1] + '.github.io') : 'penzmann/Eigenheim';
  }
  function base64(blob) {
    return new Promise(function (ok, nein) {
      var l = new FileReader();
      l.onload = function () { ok(l.result.slice(l.result.indexOf(',') + 1)); };
      l.onerror = function () { nein(new Error('Datei nicht lesbar')); };
      l.readAsDataURL(blob);
    });
  }
  function anfrage(zugang, weg, art, koerper) {
    return fetch('https://api.github.com/repos/' + zugang.repo + weg, {
      method: art || 'GET', cache: 'no-store', credentials: 'omit',
      headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + zugang.schluessel }, koerper ? { 'Content-Type': 'application/json' } : {}),
      body: koerper ? JSON.stringify(koerper) : undefined
    }).then(function (a) {
      return a.json().catch(function () { return {}; }).then(function (j) {
        if (a.ok) return j;
        var f = new Error(j.message || 'Fehler ' + a.status);
        f.status = a.status;
        f.voll = a.headers.get('x-ratelimit-remaining') === '0';
        throw f;
      });
    }, function () { var f = new Error('Netz'); f.status = 0; throw f; });
  }
  function fehlertext(f) {
    if (f.status === 0) return 'Keine Verbindung zu GitHub. Prüf bitte dein Internet und versuch es noch einmal.';
    if (f.status === 401) return 'GitHub nimmt diesen Schlüssel nicht an. Er ist abgelaufen, gelöscht oder nicht vollständig kopiert.';
    if (f.voll || f.status === 429) return 'GitHub bremst gerade, weil zu viele Anfragen gekommen sind. Versuch es in einer Stunde noch einmal.';
    if (f.status === 403) return 'Dieser Schlüssel darf hier nichts ändern. Bei „Contents“ muss „Read and write“ stehen, und das Repository der Homepage muss ausgewählt sein.';
    if (f.status === 404) return f.wo === 'inhalt' ? 'In diesem Repository liegt keine inhalt.js. Lade zuerst die neue Homepage hoch.' : 'Dieses Repository findet GitHub nicht. Prüf den Namen, zum Beispiel penzmann/Eigenheim.';
    if (f.status === 409 || f.status === 422) return 'Auf GitHub hat sich gerade gleichzeitig etwas geändert. Versuch es bitte noch einmal.';
    if (f.wo === 'lesen') return 'Die Datei inhalt.js auf GitHub ist beschädigt und lässt sich nicht lesen. Es wurde nichts geändert.';
    return 'Das hat nicht geklappt (' + f.message + '). Es wurde nichts geändert.';
  }
  function hinauf(zugang, zweig, fertige, zweiterVersuch) {
    var spitze, baum, ergebnis;
    return anfrage(zugang, '/git/ref/heads/' + zweig.split('/').map(encodeURIComponent).join('/')).then(function (r) {
      spitze = r.object.sha;
      return anfrage(zugang, '/git/commits/' + spitze);
    }).then(function (c) {
      baum = c.tree.sha;
      return anfrage(zugang, '/contents/inhalt.js?ref=' + spitze).catch(function (f) { if (f.status === 404) f.wo = 'inhalt'; throw f; });
    }).then(function (d) {
      var roh = atob(d.content.replace(/\s/g, '')), text = new TextDecoder().decode(Uint8Array.from(roh, function (z) { return z.charCodeAt(0); }));
      try { return dateien(lesen(text)); } catch (e) { var f = new Error('inhalt.js'); f.wo = 'lesen'; throw f; }
    }).then(function (r) {
      ergebnis = r;
      return r.liste.reduce(function (kette, d, i) {
        return kette.then(function () {
          if (fertige[d.pfad] && d.pfad !== 'bilder/vorschau.jpg') return;
          melden('meldung', 'Hochladen, Datei ' + (i + 1) + ' von ' + r.liste.length + ' …');
          return base64(d.blob).then(function (b) { return anfrage(zugang, '/git/blobs', 'POST', { content: b, encoding: 'base64' }); }).then(function (b) { fertige[d.pfad] = b.sha; });
        });
      }, Promise.resolve());
    }).then(function () {
      var eintraege = ergebnis.liste.map(function (d) { return { path: d.pfad, mode: '100644', type: 'blob', sha: fertige[d.pfad] }; });
      eintraege.push({ path: 'inhalt.js', mode: '100644', type: 'blob', content: ergebnis.text });
      return anfrage(zugang, '/git/trees', 'POST', { base_tree: baum, tree: eintraege });
    }).then(function (t) {
      return anfrage(zugang, '/git/commits', 'POST', { message: kurz(), tree: t.sha, parents: [spitze] });
    }).then(function (c) {
      return anfrage(zugang, '/git/refs/heads/' + zweig.split('/').map(encodeURIComponent).join('/'), 'PATCH', { sha: c.sha, force: false });
    }).then(function () { return ergebnis.inhalt; }, function (f) {
      if (!zweiterVersuch && (f.status === 409 || f.status === 422)) return hinauf(zugang, zweig, fertige, true);
      throw f;
    });
  }
  function beschaeftigt(ja) { laeuft = ja; stand(); }
  el('direkt').addEventListener('click', function () {
    var zugang = { repo: el('g-repo').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/(\.git)?\/*$/, ''), schluessel: el('g-schluessel').value.trim() };
    if (!zugang.schluessel || !/^[\w.-]+\/[\w.-]+$/.test(zugang.repo)) {
      el('einrichten').open = true;
      (zugang.schluessel ? el('g-repo') : el('g-schluessel')).focus();
      melden('meldung', zugang.schluessel ? 'Der Name des Repositorys fehlt noch, zum Beispiel penzmann/Eigenheim.' : 'Dafür fehlt noch der Schlüssel. Wie du ihn bekommst, steht unter „Schlüssel einrichten“.', true);
      return;
    }
    merken(el('g-merken').checked ? zugang : null);
    beschaeftigt(true);
    melden('meldung', 'Verbindung mit GitHub …');
    anfrage(zugang, '').then(function (r) { return hinauf(zugang, r.default_branch, {}); }).then(function (ergebnis) {
      inhalt = ergebnis;
      Object.keys(neu).forEach(function (n) { hier[n] = neu[n].url; });
      neu = {}; sicht = {}; ausweis = null;
      daten.plaetze.forEach(function (p) { zeigen(p.name); });
      melden('meldung', ['Fertig. In ein paar Minuten ist alles online. ', h('a', { href: 'index.html', textContent: 'Zur Homepage' })]);
    }).catch(function (f) { melden('meldung', fehlertext(f), true); }).then(function () { beschaeftigt(false); });
  });
  el('g-loeschen').addEventListener('click', function () {
    merken(null);
    el('g-schluessel').value = '';
    el('g-merken').checked = false;
    melden('meldung', 'Der Schlüssel ist auf diesem Gerät gelöscht.');
  });

  window.addEventListener('beforeunload', function (e) { if (aenderungen()) { e.preventDefault(); e.returnValue = ''; } });

  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) {
    unten = e[e.length - 1].isIntersecting;
    if (inhalt) stand();
  }, { rootMargin: '0px 0px -30% 0px' }).observe(el('hochladen'));

  /* ---------- Start ---------- */
  auswahl(el('b-monat'), el('b-jahr'));
  auswahl(el('a-monat'), el('a-jahr'));
  var alt = gemerkt();
  el('g-repo').value = alt.repo || standardRepo();
  el('g-schluessel').value = alt.schluessel || '';
  el('g-merken').checked = !!alt.schluessel;
  var lader = h('script', { src: 'inhalt.js?' + Date.now() });
  lader.onload = function () {
    inhalt = window.INHALT;
    if (!inhalt || !inhalt.fotos) return lader.onerror();
    daten.plaetze.forEach(function (p) { zeigen(p.name); });
    var a = inhalt.energieausweis || {}, d = new Date();
    setzen(el('a-monat'), el('a-jahr'), a.ausgestellt || d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2));
    ausweisDatum();
  };
  lader.onerror = function () { melden('oben-meldung', 'Die Datei inhalt.js fehlt oder ist beschädigt. Sie muss im selben Ordner liegen wie diese Seite.', true); };
  document.head.append(lader);
})();
