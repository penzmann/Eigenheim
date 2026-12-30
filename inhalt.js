/*
  Angaben, die sich später ändern können. Das Werkzeug fotos-tauschen.html schreibt diese Datei selbst.
  Von Hand geht es auch:
    datum   Monat der Aufnahme, zum Beispiel "2027-03". Bleibt es leer, wird das Foto nicht gezeigt.
    fokus   Welche Stelle im Plan ganz oben sichtbar bleibt (von links, von oben).
            fokusQuer gilt für den quer liegenden Plan am Computer (freiwillig).
    stand   Nach jedem Tausch um 1 erhöhen, dann laden alle Besucher das neue Bild.
    klein   Breite und Stand der kleinen Fassung in fotos/klein, sie macht den Plan am Handy schnell.
            Passt der Stand nicht zum Foto, nimmt die Seite das große Foto.
    text    Eigener Bildtext (freiwillig).
    zeigen  false blendet ein Foto aus (freiwillig).
*/
window.INHALT = {
  "energieausweis": { "datei": "", "ausgestellt": "" },
  "fotos": {
    "laubengang": {"datum": "2018-12", "breite": 1236, "hoehe": 1600, "stand": 1},
    "vorraum": {"datum": "2018-12", "breite": 1284, "hoehe": 1600, "fokus": "36% 50%", "fokusQuer": "60% 58%", "stand": 1, "klein": [320, 1]},
    "couch": {"datum": "2018-12", "breite": 1600, "hoehe": 1200, "fokus": "16% 60%", "fokusQuer": "20% 60%", "stand": 1, "klein": [860, 1]},
    "wohnzimmer": {"datum": "2018-12", "breite": 1281, "hoehe": 1600, "stand": 1},
    "essplatz": {"datum": "2018-12", "breite": 1600, "hoehe": 1276, "fokus": "60% 60%", "fokusQuer": "62% 60%", "stand": 1, "klein": [760, 1]},
    "balkon": {"datum": "", "breite": 0, "hoehe": 0, "fokus": "50% 50%", "stand": 1},
    "kueche": {"datum": "2018-12", "breite": 1343, "hoehe": 1600, "fokus": "42% 40%", "fokusQuer": "50% 62%", "stand": 1, "klein": [350, 1]},
    "kueche-fenster": {"datum": "2018-12", "breite": 1600, "hoehe": 1226, "stand": 1},
    "schlafzimmer-kommode": {"datum": "2018-12", "breite": 1600, "hoehe": 1200, "fokus": "72% 50%", "fokusQuer": "70% 62%", "stand": 1, "klein": [1000, 1]},
    "schlafzimmer": {"datum": "2018-12", "breite": 1600, "hoehe": 1200, "stand": 1},
    "zimmer": {"datum": "2018-12", "breite": 1109, "hoehe": 1600, "fokus": "40% 45%", "fokusQuer": "50% 62%", "stand": 1, "klein": [470, 1]},
    "zimmer-kasten": {"datum": "2018-12", "breite": 1333, "hoehe": 1600, "stand": 1},
    "bad": {"datum": "2018-12", "breite": 1166, "hoehe": 1600, "fokus": "45% 50%", "fokusQuer": "50% 42%", "stand": 1, "klein": [310, 1]},
    "wc": {"datum": "2018-12", "breite": 1137, "hoehe": 1500, "stand": 1},
    "tiefgarage": {"datum": "2018-12", "breite": 1600, "hoehe": 1376, "stand": 1},
    "keller": {"datum": "2018-12", "breite": 1125, "hoehe": 1500, "stand": 1},
    "moebel-verbau": {"datum": "2018-12", "breite": 1600, "hoehe": 1086, "stand": 1},
    "moebel-kommode": {"datum": "2018-12", "breite": 1600, "hoehe": 1533, "stand": 1},
    "moebel-bett": {"datum": "2018-12", "breite": 1600, "hoehe": 1200, "stand": 1}
  }
};
