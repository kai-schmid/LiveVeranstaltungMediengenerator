<p align="center">
  <img src="src/icons/icon.png" alt="Liedertafel-Icon" width="128">
</p>

<h1 align="center">Liedertafel</h1>

<p align="center">
  Digitale Liedtafel für Bildschirme im Gottesdienst – erzeugt aus Liednummern und Strophen
  ein fertiges Bild und spielt es direkt in einen Blackmagic ATEM Mischer oder auf einen TV.
</p>

---

## Wofür ist das Tool?

Viele Gemeinden haben einen Fernseher oder Monitor im Raum, der über einen Videomischer (z. B. Blackmagic ATEM) versorgt wird. Solange gerade nichts gezeigt wird, sieht man dort eine **große schwarze Fläche**. Das wirkt leer und zieht trotzdem den Blick auf sich.

Die **Liedertafel** macht aus dieser Fläche etwas Nützliches: Sie zeichnet eine **digitale Liedtafel** – wie die klassische Holztafel an der Kirchenwand – auf ein Hintergrundbild Eurer Wahl. Der Bildschirm fügt sich damit ruhig in den Raum ein, und gleichzeitig sieht jeder, welche Lieder und Strophen gesungen werden.

| Vorher: schwarzer Bildschirm | Nachher: Liedtafel auf Hintergrund |
|:---:|:---:|
| <img src="docs/screenshots/vorher-schwarz.jpg" alt="Schwarzer Bildschirm" width="420"> | <img src="docs/screenshots/tafel-fichte.jpg" alt="Liedtafel in heller Fichte" width="420"> |

Das fertige Bild lässt sich

- **direkt in den Media Pool eines ATEM-Mischers hochladen** (ein Klick),
- **als Vollbild auf einem zweiten Monitor/TV** anzeigen oder
- **als PNG-Datei speichern**, z. B. für Beamer-Software oder Präsentationen.

Dazu kommen **Live-Grafiken** wie bei einem Grafik-Programm für Streams: **Bauchbinden** (auch direkt aus der Liederliste mit Liedtitel), **Ticker/Laufschrift**, **Timer & Uhr**, **Logos**, **Nachrichten** und **Bilder** – frei gestaltbar mit eigenen Farben, Schriften und Logos. Die Einblendungen laufen **getrennt von der Liedtafel** auf einer eigenen **Key-Ausgabe** – Fill- und Key-Fenster (z. B. per HDMI in den ATEM-Downstream-Keyer), Chroma-Grün oder Browser-Quelle für OBS/vMix – und lassen sich so im Livestream über das Kamerabild legen. Je Einblendungsart lässt sich festlegen, ob sie zusätzlich auf dem Liedtafel-Fenster im Raum erscheint. Der Upload in den ATEM Media Player bleibt davon unberührt. Details unter [Live-Grafiken](#live-grafiken).

Außerdem kann die App jedes Handy oder Tablet im Netzwerk zum **[Tally-Licht](#tally-licht-über-die-website)** für Kameraleute machen: Eine Website zeigt, welcher ATEM-Eingang gerade auf Sendung (rot) oder in der Vorschau (grün) ist.

### Beispiele

| Helle Fichte (Standard) | Dunkle Eiche mit Ziffern-Karten |
|:---:|:---:|
| <img src="docs/screenshots/tafel-fichte.jpg" alt="Helle Fichte" width="420"> | <img src="docs/screenshots/tafel-eiche-ziffernkarten.jpg" alt="Dunkle Eiche mit Ziffern-Karten" width="420"> |
| **Modern dunkel mit Einschub-Karten, leicht transparent** | **Schmale Tafel am rechten Rand, Holzrahmen eingefärbt** |
| <img src="docs/screenshots/tafel-modern-karten.jpg" alt="Modern dunkel" width="420"> | <img src="docs/screenshots/tafel-hochformat-rechts.jpg" alt="Hochformat am rechten Rand" width="420"> |

Größe, Seitenverhältnis und Position der Tafel sind frei einstellbar. So kann die Tafel genau den Platz füllen, der im Bild frei ist – zum Beispiel neben einem Kamerabild oder einem eingeblendeten Logo.

---

## Installation

Die fertigen Programme gibt es auf der Seite **[Releases](https://github.com/kai-schmid/LiveVeranstaltungMediengenerator/releases)**.

| System | Datei | Hinweis |
|---|---|---|
| Windows | `Liedertafel-…-windows-setup-x64.exe` | Installer mit Startmenü-Eintrag. Installationsordner ist wählbar. |
| Windows | `Liedertafel-…-windows-portable-x64.exe` | Ohne Installation, z. B. vom USB-Stick starten. |
| macOS | `Liedertafel-…-mac-arm64.dmg` / `…-x64.dmg` | arm64 für Apple-Silicon (M1 und neuer), x64 für Intel-Macs. |
| Linux | `.deb` / `.rpm` | Für Debian/Ubuntu bzw. Fedora/openSUSE. |

> **Hinweis zu Warnmeldungen:** Die Windows-Programme sind mit einem **selbst ausgestellten** Zertifikat signiert, nicht mit einem kostenpflichtigen. Windows kennt es zunächst nicht.
> - **Windows** zeigt deshalb evtl. „Der Computer wurde durch Windows geschützt“ → *Weitere Informationen* → *Trotzdem ausführen*.
> - Auf eigenen Rechnern (z. B. dem Technik-PC) lässt sich das Zertifikat einmalig als vertrauenswürdig eintragen, siehe [Zertifikat einmalig vertrauen](#zertifikat-einmalig-vertrauen-windows).
> - **macOS** meldet evtl., dass die App nicht geöffnet werden kann → im Finder **Rechtsklick auf die App → Öffnen** und bestätigen.

### Zertifikat einmalig vertrauen (Windows)

Jedes Release enthält die Datei `Liedertafel-CodeSigning.cer` (dieselbe liegt im Repo unter [`certs/`](certs/)).
Ihr Fingerabdruck lautet `FD31FA81E97DF46C3E99F0B4B1987462B518CC04`.

In einer **PowerShell als Administrator** im Download-Ordner:

```powershell
Import-Certificate -FilePath .\Liedertafel-CodeSigning.cer -CertStoreLocation Cert:\LocalMachine\Root
Import-Certificate -FilePath .\Liedertafel-CodeSigning.cer -CertStoreLocation Cert:\LocalMachine\TrustedPublisher
```

Danach zeigt Windows „Kai Schmid (Liedertafel)“ als bestätigten Herausgeber an.
Nur auf Rechnern machen, die du selbst betreust – und nur mit dem Zertifikat aus diesem Repo bzw. den offiziellen Releases.

---

## Schnellstart

1. Liedtafel starten.
2. Unter **Lieder & Strophen** die Liednummern und Strophen eintragen.
3. Optional unter **🎨 Hintergrund & Tafel-Design** ein Hintergrundbild wählen und das Aussehen anpassen.
4. Unter **⚙️ Einstellungen** einmalig die IP-Adresse des ATEM-Mischers eintragen.
5. **In ATEM Media Player laden** klicken – fertig.

Alle Eingaben werden automatisch gespeichert und sind beim nächsten Start wieder da.

---

## Die Oberfläche

<img src="docs/screenshots/app-uebersicht.png" alt="Programmfenster der Liedertafel">

- **Ganz links** steht das Menü mit einem Punkt je Bereich: 🎵 Liedtafel, 📛 Bauchbinden, 📜 Ticker, ⏱️ Timer, 🔰 Logos, 💬 Nachrichten, 🖼️ Bilder, 🎨 Design, 🔑 Key-Ausgabe und ⚙️ Einstellungen. Ein **roter Punkt** zeigt, dass aus diesem Bereich gerade etwas auf Sendung ist (bei 🎵 Liedtafel: Liedtafel-Fenster offen, bei 🔑 Key-Ausgabe: Fill/Key-Fenster oder Browser-Quelle aktiv). Mit **Strg+1 … Strg+0** springt man direkt zu einem Menüpunkt.
- **In der Mitte** stehen die Einstellungen des gewählten Menüpunkts. Aufklappbare Bereiche merken sich, ob sie offen waren.
- **Rechts** zeigt die Vorschau wahlweise das **🎵 Liedtafel**-Fenster (Tafel plus die dafür freigegebenen Einblendungen) oder die **🔑 Einblendungen** der Key-Ausgabe (ohne Tafel; Karomuster = transparent). Darunter steht, was gerade auf Sendung ist – „+ Tafel“ heißt, dass es auch auf der Liedtafel zu sehen ist.
- **⏏ Einblendungen aus** (unten links, oder **Strg+Umschalt+H**) blendet Bauchbinde, Ticker, Timer, Nachricht und Bild auf einen Schlag aus. Liedtafel und Logos bleiben stehen.

> **Tipp:** Bei vielen Reglern ist der angezeigte Prozentwert unterstrichen. Ein **Klick auf die Zahl** öffnet ein Eingabefeld für einen genauen Wert (auch mit Komma).

### Lieder & Strophen

Jede Zeile ist ein Lied auf der Tafel:

| Feld | Bedeutung |
|---|---|
| **Nr.** | Liednummer, z. B. `324` oder auch `EG 324`. Zeilen **ohne Nummer werden nicht angezeigt** – so kann man Zeilen vorbereiten, ohne dass sie sichtbar sind. |
| **Farbe** | Farbiger Markierungsbalken links neben der Nummer (Blau, Rot, Grün, Gelb, Lila, Weiß, Schwarz oder Transparent = kein Balken). Praktisch z. B. für verschiedene Liederbücher. |
| **Titel** | Optionaler Liedtitel. Wird aus dem Liedverzeichnis automatisch ergänzt (siehe unten), kann auch von Hand eingetragen werden. Erscheint in der Bauchbinde und – wenn eingeschaltet – auf der Tafel. |
| **Strophen** | Freier Text, z. B. `1-3`, `1, 2, 5`, `alle`. Leer lassen, wenn keine Strophen angezeigt werden sollen. |
| **📛** | Blendet das Lied als **Bauchbinde** ein (z. B. „Lobe den Herren – Lied 104 · Strophe 1-3“), erneuter Klick blendet aus. Aussehen und Text siehe [Bauchbinden](#-bauchbinden). |
| **✕** | Entfernt die Zeile. |

- **+ Weiteres Lied hinzufügen** hängt eine neue Zeile an.
- **🗑️ Liste leeren** setzt die Liste auf vier leere Zeilen zurück.
- Die Tafel ist immer in **mindestens vier Zeilen** eingeteilt. Bei mehr Liedern werden die Zeilen entsprechend schmaler.
- Die Liste wird bei jeder Eingabe automatisch gespeichert (*Auto-Save*).

#### 📺 Liedtafel-Fenster

Unter den Knöpfen für PNG und ATEM öffnet **Liedtafel-Fenster anzeigen** die Tafel als randloses Vollbild auf dem gewählten Monitor (z. B. TV im Raum) – auch per **🖥️ Liedtafel-Fenster ein/aus** über der Vorschau. Darunter wird je Einblendungsart angehakt, ob sie **auch auf der Liedtafel** erscheint (Bauchbinden, Ticker, Timer, Logos, Nachrichten, Bilder). Ohne Haken läuft sie nur auf der [Key-Ausgabe](#key-ausgabe-für-den-livestream-key-ausgabe). Das Bild für den ATEM Media Player und die PNG-Datei enthalten immer **nur die Tafel**.

#### 🔤 Schrift & Liedtitel

| Einstellung | Funktion |
|---|---|
| **Schriftart der Tafel** | Jede installierte oder unter 🎨 Design importierte Schrift. Unbekannte Namen fallen auf Arial zurück. |
| **Liedtitel auf der Tafel anzeigen** | Schreibt den Titel kleiner hinter die Strophen. Zu lange Titel werden verkleinert und notfalls mit „…“ gekürzt. |
| **Titel-Größe** | Schriftgröße des Titels. |
| **Liedverzeichnis (CSV)** | Eine Textdatei mit einer Zeile je Lied, z. B. `104;Lobe den Herren` (auch mit Komma oder Tab, Kopfzeile wird übersprungen; ein Excel-Export als CSV funktioniert). Danach wird der Titel beim Eintippen der Nummer automatisch eingetragen. `EG 104` und `eg104` gelten als gleich. |

### 🎨 Hintergrund & Tafel-Design

<img src="docs/screenshots/app-design.png" alt="Bereich Hintergrund & Tafel-Design">

#### Bilder

| Schaltfläche | Funktion |
|---|---|
| **🖼️ Äußeres Hintergrundbild…** | Bild, das hinter der Tafel den ganzen Bildschirm füllt (z. B. ein Foto des Kirchraums, ein Fenster, eine ruhige Textur). |
| **🪵 Eigene Holz-Textur (Foto) für Tafel…** | Eigenes Foto als Oberfläche der Tafel – z. B. ein Foto der echten Holztafel aus Eurer Kirche. Ohne Foto wird eine eingebaute Holzmaserung gezeichnet. |
| **✕** | Entfernt das jeweilige Bild wieder. |

#### Ebenen: Hintergrund, Holz/Tafel und Master

Für **Hintergrund** und **Holz/Tafel** gibt es jeweils dieselben Regler:

| Regler | Funktion |
|---|---|
| **Bild-Modus** | *Kacheln*: Das Bild wird wiederholt (gut für Texturen). *Vollbild*: Das Bild wird einmal groß über die ganze Fläche gelegt (gut für Fotos). |
| **Skalierung** | Größe der Kacheln bzw. Zoom des Vollbilds. |
| **Helligkeit** | Abdunkeln (unter 100 %) oder Aufhellen (über 100 %). Ein etwas dunklerer Hintergrund lässt die Tafel stärker hervortreten. |
| **Tönung** | Farbe und Stärke einer Einfärbung, z. B. um ein Foto wärmer oder kühler wirken zu lassen. |

Die Zeile **🎚️ Master** wirkt mit Helligkeit und Tönung auf **alles außer der Schrift** – Hintergrund, Tafel, Rahmen und Leisten zusammen. Damit lässt sich das ganze Bild schnell an die Helligkeit im Raum anpassen, ohne dass die Schrift schlechter lesbar wird.

**Nahtlose Textur:** Gleicht beim Kacheln Helligkeit und Übergänge an den Kachelrändern an, damit keine harten Kanten sichtbar sind.

#### Tafel

| Einstellung | Funktion |
|---|---|
| **Tafel-Stil** | 🌲 *Fichte Nordisch (hell)* mit dunkler Schrift, 🪵 *Dunkle Eiche / Nussbaum* mit heller Schrift oder ⬛ *Modern dunkel* ohne Holz. |
| **Tafel-Deckkraft** | Macht die Tafel durchscheinend, sodass der Hintergrund durchschimmert. Bei 0 % wird nur die Schrift gezeichnet. |
| **Rand & Leisten** | Aussehen von Rahmen und Einschubleisten zwischen den Zeilen (siehe unten). |
| **Tafel-Größe** | Vergrößert/verkleinert die ganze Tafel. Das Seitenverhältnis bleibt dabei erhalten. |
| **Breite / Höhe** | Ändern Breite und Höhe getrennt und damit das **Seitenverhältnis** (z. B. eine schmale, hohe Tafel für den Bildrand). Daneben wird das aktuelle Verhältnis angezeigt; **↺ 16:9** setzt beides zurück. Bei niedriger Tafel wird die Schrift automatisch verkleinert, damit sie in die Zeilen passt. |
| **Pos. X / Pos. Y** | Position der Tafel im Bild (0 % = links/oben, 50 % = Mitte, 100 % = rechts/unten). |
| **Strophen** | Schriftgröße der Strophen-Angabe. |
| **Präfix „Str.“** | Schreibt `Str.` vor die Strophen. Ohne Haken erscheinen nur die eingetragenen Zahlen/Texte. |

**Rand & Leisten** bietet vier Varianten:

| Variante | Ergebnis |
|---|---|
| **Stil-Standard** | Passende Farben zum gewählten Tafel-Stil. |
| **Eigene Farben** | *Außenrand* und *Zierlinie & Leisten* frei wählbar. |
| **Aus Holzfarbe (auto)** | Farben werden automatisch aus der (getönten) Holzfarbe der Tafel abgeleitet. |
| **Holz-Textur** | Der Rahmen besteht aus der Holz-Textur – wie ein echter Holzrahmen aus vier Leisten mit schrägen Ecken. Die Fasern laufen immer **der Länge nach** entlang der Leiste, auch wenn das Foto eine senkrechte Maserung hat. Mit der Farbe *Außenrand* und dem Regler **Rand-Tönung** lässt sich der Rahmen einfärben, ohne dass die Maserung verloren geht. |

#### Schrift & Einschub-Karten

| Einstellung | Funktion |
|---|---|
| **Text-Darstellung** | ✏️ *Direkt auf der Tafel*, 🃏 *Einschub-Karten (ganze Nummer)* oder 🔢 *Einschub-Karten (je Ziffer)* – wie die einzelnen Zahlenkarten einer klassischen Liedtafel. |
| **Kartenfarbe** | Farbe der Einschub-Karten. |
| **Kartenhöhe** | Höhe der Karten im Verhältnis zur Zeile. |
| **Ziffern-Abstand** | Abstand zwischen den einzelnen Ziffern-Karten. |
| **Leiste über der ersten Reihe** | Zeichnet eine zusätzliche Einschubleiste oberhalb der ersten Reihe, sodass auch dort die Karten zwischen zwei Leisten hängen. Abschalten, wenn die Tafel oben ohne Leiste beginnen soll. |
| **Eigene Schriftfarbe** | Eigene Farben für Liednummer und Strophen. Ohne Haken wählt die App automatisch eine gut lesbare Farbe passend zur Tafel. |

### ⚙️ Einstellungen (ATEM, Tally, Sicherung, Updates)

<img src="docs/screenshots/app-erweitert.png" alt="Einstellungen">

| Einstellung | Funktion |
|---|---|
| **ATEM IP-Adresse** | Netzwerkadresse des Mischers (zu finden in *ATEM Setup* bzw. *ATEM Software Control*). Der Computer muss im selben Netzwerk sein. |
| **Auflösung** | Größe des erzeugten Bildes: 1080p (1920×1080) oder 720p (1280×720). Muss zum Videoformat des Mischers passen. |
| **Media Pool Slot** | Speicherplatz im Media Pool des ATEM (1–40), in den das Bild geladen wird. **Ein dort vorhandenes Bild wird überschrieben.** |
| **Ziel Media Player** | Media Player, dem das Bild nach dem Hochladen zugewiesen wird. |
| **Tally-Licht-Website aktivieren** | Startet die Website mit dem Tally-Licht (siehe [Tally-Licht](#tally-licht-über-die-website)). Darunter stehen Zustand und die Adressen für Handy/Tablet. |
| **Port** | Netzwerk-Port der Tally-Website (Standard 8090). Nur ändern, wenn der Port schon belegt ist. |
| **Im Browser öffnen** | Öffnet die Tally-Website auf diesem Computer. |
| **Adressen (anklickbar)** | Ein Klick auf eine Adresse zeigt sie als QR-Code zum Scannen mit Handy/Tablet. |
| **Exportieren / Importieren** | Sicherung aller Einstellungen (siehe [Export & Import](#export--import)). |
| **Nach Updates suchen** | Prüft, ob es eine neuere Version gibt (siehe [Updates](#updates)). |

---

## Ausgabe

### In ATEM Media Player laden

Ein Klick auf **In ATEM Media Player laden**

1. verbindet sich mit dem Mischer unter der eingetragenen IP-Adresse,
2. lädt das Bild in den gewählten **Media Pool Slot** und
3. weist es dem gewählten **Media Player** zu.

Unter den Schaltflächen steht, ob es geklappt hat. Ist der Mischer nach etwa 8 Sekunden nicht erreichbar, erscheint eine Fehlermeldung – dann IP-Adresse und Netzwerkverbindung prüfen.

### Als PNG speichern

Speichert die Tafel in der eingestellten Auflösung als Bilddatei `Liedertafel_JJJJ-MM-TT.png`, z. B. für Beamer-Software, Präsentationen oder als Vorlage.

### Liedtafel-Fenster

Siehe [📺 Liedtafel-Fenster](#-liedtafel-fenster): randloses Vollbild der Tafel, z. B. für einen TV im Raum – damit geht es auch **ganz ohne ATEM**. Schließen mit **Esc**, **Doppelklick** oder dem Haken; war es beim Beenden offen, öffnet es sich beim nächsten Start wieder.

### Key-Ausgabe für den Livestream (🔑 Key-Ausgabe)

Die Key-Ausgabe zeigt **nur die Einblendungen – nie die Liedtafel**. Sie ist dafür da, Bauchbinden, Ticker, Timer, Logos, Nachrichten und Bilder im ATEM oder in OBS über das Kamerabild des Livestreams zu legen.

| Einstellung | Funktion |
|---|---|
| **Hintergrundfarbe** | *Schwarz*, *Chroma-Grün* (`#00F900`), *Chroma-Blau*, eine *eigene Farbe* oder *Transparent* (nur für die Browser-Quelle sinnvoll; im Fenster erscheint dann Schwarz). |
| **🟩 Key auf Chroma-Grün** | Setzt den Hintergrund der Key-Ausgabe mit einem Klick auf Chroma-Grün `#00F900`. Der Knopf leuchtet grün, solange Chroma-Grün aktiv ist. |
| **…stellt auch den ATEM ein** + Upstream-Key | Mit Haken stellt derselbe Klick am ATEM (IP aus ⚙️ Einstellungen) den gewählten **Upstream-Key** auf **Chroma** mit der Key-Farbe `#00F900` – beim ATEM Mini über den Advanced Chroma Key, bei älteren Modellen über den Farbton des klassischen Chroma-Keys. **Unverändert bleiben** die Fill-Quelle (HDMI-Eingang), Toleranzen/Kanten und ob der Key auf Sendung ist. Ist der ATEM nicht erreichbar, wird nur der Hintergrund umgestellt und eine Meldung angezeigt. |
| **Vollbild-Hintergrundbild** | Ein Bild aus 🖼️ Bilder, das die **ganze Fläche** füllt und unter allen anderen Ebenen liegt – z. B. als Hintergrund, auf den gekeyt wird. |
| **Fill** + Monitor | Randloses Vollbild-Fenster mit den Einblendungen in Farbe. |
| **Key** + Monitor | Zweites Fenster mit der **Maske**: alles Sichtbare weiß, alles Transparente schwarz, halbtransparente Stellen grau. |
| **Grafik-Webserver** + Port | Stellt die Einblendungen als Webseite bereit (Standard-Port 8091), mit `?mode=key` als Maske und mit `?mode=tafel` die Liedtafel. Ein Klick auf eine Adresse zeigt sie als QR-Code. |

**Welche Variante passt?**

- **Zwei HDMI-Ausgänge am Rechner:** Fill und Key auf je einen Ausgang legen, beide in den ATEM führen und im **Downstream-Keyer** als *Fill* und *Key* wählen (Linear-Key). Ergebnis: saubere Kanten und Transparenz.
- **Ein Ausgang:** **🟩 Key auf Chroma-Grün** klicken – das setzt den Hintergrund auf `#00F900` und (mit Haken) gleich den Upstream-Key des ATEM auf Chroma mit dieser Farbe. Danach am ATEM nur noch den Key auf Sendung nehmen und bei Bedarf Toleranz/Kanten feinjustieren.
- **OBS, vMix & Co.:** Webserver einschalten und die Adresse als **Browser-Quelle** mit 1920×1080 hinzufügen. Mit Hintergrund *Transparent* ist die Grafik sofort freigestellt. Für ein Key-Signal `?mode=key` an die Adresse hängen.

Fenster schließen mit **Esc**, **Doppelklick** oder dem Haken. War ein Fenster beim Beenden offen, öffnet es sich beim nächsten Start wieder.

---

## Live-Grafiken

Alle Grafiken werden auf einer 1920×1080-Fläche gestaltet und passen sich jeder Ausgabegröße an. Sie erscheinen immer auf der [Key-Ausgabe](#key-ausgabe-für-den-livestream-key-ausgabe) und – wenn unter *Liedtafel-Fenster* angehakt – zusätzlich auf der Liedtafel. Was eingeblendet ist, sieht man rechts in der Vorschau **🔑 Einblendungen**, an den roten Punkten im Menü und in der Leiste unter der Vorschau. Eingeblendetes wird **nicht** gespeichert: Nach einem Neustart ist nichts überraschend auf Sendung – außer Liedtafel und Logos, die man meist dauerhaft zeigt.

### 📛 Bauchbinden

Liste mit zwei Zeilen je Eintrag (z. B. *Name* und *Funktion*). **▶ Einblenden** zeigt einen Eintrag, ein Klick auf einen anderen Eintrag wechselt direkt; **■ Ausblenden** nimmt ihn weg. Mit ▲▼ wird sortiert. Änderungen am Text erscheinen sofort, auch während der Eintrag eingeblendet ist.

| Einstellung | Funktion |
|---|---|
| **Position** | Links, Mitte oder rechts. |
| **Abstand unten** | Höhe über dem unteren Bildrand. |
| **Automatisch ausblenden nach … Sekunden** | Mit Haken blendet sich jede Bauchbinde nach der eingestellten Zeit (Standard 8 s) selbst aus. Oben rechts läuft solange „⏱ blendet aus in … s“ mit. Wird die Zeit geändert oder der Haken entfernt, gilt das auch für die gerade stehende Bauchbinde. |
| **auch Lied-Bauchbinden** | Ohne diesen Haken bleiben Lied-Bauchbinden (📛 in der Liederliste) stehen, bis man sie ausblendet – praktisch, wenn der Liedtitel das ganze Lied über sichtbar sein soll. |
| **Vorlage für Lieder** | Text für den 📛-Knopf der Liederliste mit den Platzhaltern `{nr}`, `{titel}` und `{str}`. Durch „·“ getrennte Teile mit leerem Platzhalter fallen weg; ist Zeile 1 leer (kein Titel), rutscht Zeile 2 nach oben. Standard: Zeile 1 `{titel}`, Zeile 2 `Lied {nr} · Strophe {str}`. |

### 📜 Ticker

Meldungen, die als **Laufschrift** durchlaufen oder **nacheinander** eingeblendet werden. Über den Haken je Meldung lässt sich eine Meldung vorübergehend herausnehmen. Einstellbar sind Titel-Feld (z. B. „Aktuell“), Position oben/unten, Geschwindigkeit, Wechselzeit und Trennzeichen.

### ⏱️ Timer

| Art | Verhalten |
|---|---|
| **Countdown** | Läuft von der eingestellten Zeit auf 0 – mit **Start**, **Pause** und **Zurücksetzen**. |
| **Stoppuhr** | Zählt hoch. |
| **Countdown bis Uhrzeit** | Läuft bis zur Zielzeit, z. B. „Der Gottesdienst beginnt in 4:59“ bis 10:00 Uhr. |
| **Uhrzeit** | Aktuelle Uhrzeit, wahlweise mit Sekunden. |

Dazu Beschriftung, **Text bei 0** (z. B. „Es geht los!“), **Warnfarbe** in den letzten Sekunden, Position und Größe (den Stil gibt es unter [🎨 Design](#-design)). Der Timer läuft in allen Ausgaben selbstständig weiter und gleicht die Uhr ab – auch eine Browser-Quelle auf einem anderen Rechner mit falsch gehender Uhr zeigt die richtige Zeit. Ein laufender Timer übersteht auch einen Neustart der App.

**Automatik** (unten auf der Timer-Seite):

| Option | Wirkung |
|---|---|
| **Beim Einblenden automatisch starten** | **▶ Einblenden** startet Countdown bzw. Stoppuhr gleich mit. Ein pausierter Timer läuft weiter, ein abgelaufener Countdown beginnt von vorne. |
| **Beim Start automatisch einblenden** | **▶ Start** blendet den Timer zugleich ein. |
| **Nach Ablauf ausblenden, nach … Sekunden** | Ein Countdown (oder „bis Uhrzeit“) wird nach Ablauf und der eingestellten Wartezeit von selbst ausgeblendet – so bleibt z. B. der „Text bei 0“ noch kurz stehen. Bei 0 Sekunden sofort. |

### 🔰 Logos

Beliebig viele Logos mit **Position** (Ecken, Kanten, Mitte), **Größe** und **Deckkraft**. Logos bleiben eingeblendet, bis man sie ausschaltet – auch über einen Neustart hinweg. Am besten eignen sich PNG mit transparentem Hintergrund oder SVG.

### 💬 Nachrichten

Größere Textkarten mit Überschrift und Text (Zeilenumbrüche werden übernommen), z. B. Ankündigungen, Bibelvers oder Kollektenzweck. Position, Schriftgröße und Breite sind einstellbar.

### 🖼️ Bilder

Die Bild-Bibliothek der App: PNG, JPG, GIF, WebP und SVG. Ein Bild lässt sich **als Vollbild** (füllen oder ganz zeigen) oder **im Fenster** mit Position und Breite einblenden. Dieselben Bilder stehen auch für Logos, die Logos in Bauchbinde, Ticker und Nachricht und das Vollbild-Hintergrundbild zur Wahl.

### 🎨 Design

| Bereich | Möglichkeiten |
|---|---|
| **Vorlagen** | Eingebaut: *Standard (Blau)*, *Kirche (Bordeaux & Gold)*, *Hell & schlicht*, *Minimal (nur Text)*. Das aktuelle Design lässt sich unter eigenem Namen speichern, als Datei exportieren und auf einem anderen Rechner importieren. |
| **Schrift** | Haupt- und zweite Schrift (für Zeile 2, Ticker, Texte) und Schriftstärke. **Schriftdateien (TTF, OTF, WOFF, WOFF2) importieren** – sie stehen danach in allen Schriftfeldern zur Wahl, auch für die Liedtafel, und reisen in der Sicherung mit. **Installierte Schriften laden** füllt die Auswahl mit allen Schriften des Rechners. |
| **Farben & Form** | Akzentfarbe, Box-Farbe und -Deckkraft, Textfarben, Ecken-Rundung, Größe aller Grafiken, Sicherheitsabstand zum Rand, Schatten. Gilt für alle Einblendungen, die keine eigenen Farben haben. |
| **Animation** | Standard-Animation (hereingleiten, überblenden, wischen, ohne) und deren Dauer. |
| **Einblendungen** | Je ein aufklappbarer Bereich für 📛 Bauchbinden, 📜 Ticker, ⏱️ Timer, 💬 Nachrichten und 🖼️ Bilder – jeweils mit **Stil**, eigener **Animation** (oder „wie oben“), bei Bauchbinde, Ticker und Nachricht einem **Logo**, und dem Haken **Eigene Farben & Schrift**: Akzent, Box, Deckkraft, Textfarben und Schrift nur für diese Art. Wer eine dieser Farben ändert, hakt „Eigene Farben“ damit automatisch an. |

Stile je Einblendungsart:

| Art | Stile |
|---|---|
| 📛 Bauchbinde | Box mit Farbkante, nur Box, zweifarbig, unterstrichen, nur Text, **✨ festlich (Sechseck)** |
| 📜 Ticker | Box mit Farbfeld, nur Box, Box mit Farbkante, schwebend (abgerundet, mit Randabstand), nur Text, **✨ festlich** |
| ⏱️ Timer | Box mit Farbkante, nur Box, zweifarbig (Beschriftung auf Akzentfarbe), unterstrichen, nur Text, **✨ festlich (Sechseck mit Uhr)** |
| 💬 Nachricht | Box mit Farbkante, nur Box, zweifarbig (Überschrift auf Akzentfarbe), unterstrichen, nur Text, **✨ festlich** |
| 🖼️ Bild im Fenster | ohne Rahmen, abgerundet mit Schatten, Rahmen in Akzentfarbe (Vollbilder bleiben randlos) |

Die eingebauten Vorlagen setzen auch die Stile aller Einblendungen passend; eigene Vorlagen und Design-Dateien speichern alles mit.

In jeder Bauchbinde (und in Nachrichten) lässt sich ein Teil mit `*Sternchen*` **hervorheben** – z. B. `O du fröhliche - *EG 44, 1-3*`. Er erscheint in der Akzent- bzw. Hervorhebungsfarbe.

#### ✨ Festlicher Stil & Jahreszeiten

Nachgebaut nach den After-Effects-Bauchbinden der Weihnachtsgottesdienste – Maße, Farben, Schrift und Animation sind am Original gemessen:

- **Aussehen:** Sechseck mit Sternenhimmel und leuchtendem Symbol, darüber ein halbtransparenter heller Balken mit Pfeilspitze (Zeile 1, z. B. Name), darunter ein dunkler Sternen-Balken (Zeile 2, fett und leuchtend). Schrift *Calibri*, Großbuchstaben.
- **Animation:** Das Sechseck klappt aus einer schmalen Raute auf, der helle und danach der dunkle Balken gleiten mit Bewegungsunschärfe unter dem Sechseck hervor, Zeile 1 steigt von unten in den Balken, Zeile 2 erscheint Buchstabe für Buchstabe (immer in rund 0,65 s, egal wie lang). Ausblenden läuft rückwärts. Die Sterne funkeln dabei ständig.
- **Spiegeln:** Im Bereich **✨ Festlicher Stil** → *Spiegeln*. *Automatisch* (Standard) spiegelt, wenn die Einblendung rechts steht: das Sechseck sitzt dann außen rechts, die Pfeile zeigen nach links und die Balken gleiten nach links heraus. Das gilt für Bauchbinden mit Position *rechts* und für den Timer in einer rechten Ecke. *Nie* lässt das Sechseck immer links, *Immer* spiegelt alles, auch Nachricht und Ticker. Die Jahreszeit-Vorlagen ändern diese Wahl nicht.
- **Jahreszeiten:** Unter **Vorlage** gibt es 🎄 *Weihnachten (Sternenhimmel)* – die Originalwerte –, 🕯️ *Advent* (violett, Schnee), 🐣 *Ostern* (grün, Blüten), 🕊️ *Pfingsten* (rot, Funken), 🌾 *Erntedank* (braun, fallende Blätter) und ☀️ *Sommer* (blau, Funken). Sie setzen Farben, Effekt und den Stil aller Einblendungen.
- **Eigene Jahreszeit:** Im Bereich **✨ Festlicher Stil** lassen sich dunkle Fläche, Nebel, heller Balken (Farbe & Deckkraft), Textfarben, Hervorhebung, Schriften, Effekt (Sterne, Schnee, Funken, Blätter, Blüten, keiner) und dessen Farbe einstellen – oder statt des Himmels ein **eigenes Hintergrundbild** aus der Bibliothek. Danach oben unter einem Namen (z. B. „Ostern 2027“) speichern.
- **Symbole:** Jede Bauchbinde hat eine Symbol-Auswahl: Noten, Pfarrer, Person, Bibel, Liste (Abkündigungen), Opferkasten, Kirche, Kreuz, Taube, Kerze, Stern, Herz, Mikrofon, Uhr, Sonne, Ähre – oder ein eigenes Bild aus der Bibliothek (z. B. das Gemeinde-Logo als SVG). *Standard* nimmt das „Logo in der Bauchbinde“ aus dem Design. Lied-Bauchbinden (📛 in der Liederliste) bekommen das Symbol aus der Lied-Vorlage (Standard: Noten).
- **Wie im Original:** Zeile 1 = wer (z. B. `Sing-Team`, `Matthias Baral`), Zeile 2 = was, mit Hervorhebung (z. B. `Schriftlesung: *Lukas 2, 1-7*`). Für Lieder z. B. Vorlage Zeile 1 `Sing-Team`, Zeile 2 `{titel} · *EG {nr}, {str}*`.

---

## Tally-Licht über die Website

Kameraleute müssen wissen, ob ihre Kamera gerade **auf Sendung** ist. Die Liedertafel liest dafür das Tally-Signal des ATEM-Mischers mit und stellt es als Website im lokalen Netzwerk bereit. Jedes Handy, Tablet oder jeder Laptop mit Browser wird so zum Tally-Licht – ohne zusätzliche Hardware oder App.

| Übersicht (Handy) | Vollbild eines Eingangs |
|:---:|:---:|
| <img src="docs/screenshots/tally-uebersicht.png" alt="Tally-Übersicht aller Eingänge" width="260"> | <img src="docs/screenshots/tally-vollbild.png" alt="Tally-Vollbild: Eingang auf Sendung" width="480"> |

### Einrichten

1. Unter **⚙️ Einstellungen** die **ATEM IP-Adresse** eintragen (dieselbe wie für den Upload).
2. Haken bei **🔴 Tally-Licht-Website aktivieren** setzen.
3. Auf eine der angezeigten Adressen (z. B. `http://192.168.1.50:8090/`) **klicken** – es erscheint ein **QR-Code**. Mit der Kamera-App des Handys/Tablets scannen, fertig. Alternativ die Adresse abtippen oder mit **📋 Adresse kopieren** weitergeben. Das Gerät muss im **selben Netzwerk/WLAN** sein wie der Computer.

<p align="center"><img src="docs/screenshots/tally-qr.png" alt="QR-Code zum Öffnen der Tally-Website" width="300"></p>

Die Statuszeile zeigt, ob der ATEM verbunden ist, wie viele Eingänge erkannt wurden und wie viele Geräte gerade zuschauen. Werden mehrere Adressen angezeigt (z. B. LAN und WLAN), ist die richtige die aus dem Netz, in dem auch Handy/Tablet hängen – meist die mit `192.168.…`.

> **Windows-Firewall:** Beim ersten Einschalten fragt Windows evtl., ob die Liedertafel im Netzwerk erreichbar sein darf. Für **private Netzwerke** zulassen, sonst können andere Geräte die Seite nicht öffnen.

### Bedienung der Website

- Die **Übersicht** zeigt alle Eingänge des Mischers mit ihren Namen aus dem ATEM: **rot = Programm** (auf Sendung), **grün = Vorschau**, grau = frei. Auch ein Eingang, der per **Key** (Upstream- oder Downstream-Keyer) auf Sendung ist, leuchtet rot. Änderungen erscheinen ohne Verzögerung, ein Neuladen ist nicht nötig.
- **Eingang antippen** → der Eingang füllt den ganzen Bildschirm in seiner Tally-Farbe, mit großem Namen. Ideal, um das Handy an die Kamera zu klemmen.
- **‹ Übersicht** (erscheint nach Antippen des Bildschirms oben links) oder **Esc** führt zurück.
- Die Adresse merkt sich den Eingang (z. B. `…/#/eingang/3`). Als Lesezeichen oder auf dem Startbildschirm gespeichert, öffnet das Gerät direkt diesen Eingang – einmal antippen, dann geht es ins Vollbild.
- **Tipp:** Über *Zum Startbildschirm hinzufügen* läuft die Seite wie eine App ohne Browserleisten.

### Bildschirm bleibt an

Solange ein Eingang im Vollbild angezeigt wird, verhindert die Seite, dass der Bildschirm des Geräts ausgeht oder sperrt. Dafür nutzt sie die *Wake-Lock*-Funktion des Browsers, und wo diese im lokalen Netz nicht verfügbar ist, ein stummes Video in Endlosschleife, das verdeckt hinter der Tally-Farbe läuft – während ein sichtbares Video läuft, schalten Handys und Tablets den Bildschirm nicht ab. Zurück in der Übersicht darf der Bildschirm wieder ausgehen.

> Das Gerät sollte dabei am Ladekabel hängen. Energiesparmodi mancher Hersteller können das Wachhalten trotzdem unterbinden – dann in den Geräte-Einstellungen die automatische Bildschirmsperre verlängern.

### Sicherheit im Betrieb

- Ist der **ATEM nicht verbunden** oder die **Liedertafel beendet**, zeigt die Seite statt Rot/Grün ein graues Streifenmuster mit Hinweis. So bleibt nie ein veraltetes „Auf Sendung“ stehen.
- Die Website kann am Mischer **nichts verändern** – sie zeigt nur an.
- Sie ist nur im lokalen Netzwerk erreichbar und läuft nur, solange die Liedertafel geöffnet und der Haken gesetzt ist.

---

## Export & Import

Unter **⚙️ Einstellungen → Sicherung** lässt sich der komplette Stand sichern und wiederherstellen.

### Exportieren

**📤 Exportieren** speichert eine Datei `Liedertafel-Einstellungen_JJJJ-MM-TT.json` mit:

| Inhalt | Enthalten |
|---|---|
| Alle Design-Einstellungen (Stil, Farben, Regler, Größe, Position, Schrift …) | ✔ |
| ATEM-Einstellungen (IP, Auflösung, Slot, Media Player) | ✔ |
| Tally-Licht-Website an/aus und Port | ✔ |
| Liederliste mit Nummern, Farben, Titeln und Strophen, Liedverzeichnis | ✔ |
| Hintergrundbild und Holz-Textur (direkt in der Datei eingebettet) | ✔ |
| Grafiken: Bauchbinden, Ticker-Meldungen, Nachrichten, Logos, Timer, eigene Design-Vorlagen, alle Grafik-Einstellungen | ✔ |
| Bild-Bibliothek und importierte Schriften (eingebettet) | ✔ |
| Grafik-Webserver an/aus und Port, Auswahl „auch auf der Liedtafel“ | ✔ |
| Liedtafel-, Fill- und Key-Fenster an/aus und gewählte Monitore | ✘ – gehört zum jeweiligen Rechner |

Die Datei ist damit **in sich vollständig**: Sie kann auf einen anderen Computer kopiert werden, ohne die Bilder separat mitzunehmen.

### Importieren

**📥 Importieren** lädt eine solche Datei und übernimmt alles daraus sofort.

- Teile, die in der Datei fehlen, bleiben unverändert.
- Ältere Sicherungen funktionieren auch mit neueren Versionen der App. Neue Einstellungen erhalten dann ihren Standardwert. (Sicherungen ab dieser Version haben Format-Version 2; ältere Apps lehnen sie mit einem Hinweis ab.)
- Die Datei wird vor dem Übernehmen geprüft. Ist sie keine Liedtafel-Sicherung, beschädigt oder stammt aus einer neueren App-Version, erscheint eine Fehlermeldung und **nichts** wird verändert.
- Sehr große Bilder können evtl. nicht dauerhaft gespeichert werden. Die App weist dann darauf hin; das Bild bleibt bis zum Beenden aktiv. In dem Fall ein kleineres Bild verwenden (ein paar MB reichen völlig).

### Wofür ist das nützlich?

- **Sicherung**, bevor man etwas ausprobiert.
- **Umzug** auf einen neuen Computer oder einen zweiten Rechner (z. B. Ersatzlaptop).
- **Vorlagen** für verschiedene Anlässe, z. B. *Gottesdienst*, *Weihnachten*, *Jugendgottesdienst* – jeweils mit eigenem Hintergrund und Design. Vor dem Gottesdienst die passende Datei importieren und nur noch die Lieder anpassen.
- **Weitergeben** eines gelungenen Designs an andere Gemeinden.

---

## Updates

Etwa drei Sekunden nach dem Start fragt die App bei GitHub nach, ob es eine neuere Version gibt. Wenn ja, erscheint unten rechts ein Hinweis:

| Schaltfläche | Funktion |
|---|---|
| **⬇️ Herunterladen** | Öffnet den Download der passenden Datei im Browser (Installer bzw. portable Version, je nachdem, was gerade läuft). |
| **Was ist neu?** | Zeigt die Änderungen der neuen Version. |
| **Später** | Blendet den Hinweis bis zum nächsten Start aus. |
| **Version überspringen** | Erinnert an diese Version nicht mehr – erst wieder an die nächste. |

Unter **⚙️ Einstellungen** steht die installierte Version, und **🔄 Nach Updates suchen** prüft jederzeit von Hand. Installiert wird nichts automatisch. Ohne Internet startet die App ganz normal.

---

## Wo werden die Daten gespeichert?

Einstellungen, Liederliste und Bilder liegen lokal im Benutzerprofil des Computers; Bild-Bibliothek und importierte Schriften im Ordner `assets` des App-Datenordners (Windows: `%APPDATA%\Liedertafel\assets`). Es werden keine Daten an fremde Server geschickt – die einzige Verbindung ins Internet ist die Abfrage nach Updates bei GitHub. Tally-Website und Grafik-Webserver sind nur im lokalen Netzwerk erreichbar, nur lesend und nur, wenn sie eingeschaltet sind. Zur Sicherung empfiehlt sich gelegentlich ein [Export](#exportieren).

---

## Für Entwickler

Die App ist mit [Electron](https://www.electronjs.org/) gebaut; der ATEM-Upload nutzt [atem-connection](https://github.com/nrkno/sofie-atem-connection).

```bash
npm install          # Abhängigkeiten installieren
npm start            # App im Entwicklungsmodus starten

npm run dist:win     # Windows: Installer + portable EXE  -> dist/
npm run dist:mac     # macOS: dmg (nur auf einem Mac)
npm run dist:linux   # Linux: deb + rpm
```

### Code-Signatur (Windows)

Der Release-Workflow signiert die Windows-EXEs, wenn diese **Repository-Secrets** gesetzt sind
(GitHub → Settings → Secrets and variables → Actions):

| Secret | Inhalt |
|---|---|
| `WIN_CSC_LINK` | das `.pfx`-Zertifikat als Base64 |
| `WIN_CSC_KEY_PASSWORD` | Passwort der `.pfx` |

Fehlen sie, wird unsigniert gebaut (mit Warnung im Workflow). Der private Schlüssel gehört **nie** ins Repo – nur das öffentliche `certs/Liedertafel-CodeSigning.cer`.
Lokal signiert `npm run dist:win` genauso, wenn die beiden Variablen in der Umgebung gesetzt sind.

### Tests

```bash
npm test             # Unit-Tests: Logik ohne Oberfläche (Node, wenige Sekunden)
npm run test:render  # Render-Tests: Tafel, Tally-Website und Grafik-Ausgabe in Electron
npm run test:all     # beides nacheinander
```

- **Unit-Tests** (`test/unit/`, Node-Test-Runner, keine zusätzlichen Pakete): Versionsvergleich, Download-Auswahl und Bewertung von Releases (Pre-Releases werden nie angeboten) der Update-Prüfung, Prüfung von Sicherungsdateien beim Import, Migration alter Einstellungen, Tafel-Geometrie (Größe, Seitenverhältnis, Zeilen), Farb- und Zahlen-Hilfen, Zerlegung für Ziffern-Karten, Tally (Auswertung des ATEM-Zustands, Webserver mit Live-Updates, Sperre gegen Dateizugriffe, Start/Stopp des Dienstes), Grafiken (Timer-Logik inkl. Automatik, Programm-Zustand, Lied-Vorlagen, Liedverzeichnis-CSV, Asset-Speicher, Grafik-Webserver), Chroma-Key am ATEM (Farbumrechnung, Befehle an einen simulierten ATEM), festlicher Stil (Hervorhebungen, Symbole, Zeitablauf, Symbol-Auswahl).
- **Render-Tests** (`test/render/`): laufen in einem unsichtbaren Electron-Fenster mit echtem Canvas, z. B. ob die Leiste über der ersten Reihe an-/abschaltbar ist, ob sich der Holz-Textur-Rahmen einfärben lässt, ob Fotos mit senkrechter Maserung für den Rahmen gedreht werden und ob Breite/Höhe den freien Platz richtig lassen. Dazu Browser-Tests der Tally-Website mit simuliertem ATEM: Farben, Live-Umschalten, Vollbild, gemerkte Adresse, Wach-halten-Video (läuft und ist groß genug) und Verhalten bei Verbindungsabbruch. Außerdem Browser-Tests der Grafik-Ausgabe über den echten Webserver: Bauchbinde, Ticker, Timer mit Uhrabgleich, Logos, Chroma-Hintergrund, Key-Modus, Trennung von Key-Ausgabe (nie Tafel) und Liedtafel (nur freigegebene Einblendungen), Design je Einblendungsart und festlicher Stil (Schreibmaschine, Hervorhebung, Symbol, eigene Ausblend-Animation).

GitHub Actions führt beide bei jedem Push aus (`.github/workflows/test.yml`).

**Release veröffentlichen:** Einen Versions-Tag pushen – GitHub Actions baut dann alle Plattformen und hängt die Dateien an ein neues Release:

```bash
git tag v0.2.0
git push origin v0.2.0
```

Tags mit Bindestrich (z. B. `v1.0.0-beta.1`) werden als Pre-Release veröffentlicht und nicht als Update angeboten.

**Pre-Release je Branch:** Jeder Push auf einen anderen Branch als `main` baut nach grünen Tests automatisch ein Pre-Release zum Ausprobieren – ohne eigenen Tag. Für `feature/graphics` heißt es z. B. *Liedertafel Pre-Release 1.0.6-feature-graphics.42* (nächste Patch-Version + Branch + Build-Nummer) mit dem Tag `prerelease-feature-graphics`. Ein neuer Push auf denselben Branch **ersetzt** es, es sammeln sich also keine alten Test-Builds an. Von Hand: *Actions → Release → Run workflow*, Branch wählen und das Tag-Feld leer lassen.

Pre-Releases werden **nie als Update angezeigt**: Sie sind auf GitHub nicht als „Latest“ markiert, die App fragt nur das neueste stabile Release ab und ignoriert Pre-Releases, Entwürfe und Tags ohne reine Versionsnummer zusätzlich selbst. Wer ein Pre-Release installiert hat, bekommt dagegen das nächste stabile Release ganz normal angeboten.

### Projektaufbau

```
main.js                      Hauptprozess: Fenster, IPC
src/main/                    ATEM-Upload, Chroma-Key am ATEM, Monitore, Update-Prüfung
src/main/tally/              Tally: ATEM-Verbindung (nur lesend), Webserver mit Live-Updates
src/main/graphics/           Grafik-Zustand, Liedtafel-/Fill-/Key-Fenster, Webserver der Browser-Quelle
src/main/assets/             Bild-/Schrift-Bibliothek im App-Datenordner, Protokoll lt-asset://
src/graphics/                Grafik-Ausgabe (HTML/CSS): Fenster, Browser-Quelle und Vorschau; festive.js = festlicher Stil (Sechseck, Sternenhimmel, Symbole)
src/tally-web/               Tally-Website (läuft im Browser von Handy/Tablet)
src/renderer/index.html      Oberfläche
src/renderer/js/             Navigation, Einstellungen, Liederliste, Ausgaben, Export/Import, Updates
src/renderer/js/graphics/    Seiten Bauchbinden, Ticker, Timer, Logos, Nachrichten, Bilder, Design
src/renderer/js/render/      Zeichnen der Tafel (Hintergrund, Holz, Rahmen, Schrift)
src/icons/                   App-Icon
docs/screenshots/            Bilder für diese README
test/unit/                   Unit-Tests (Node)
test/render/                 Render-Tests (Electron)
```

---

## Lizenz

[Apache License 2.0](LICENSE)
