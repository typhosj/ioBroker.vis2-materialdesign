# Fortschritt

[Anwenderhandbuch](../README.md) › [Widget-Katalog](README.md) · [English](../../en/widgets/progress.md)

Linearer VIS-2-Fortschrittsbalken für numerische oder boolesche Zustände.
Template-ID: `tplVis2-materialdesign-Progress`.

<img src="../../media/vis2_progress_runtime.png" alt="Linearer Material-Design-Fortschritt in VIS 2">

## Editor-Einstellungen

Der Screenshot zeigt die Gruppen **Allgemein**, **Layout** und **Beschriftung**
aufgeklappt. Nicht aufgeführte Einstellungen sind selbsterklärend.

<img src="../../media/vis2_progress_editor_overview.png" width="340" alt="Fortschritt Allgemein, Layout und Beschriftung">

**Allgemein**

- **Minimum / Maximum** – bilden den State-Wert auf 0–100 Prozent ab. Ein
  boolescher State zählt `true` als Maximum und `false` als Minimum, Werte
  außerhalb werden auf die Grenzen gekappt.
- **Umkehren** – füllt von der gegenüberliegenden Seite.
- **Wert invertieren** – füllt den Balken auf den verbleibenden Prozentwert; die
  Beschriftung zeigt weiter den erreichten.
- **Wert per Tippen und Ziehen ändern** – macht den Balken zu einem Slider im selben Aussehen: Tippen oder Ziehen auf dem Balken setzt den Wert, geschrieben einmal beim Loslassen, in **Schritte** (Vorgabe 1) zwischen Minimum und Maximum. Umkehren, Wert invertieren und der gedrehte Balken werden berücksichtigt: Die Pfeiltasten bewegen die Füllung in ihre Richtung, Bild auf/ab, Pos1 und Ende gehen auch. Im Editor, bei einem unbestimmten Balken oder ohne Objekt-ID bleibt der Balken nur zur Anzeige.
- **Nur lesen** (nur mit Wert per Tippen und Ziehen ändern) – zeigt den Wert an, schreibt aber nie; lässt sich wie beim [Slider](slider.md#nur-lesen-verriegeln-und-pin) an einen State binden. Nur lesen gewinnt immer über die Verriegelung.

**Verriegeln** (Gruppe unter **Erweiterte Optionen anzeigen**, nur mit Wert per Tippen und Ziehen ändern) funktioniert wie beim [Slider](slider.md#nur-lesen-verriegeln-und-pin), PIN eingeschlossen: Ein Tipp auf den verriegelten Balken entsperrt ihn, ohne einen Wert zu setzen, ein laufendes Ziehen wird nie unter den Fingern verriegelt, und die Pfeiltasten tun nichts, solange er verriegelt ist. Die Verriegelung ist kein Sicherheitsmerkmal.
- **Name für Screenreader** – der Name, den ein Screenreader für den Balken vorliest, zum Beispiel „Batterie“. Ohne Eintrag wird er als „Fortschritt“ vorgelesen. Beim Wählen der Objekt-ID wird er mit dem Objektnamen gefüllt.

**Layout**

- **abgerundete Ecken** – rundet die Balkenenden.
- **unbestimmt - kontinuierlich animiert** – Daueranimation, die den Wert
  ignoriert (Busy-Anzeige).
- **90 Grad drehen** – `Ja` stellt den Balken senkrecht.

**Beschriftung**

- **Wert anzeigen** – blendet die Beschriftung im Balken aus.
- **Wertbeschriftungsstil** – `Prozent`, `Wert` (der State-Wert mit **Einheit**)
  oder `Benutzerdefiniert`.
- **benutzerdefiniertes Beschriftung** – freier Text für den Stil
  `Benutzerdefiniert`. `[#value]` setzt den State-Wert ein, `[#percent]` den
  Prozentwert, also z. B. `[#value] von 500 W ([#percent] %)`.
- **Kommastellen** – Nachkommastellen beider Zahlen.
- **Textausrichtung** – `Anfang`, `Mitte` oder `Ende`. Ohne **Textfarbe** nimmt der Teil des Textes auf dem Balken die Farbe, die sich auf der Balkenfarbe am besten liest, der Rest die Textfarbe des Themes.

**Farben**

- **Farbe Fortschritt / Hintergrundfarbe** – Balken und Spur.
- **Bedingung für Farbe 1 Fortschritt [>] / Farbe 1 Fortschritt** und dasselbe
  Paar für Farbe 2 – die Bedingung ist ein **Prozentwert**, nicht der State-Wert:
  über der ersten Bedingung gilt Farbe 1, über der zweiten Farbe 2.

Die Gruppe **Streifen** aktiviert und gestaltet ein Streifenmuster
(**gestreift**, **Streifenwinkel**, drei Streifenbreiten und
**Streifenabstand**).

**Vorlagen** (siehe [Vorlage verwenden](../README.md#vorlage-verwenden))

- **Standard** – zurück zu den Vorgaben: abgerundeter Balken, Wert rechts.
- **Eckig** – Balken mit eckigen Enden.
- **Gestreift** – schräge Streifen auf dem Balken.
- **Wert mittig** – der Wert in der Mitte des Balkens.
- **Nur Balken** – kein Wert auf dem Balken.

Die Vorschau zeigt 40 % des Bereichs, solange der Datenpunkt keinen Wert hat.

## Gestaltungsstil

Die Stile **Klassisch** (links) und **Material 3** (rechts) nebeneinander, siehe
[Gestaltungsstil](../README.md#gestaltungsstil): den linearen Balken bei
niedrigem, mittlerem und hohem Wert, eckig und gestreift, unbestimmt sowie die
kreisförmige Variante bestimmt, dick und unbestimmt.

<img src="../../media/vis2_progress_styles.png" alt="Fortschritt im klassischen und im Material-3-Stil">

Dieselben Widgets bei eingeschaltetem Dark-Theme:

<img src="../../media/vis2_progress_styles_dark.png" alt="Fortschritt im klassischen und im Material-3-Stil, dunkel">
