# ⚛️ QUANTEN-COACH (`v1.2`)

**Mobile-First Web-App (PWA) für den Chemieunterricht (SEK 1 & SEK 2)** zum interaktiven Training von Schalenmodell, Elektronenkonfiguration, Orbitalkästchen, Orbitalformen, Quantenzahlen und dem Zusammenhang zwischen Elektronenstruktur, Periodensystem (PSE) und typischer Wertigkeit.

🚀 **Direkt im Browser oder als App starten:**  
👉 **[https://ekerzendorfer.github.io/QUANTENCOACH_MOBILE/](https://ekerzendorfer.github.io/QUANTENCOACH_MOBILE/)**

*100 % kostenlos · keine Registrierung · 100 % offlinefähig · keine KI-API-Kosten · DSGVO-konform (alle Lernstände bleiben ausschließlich lokal am Gerät).*

---

## ✨ Neu in Version `v1.2`

* **Kuratierte 5. Periode (Z = 1–54, ohne f-Elemente):**
  * **14 neue aktive Quiz-Elemente:** Alle 8 Hauptgruppenelemente (`Rb`, `Sr`, `In`, `Sn`, `Sb`, `Te`, `I`, `Xe`) sowie die didaktisch schlüssigen 4d-Elemente (`Y`, `Zr`, `Cd` regulär; `Mo`, `Pd`, `Ag` als erklärbare Ausnahmen in Stufe 3).
  * **Spektakuläre Ausnahmen & Kationen:** Neben `Cr` und `Cu` nun auch **Molybdän** (`[Kr] 5s¹ 4d⁵`), **Silber** (`[Kr] 5s¹ 4d¹⁰`), **Palladium** (`[Kr] 5s⁰ 4d¹⁰` – vollständig leeres 5s-Orbital!) sowie die Kationen **`Ag⁺`** und **`Cd²⁺`**.
  * **Didaktisch saubere Abgrenzung:** Die nicht schulisch herleitbaren 4d-Ausnahmen `Nb`, `Tc`, `Ru` und `Rh` bleiben im 5.-Perioden-Mini-PSE zur lückenlosen Orientierung sichtbar (`quizEnabled: false`), werden aber im Quiz bewusst nicht als Rate-Fallen abgefragt.
  * **Erweitertes Mini-PSE & Codeknacker:** Das Hauptgruppen-Mini-PSE zeigt in Stufe 2/3 die Perioden 1–5; das Nebengruppen-Band schaltet automatisch zwischen 3d-Block (4. Periode) und 4d-Block (5. Periode) um. Der Quantenzahlen-Codeknacker unterstützt nun `n = 1–5`.
* **Verbesserter Aufgaben-Scheduler (Kartenstapel-Prinzip):**
  * **Keine unerwünschten Doppelungen:** Aufgaben werden pro Übungseinheit per Fisher-Yates-Deck **ohne Zurücklegen** gezogen. Richtig und ohne Spickzettel gelöste Aufgaben kehren erst wieder, wenn der gesamte Pool durchgespielt wurde.
  * **Gezielte Fehler-Wiedervorlage mit Abstand:** Nur falsch gelöste oder per Spickzettel unterstützte Aufgaben landen in einer `retryQueue` und erscheinen nach 3–4 anderen Aufgaben erneut zum Festigen.
  * **Element-Abstand & doppelungsfreies Duell:** Im Misch-Modus wird Abstand zwischen denselben Elementen gehalten; das deterministische 15-Aufgaben-Klassen-Duell garantiert 15 unterschiedliche Aufgaben.

---

## 🎯 Didaktischer Stufenaufbau

| Stufe | Zielgruppe | Stoffumfang & Fokus |
| :--- | :--- | :--- |
| **Stufe 1 · SEK 1 Basis** | Unterstufe / Einstieg | Hauptgruppen (Z = 1–20), Bohr'sches Schalenmodell (`K·L·M·N`), 8-Spalten-Mini-PSE & typische Ionenladung / Wertigkeit |
| **Stufe 2 · SEK 2 Basis** | Oberstufe (Kernstoff) | s-, p- und d-Orbitale (bis 5. Periode), Edelgaskern (`[He]` bis `[Kr] 4d¹⁰`), Aufbauprinzip, Hund'sche Regel, Pauli-Prinzip & Wertigkeit (bewusst ohne Aufbau-Ausnahmen) |
| **Stufe 3 · SEK 2 Experte** | Oberstufe / Matura | Quantenzahlen (`n = 1–5`, `l`, `mₗ`, `mₛ`), Aufbau-Ausnahmen (`Cr`, `Cu`, `Mo`, `Pd`, `Ag`) & 9 Übergangsmetall-Kationen (`Fe²⁺`, `Fe³⁺`, `Cu⁺`, `Cu²⁺`, `Zn²⁺`, `Mn²⁺`, `Cr³⁺`, `Ag⁺`, `Cd²⁺`) |

---

## 🧩 Die vier Übungsmodi

1. **Aufbau & Besetzen:**  
   Interaktives Befüllen von Elektronenschalen (Stufe 1) bzw. Valenz-Orbitalkästchen (Stufe 2/3) mit deterministischer Fehlerdiagnose (*Aufbauprinzip*, *Hund'sche Regel*, *Pauli-Prinzip*, *Ausnahmen*, *s-vor-d-Ionisation*) und abschließender Wertigkeits-Brücke.
   * **Schwebende Orbitalform-Vorschau (Stufe 2 & 3):** Über den Umschalter **`👁️ Orbitalform`** oder per *Long-Press* auf ein besetztes Kästchen öffnet sich ein leichtgewichtiges Inline-SVG der jeweiligen Orbitalform (s-Kugel, pₓ/pᵧ/p_z-Hanteln, alle fünf d-Orbitale inkl. d_z²-Äquatorring) samt Wellenfunktions-Phasen und Quantenzahlen.
2. **PSE- & Wertigkeits-Brücke:**  
   Rückwärts-Diagnose: Aus gegebenen Schalen bzw. Valenz-Kästchen wird das gesuchte Element direkt im kontextuellen Mini-PSE angetippt und seine typische Ionenladung / Wertigkeit bestimmt.
3. **Quanten-Code & Fehlersuche:**  
   * *Fehlersuche (Swipe / Tipp + Anti-Rate-Check):* Vorgegebene Besetzungen (inkl. eingeblendetem Mini-PSE in Stufe 1 & 2) als *Richtig* oder *Falsch* bewerten – bei *Falsch* muss der exakte Regelverstoß benannt werden.
   * *Quantenzahlen-Codeknacker (Stufe 3):* Für ein blinkendes Elektron im Orbitalkästchen werden die vier Quantenzahlen (`n`, `l`, `mₗ`, `mₛ`) per Chip-Auswahl bestimmt.
4. **Misch-Modus:**  
   Kombiniert alle Modi der gewählten Stufe abwechslungsreich in einer Einheit.

---

## 🏫 Funktionen für den Unterrichtseinsatz

* **Spielmodi:** *Freies Training*, *90s-Sprint* (mit Combo-Multiplikator) und *3-Leben-Survival*.
* **Serverloses Klassen-Duell (Tab „Duell“):** Ein kurzer Seed-Code (z. B. `Q2-3649`) erzeugt auf allen Smartphones deterministisch exakt dieselben 15 Aufgaben in derselben Reihenfolge – komplett ohne Server, Login oder Raum-Code.
* **Lehrkraft-Preset & Offline-QR-Code (Zahnrad-Menü):** Konfiguriere Stufe, Modus und Fokus (*Alle der Stufe*, *Nur Hauptgruppen*, *Nur d-Block*, *Nur Kationen*) und erzeuge direkt offline einen QR-Code bzw. Direktlink für Arbeitsblätter, Beamer oder Moodle.
* **Schwächen-Tracker & Ränge (Tabs „Schwächen“ & „Ränge“):** Fehlerhafte oder mit Spickzettel gelöste Elemente werden lokal gespeichert und lassen sich per Knopfdruck gezielt nachtrainieren.
* **Mobile-First No-Scroll-Design:** Einhändige Bedienung im Hochformat (`h-dvh`), fixierte Aktionsleiste am unteren Rand, heller Standard-Modus sowie Dark Mode.

---

## 📱 Als App am Smartphone installieren (PWA)

* **Android (Google Chrome):** Live-Link in Chrome öffnen → Menü (**⋮**) → **Zum Startbildschirm hinzufügen** → **Installieren** (nicht *Verknüpfung erstellen*, damit die App im Vollbild ohne Adressleiste läuft).
* **iOS (Safari):** Live-Link in Safari öffnen → Teilen-Symbol → **Zum Home-Bildschirm**.

Nach dem ersten Aufruf funktioniert der **QUANTEN-COACH** vollständig offline.

---

## 🛠️ Technik, Datenbank & lokale Entwicklung

* **Stack:** React, TypeScript, Vite, Tailwind CSS, Inline-SVG, Service Worker (`public/sw.js`), Web App Manifest (`public/manifest.json`).
* **Deterministische Datenbasis:** Alle 54 Elemente (Z = 1–54) und 9 Kationen liegen sauber strukturiert in [`public/elements_db.json`](public/elements_db.json).
* **GitHub-Pages-Deployment:** Relatives Routing (`base: './'` in `vite.config.ts`) und automatischer Build über `.github/workflows/deploy.yml` (Node 22 + `npm install --legacy-peer-deps`).

```bash
# Abhängigkeiten installieren
npm install --legacy-peer-deps

# Lokalen Entwicklungsserver starten
npm run dev

# Produktions-Build erstellen (Ausgabe in ./dist)
npm run build
```

---

## 🔗 Teil der mobilen Chemie-App-Suite

* **[SALZ-COACH](https://ekerzendorfer.github.io/SALZCOACH_MOBILE/)** – Formeln & Nomenklatur anorganischer Salze
* **[QUANTEN-COACH](https://ekerzendorfer.github.io/QUANTENCOACH_MOBILE/)** – Schalen, Orbitale, Quantenzahlen & PSE-Brücke
* Weitere kostenlose Chemie-Lernapps & Materialien: **[CHEMIE_KI_LINKS](https://ekerzendorfer.github.io/CHEMIE_KI_LINKS/)**

---

## 📄 Lizenz & Autor

Entwickelt von **Mag. Erich Kerzendorfer** für den offenen Einsatz im Chemieunterricht.  
Rückmeldungen, Fehlerberichte und didaktische Anregungen sind jederzeit willkommen!
