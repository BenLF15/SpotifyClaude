# SoundWave – persönliches Spotify-Dashboard (eigenständige Kopie von Spotlfy mit neuem Design)


> **SoundWave ist komplett von Spotlfy getrennt.** Eigener Ordner (`soundwave/`), eigene Datenbank, eigene
> Spotify-App, eigener Render-Dienst, eigene Cookies (`sw_session`) und eigener Offline-Speicher. Nichts davon
> greift auf Spotlfy zu, und Änderungen hier verändern Spotlfy nicht.
>
> **Einrichtung in Kurzform**
> 1. Neue Postgres-Datenbank anlegen (Render oder Neon) – **nicht** die von Spotlfy verwenden.
> 2. Unter developer.spotify.com eine **neue** App „SoundWave“ anlegen; Redirect URI:
>    `https://<dein-soundwave-dienst>.onrender.com/auth/callback`.
> 3. Auf Render einen neuen Web Service aus diesem Repo anlegen mit **Root Directory `soundwave`**,
>    Build `npm install`, Start `npm start`, und `DATABASE_URL`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` setzen.
>    (Oder Blueprint `soundwave/render.yaml`.) Der erste registrierte Nutzer wird Admin.
>
> **Design „Mixtape“** – Drückbare Dinge sind Tasten mit hartem Schatten, Flächen liegen flach mit kräftiger
> Kontur. Jede Rubrik hat ihre Farbe (Start gelb, Musik violett, Rückblick koralle, Sammlung mint, Freunde
> himmelblau, Profil pink); Unbounded für Titel und Zahlen, Bricolage Grotesque für Text, Punktraster als Textur.
> Seitenleiste am Desktop, Tasten-Leiste unten am Handy. Alles liegt in `public/assets/soundwave.css`.
>
> **Interaktion (Kassettendeck-Metapher)** – jede Taste hat dieselben Zustände: Ruhe (hoch, Schatten),
> Hover (+1 px, nur Maus), Fokus (3-px-Ring in Rubrik-Farbe), Gedrückt (fährt runter, < 100 ms),
> Ausgewählt (bleibt eingerastet), Deaktiviert (flach, 45 %), Lädt (eingerastet, Streifen, nicht erneut auslösbar).
> Rubrik-Farben blenden beim Wechsel weich über, Touch-Ziele sind mindestens 44 px, Leerzustände zeigen ein
> Kassetten-Zeichen, Android gibt beim Einrasten der Rubrik-Tasten einen kurzen Vibrations-Tick
> (`public/assets/soundwave-ui.js`). „Bewegung reduzieren“ schaltet Animationen und Vibration ab.

Ein selbst gehostetes Statistik-Dashboard für dein Spotify-Konto. Es speichert jeden Play dauerhaft in Postgres und zeigt dir Auswertungen, die Spotify selbst nicht bietet. Auf [Render](https://render.com) läuft alles in **einem einzigen Node-Web-Service** (Build `npm install`, Start `npm start`) mit einer Postgres-Datenbank.

**Features**

- Spotify-Login per **Authorization Code Flow**. Das Refresh-Token liegt in der DB und das Access-Token wird automatisch erneuert.
- **Alle 30 Minuten**: `/me/player/recently-played` abrufen und neue Plays **ohne Duplikate** speichern. Das macht ein Zeitplan in der App selbst, ein separater Cron Job ist nicht nötig.
- **Täglicher Snapshot** der Top-Artists und -Tracks (`short_term`, `medium_term`, `long_term`). Daraus entstehen Rangverlauf und „▲/▼ zur Vorwoche“.
- **Import der „Extended Streaming History“** (JSON) per Drag & Drop im Dashboard oder per Kommandozeile.
- **Dashboard**:
  - Hörminuten pro Tag und Woche
  - Top-Künstler und Top-Songs mit Covern
  - Heatmap nach Uhrzeit und Wochentag
  - Genre-Verteilung (eigene Einordnung in Hauptgenres, unabhängig von Spotify)
  - Entwicklung pro Monat
  - Spotify-Ranking mit Verlauf
  - Verlauf nach Tagen (je 5 Songs, aufklappbar, mit Hör-Aktivität pro Stunde)
- Dunkles, mobilfreundliches Design mit flüssigen Animationen.
- **Darstellung**: Hell, Dunkel, System oder **Jahreszeit** (Farbwelt wechselt zum meteorologischen Jahreszeitenbeginn: Frühling 1. März, Sommer 1. Juni, Herbst 1. September, Winter 1. Dezember). Wird am Konto gespeichert.
- **Navigation in 5 Bereichen**: **Start · Musik · Rückblick · Sammlung · Freunde** – oben als Tab-Leiste (Desktop/Tablet), auf dem Handy als schwebende Insel unten (abgerundete Kapsel mit Abstand zum Rand und Schatten, bis 720 px, Symbole, Zähler für Freundschaftsanfragen, erneutes Tippen springt nach oben, bei Liquid Glass aus Glas; beim Tippen in ein Feld blendet sie aus). **Musik** (früher „Statistik“) hat Unter-Reiter *Playlisten · Top-Listen · Genres · Hörzeiten · Entwicklung* und startet bei den Playlisten, **Rückblick** hat *Rückblick · Verlauf* (startet im Jahresrückblick, der Hörverlauf ist der zweite Unter-Reiter) (der Rückblick ist zusätzlich über eine feste Karte auf der Startseite erreichbar – Tipp öffnet ihn, „▶ Story“ startet die Story direkt; im Dez./Jan. ersetzt sie der große Hinweis oben); nichts wird zwischengespeichert: Wechselt man den Bereich, steht beim Zurückkommen alles wieder am Anfang (erster Unter-Reiter, Zeitraum **Heute**, Ranglisten auf Künstler/4 Wochen, Sammlung beim Schrank, Suche leer, aktueller Rückblick-Jahrgang). Auch nach dem Schließen startet die App in der Übersicht mit allen Leisten am Anfang. **Sammlung** führt direkt in Plattenschrank, Laden und Studio. **Profil** über das Bild oben rechts; der **Admin**-Bereich ist für Admins im Profil verlinkt.
- **Jahresrückblick-Editionen**: Jedes Jahr hat eine eigene Edition – angelehnt an die Ideen bisheriger Jahresrückblicke, aber eigenständig umgesetzt; aufeinanderfolgende Jahre sind nie gleich (Zuordnung `(Jahr − 2016) mod 6`). Jede Edition hat eigene Farben, Schrift, Hintergrundmotive, Übergänge und eine eigene Auswahl/Reihenfolge der Folien:
  - **Duoton** – kräftige diagonale Zweifarb-Flächen, große Versalien; Quiz „Wer war deine Nr. 1?“, Top 5 zum Aufdecken.
  - **Collage** – Karton, Polaroids mit Klebeband, Marker-Schrift; Minuten schätzen, Künstler-Wand, „Welcher Song lief öfter?“.
  - **Aura** – dunkel mit weichen Farbwolken aus den Top-Genres; die Aura folgt dem Finger.
  - **Hörtyp** – Punkt-Raster, knallige Verläufe; Hörtyp-Karte zum Umdrehen (Weltenbummler, Trendscout, Kenner, Superfan + 4 Eigenschaften aus Entdeckerquote, Vielfalt, Nachtanteil, Wiederholungen).
  - **Phasen** – Serifen-Schrift, Wellenlinie; dein Jahr in drei Musik-Phasen (Jan–Apr, Mai–Aug, Sep–Dez), „Auf Dauerschleife“ (meiste Plays an einem Tag).
  - **Arcade** – Neon, Raster-Boden, Scanlines, Monospace, Highscore-Look.
  **Neu 2026 (angelehnt an die Ideen von Spotify Wrapped 2026, eigenständig umgesetzt)**: Edition **Topo** für 2026 (Höhenlinien, Kartenraster, Kartenbeschriftungen); **Kassenbon** (Top-5-Künstler, Top-Song, Top-Genre, Monat für Monat für den Top-Künstler, Summe, Barcode – wird „ausgedruckt“); **Künstler-Sammelkarten** (Top 5 mit Seltenheit von gewöhnlich bis mythisch, Minuten, Plays, Songs, bester Monat, Nachtanteil – antippen zieht die nächste Karte); **Dein Jahr als Buch** (Titel aus Hauptzeit × Entdecker/Stammgast, „Ein {Genre}-Roman in {n} Kapiteln“, Autor = Nutzername); **Hörort** (Nachtdiner, Dusche, Pendlerzug, Roadtrip, Bibliothek, Club um 2 Uhr, Küchenparty, Strandbar – aus Hauptzeit, Wochenendanteil, Sommer, Genre); **Zeitmaschine** (alle Jahre mit Top-Künstler, Genre und Minuten); **Klang-Zwilling** (Kosinus-Ähnlichkeit der Künstler-Minuten mit allen SoundWave-Nutzern; anonym, Name nur bei bestätigten Freunden; drei gemeinsame Künstler); **Hörstatus** mit 6 Typen inkl. Skip-Quote (Zapper ≥ 35 % unter 30 s, Durchhörer ≤ 6 %); **Rückblick-Party** (Ratefrage „Wer hat am meisten gehört?“ + Rangliste mit Freunden); **Hör-Alter** (gewichteter Median des Erscheinungsjahres, ab 30 % Abdeckung; Jahre kommen beim Spotify-Abruf mit bzw. werden im Hintergrund per iTunes nachgeladen, Spalte `tracks.release_year`); **Intro-Track** (erster Song des Jahres).
  **Spannungselemente**: Trommelwirbel vor Nr.-1-Künstler und -Song („Und deine Nr. 1 ist …“, Bild unscharf → Enthüllung mit Lichtblitz und Konfetti), „Mit deinen Minuten hättest du …“ (drei Vergleiche: Flüge FRA–NYC, Titanic, Marathons, „Bohemian Rhapsody“), Rubbellos für den Sound des Jahres (Canvas, ab 50 % freigerubbelt), „Mehr oder weniger als im Vorjahr?“, „Deine Rekorde“ (späteste Nacht nach Mitternacht inkl. Song und Anzahl solcher Nächte, bester Tag, Dauerschleife, Serie); die Lichtflecken pulsieren im Takt der Hörprobe (Web-Audio-Analyse).
  **Farben aus den eigenen Daten**: Jede Folie bekommt eine Grundfarbe – Künstler/Song/erster Song/Dauerschleife aus der Hauptfarbe von Foto bzw. Cover (per Canvas ausgelesen, sonst aus dem Namen abgeleitet), Genres aus den Genre-Farben, Minuten nach der Jahreszeit des stärksten Monats, Rhythmus nach der Hauptzeit (Morgenrot, Tageslicht, Abendrosa, Nachtblau), Serie in Feuertönen, Phasen als Verlauf der Phasen-Künstler; dazu eine kleine Farbverschiebung je Jahr. Die Edition bestimmt, wie kräftig/hell/dunkel daraus die Flächen werden; Farben gleiten weich ineinander (`@property`), die Lichtflecken leuchten in der Akzentfarbe.
  Interaktive Folien halten die Story an, bis man antwortet (Fortschrittsbalken pulsiert); Tippen daneben blättert weiter. Auf Tablets/Touch ist die Story immer Vollbild (auch quer, mit zweispaltigem Layout: Text links, Grafik rechts).
- **Eigenes Profilbild** (Profil → aufs Bild tippen oder „Profilbild ändern“): Es öffnet sich eine Auswahl mit **Foto auswählen**, **Selfie aufnehmen** (nur auf Touch-Geräten, öffnet die Frontkamera), **12 Vorlagen** (Emoji auf Farbverlauf, im Browser gezeichnet und wie ein Foto gespeichert) und – falls ein eigenes Bild gesetzt ist – **Wieder Spotify-Bild verwenden** bzw. **Bild entfernen**. Beim Foto: im runden Ausschnitt verschieben und zoomen (Regler, Mausrad oder zwei Finger), speichern. Der Browser schneidet auf 320 × 320 px zu und verkleinert (WebP, in Safari JPEG; meist < 60 KB). Der Server prüft den echten Dateityp (JPEG/PNG/WebP), speichert das Bild in `account_avatars` (Teil des Backups) und liefert es unter `/avatar/:id?v=…` nur an angemeldete Nutzer aus. Es erscheint oben rechts, im Profil, bei Freunden, im Vergleich und im Admin-Bereich; „Entfernen“ zeigt wieder das Spotify-Bild bzw. die Initiale.
- **Sanfte Übergänge**: Bereiche gleiten per View Transition in Tab-Richtung ineinander (Kopf und Tab-Leiste bleiben stehen; ohne Unterstützung weiches Einblenden), Farbwechsel (Hell/Dunkel/Jahreszeit/Liquid Glass) blenden über, alle Fenster blenden weich ein **und** aus (auch mit Esc), Hinweise gleiten weg, Tab- und Segment-Markierungen gleiten mit weicherer Kurve, Schalter federn. Bei „Bewegung reduzieren“ entfällt alles.
- **Neu in SoundWave** (Pop-up nach Updates): Nach jeder Änderung sehen Nutzer beim nächsten Öffnen einmalig eine kompakte Karte mit den Neuerungen – je Punkt Icon, Titel, ein Satz und ein ›-Button, der direkt zur Funktion springt. Gezeigt wird alles, was seit dem letzten Besuch neu ist (höchstens 6 Punkte); brandneue Konten bekommen kein Pop-up, und es überlagert keine anderen Dialoge. Die Einträge stehen in `public/assets/changelog.js` (neueste zuerst, in allen 7 Sprachen); `CLAUDE.md` hält fest, dass bei jeder Änderung ein Eintrag ergänzt wird.
- **Liquid Glass** (Profil → Farbschema, Schalter): durchscheinende Glas-Oberflächen wie bei iOS – Karten, Kacheln, Buttons, Dialoge und Hinweise werden zu Milchglas mit Unschärfe, Sättigung, Lichtkante oben und Spiegelung; die Tab-Leiste wird zur schwebenden Glas-Kapsel mit federndem Glas-Tropfen für den aktiven Tab. Dahinter liegen sanft treibende Farbflächen, deren Farben jeden Monat wechseln und so immer zur Jahreszeit passen (z. B. Januar Eis und Frost, April Kirschblüte, Juli Hitze und Meer, Oktober Kürbis und Laub, Dezember Weihnachtsrot, Tannengrün und Gold; `GLASS_BLOBS` in `theme.js`, folgt auch dem Admin-Testdatum). Für flüssiges Scrollen bekommen nur schwebende Flächen (Leiste unten, Kopfleiste, Tab-Kapsel, Dialoge, Hinweise) echte Hintergrund-Unschärfe; Karten liegen nur über dem ohnehin weichen Farbhintergrund und sehen ohne eigene Unschärfe gleich aus. **An Festtagen** (mit „Festliche Effekte“) schweben zusätzlich passende Motive langsam hinter dem Glas – Schneeflocken (Weihnachten), funkelnde Sterne & Feuerwerk (Neujahr), Eier & Tulpen (Ostern), Masken & Konfetti (Fasching), Blüten & Blätter (Midsommar), aufsteigende Ballons (Geburtstag); nur transform/opacity, beim Scrollen kurz angehalten. Kombinierbar mit jedem Farbschema (Hell, Dunkel, System, Jahreszeit), am Konto gespeichert. Funktioniert in Safari (iPhone/iPad/Mac) und Chrome (Android/Desktop); bei „Transparenz reduzieren“ oder alten Browsern werden die Flächen automatisch deckend.
- **Festliche Effekte** (im Profil ein-/ausschaltbar): Zu Fasching (Weiberfastnacht bis Faschingsdienstag und am 11.11.), Ostern (Karfreitag bis Ostermontag), Midsommar, Weihnachten (24.–26.12.), Neujahr (31.12.–1.1.) und zum **eigenen Geburtstag** (im Profil eintragbar) erscheinen kleine Animationen: ein Gruß-Banner, Deko an Logo, Überschriften, Podium, Genre-Diagramm, Heatmap und Profil sowie am oberen Bildschirmrand ein dezenter Dauer-Effekt (Konfetti, Schnee, Glitzer oder Blüten fallen ein paar Millimeter und verblassen). Am Geburtstag gibt es einmal beim Öffnen der App auf der Startseite Konfetti von oben und aufsteigende Luftballons. Admins können jedes Event über ein Test-Datum ausprobieren. Beim Einschalten (und einmalig beim ersten Besuch) erklärt ein kurzer Walkthrough Schritt für Schritt alle Events – durchklicken oder direkt mit ✕ schließen. Ab dem zweiten Mal gibt es das Kästchen „Nicht mehr anzeigen“; danach erscheint der Walkthrough auch beim Aus- und Wiedereinschalten nicht mehr (pro Konto und Browser).
- **Sprachen**: Deutsch, Englisch, Französisch, Spanisch, Italienisch, Schwedisch und Dänisch – die gesamte Oberfläche inkl. Datums- und Zahlenformaten. Wählbar im Profil und auf der Login-Seite.
- Als App installierbar (PWA), ohne Browserleiste und ohne Zoomen.
- **Zurück-Taste** (Handy/Browser, auch Wisch-Zurück): geht Schritt für Schritt zurück – Bereich, Unter-Reiter, Laden → Tisch/Studio; offene Fenster und angehobene Platten werden zuerst geschlossen. In-App-Zurück-Knöpfe (z. B. „Zurück in den Laden“) gehen im Verlauf zurück statt neue Einträge anzulegen. Der unterste Schritt ist immer die Startseite; erst das Zurück von dort verlässt die App.
- **Kopfleiste** (Logo & Profil): haftet oben, gleitet beim Runterscrollen weg und kommt beim Hochscrollen sofort wieder – auch mitten auf der Seite; ganz oben immer sichtbar.
- **Runterziehen zum Aktualisieren** (Touch): eigene Version statt des Browser-Kreises – eine Schallplatte gleitet von oben herein und dreht sich mit dem Finger, ihr Label füllt sich bis zur Schwelle (kurzes Vibrieren), beim Loslassen dreht sie sich, bis alle Daten neu geladen sind (ohne die Seite neu zu laden). Nur ganz oben auf der Seite und nicht in Dialogen/Eingabefeldern.
- **Ladeleiste**: dünner, leuchtender Streifen in Akzentfarbe ganz oben, läuft beim Aktualisieren und Zeitraumwechsel durch und füllt sich zum Schluss.
- **Ladezustände**: Platzhalter („Skeletons“) beim ersten Laden, beim Zeitraumwechsel bleibt der alte Stand ausgegraut sichtbar.
- **Zeiträume**: Heute · 7 T · 30 T · 90 T · 1 J · Alles – gezählt in Kalendertagen ab lokaler Mitternacht (Heute = seit 0 Uhr, 7 T = heute und die 6 Tage davor); der Vergleich „zum Vorzeitraum“ nimmt den gleich langen Zeitraum davor (bei Heute: gestern).
- **Jahresrückblick** (Tab „Rückblick“): Jahresübersicht mit Top-Künstlern und -Songs, Monaten, Genre-Mix, Rekorden und ersten Song des Jahres – plus eine Vollbild-Story zum Durchtippen (teilbar). Im Dezember und Januar weist die Übersicht darauf hin.
  - **Musik in der Story**: Zu jeder Folie läuft automatisch ein passender Song aus dem jeweiligen Jahr (Intro: ein Top-Song, Minuten: meistgehörter Song im stärksten Monat, Künstler: dessen meistgehörter Song, Song des Jahres, Genre: Top-Song des Top-Genres, Rhythmus: meistgehörter Nacht-Song, Serie: Song der größten Entdeckung, erster Song des Jahres, Finale). Wiederholungen werden vermieden, gleiche Songs auf aufeinanderfolgenden Folien laufen weiter, Wechsel werden weich überblendet. Unten zeigt ein Chip mit Equalizer den Titel. 🔊/🔇 oben rechts (oder Taste M) schaltet stumm; die Wahl wird gemerkt. Übergänge wie beim DJ: Zwei Player wechseln sich ab, der nächste Song wird schon vorgeladen und je nach Folie weich übergeblendet, per Filter-Sweep (der alte Song wird dumpf und verschwindet) oder mit kurzem Schnitt; Gedrückthalten dämpft die Musik. Jede Folie hat ihren eigenen Übergang (Zoom, Aufploppen, Welle von unten, Dreh-Einflug, Hineinschieben von rechts, von oben und von unten, Lichtblitz im Finale); die alte Folie weicht in die passende Richtung aus, zurück gibt es einen kurzen Rückwärts-Wisch. Die Übergänge nutzen nur Verschiebung, Skalierung und Deckkraft (läuft auf der Grafikkarte), nicht sichtbare Folien werden gar nicht gezeichnet und die nächste Folie wird unsichtbar vorbereitet – so bleibt es auch auf dem Handy flüssig. **Schließen per Wischen**: Hoch- oder Runterwischen zieht die Story mit dem Finger mit (sie wird kleiner, die App dahinter scheint durch); ab einem Sechstel der Bildschirmhöhe oder mit Schwung fliegt sie raus und schließt sich, sonst federt sie zurück. Seitliches Wischen und Tippen bleiben fürs Blättern. Die Musik endet, sobald die Story geschlossen wird (✕, Esc, Zurück, Wischen) oder die App in den Hintergrund geht bzw. geschlossen wird; kehrt man in die offene Story zurück, läuft sie weiter. Die 30-Sekunden-Hörproben sucht der Server bei Deezer (Ersatz: iTunes) – Spotify bietet für neue Apps keine Hörproben mehr – und reicht sie über `/api/preview/:trackId` durch; der Browser kontaktiert keinen Fremddienst.
  - **Folien**: unscharfes Cover als bewegter Hintergrund, schwebende Farbflächen; Monatskurve bei den Minuten, Künstlerfoto mit pulsierenden Ringen, Plattenspieler mit drehender Platte beim Song des Jahres, Genre-Donut, 24-Stunden-Uhr und Wochentags-Balken beim Rhythmus, leuchtende Serien-Punkte mit Flamme, Cover-Collage im Finale.
- **Freunde vergleichen** (Tab „Freunde“): Anfrage per Benutzername, nach Bestätigung Match-Wert in %, gemeinsame Künstler und Songs, Kennzahlen im direkten Vergleich, **Top 5 nebeneinander** (Künstler, Songs, Alben, Genres, Hörzeiten; Gemeinsames hervorgehoben) und die **Sammlung des Freundes** (Plattenschrank und CD-Regal, nur ansehen). Freunde sehen nie den Verlauf.
- **Suche im Verlauf**: Songs, Künstler und Alben suchen. Ein Klick auf einen Song oder Künstler (überall in der App) öffnet die Detailansicht: erste und letzte Wiedergabe, Plays, Minuten, Rang, Lieblingszeit und Verlauf pro Monat.
- **Meilensteine** (Profil): Hörminuten (500 bis 1 Mio.) und Tagesserien (3 bis 365 Tage) mit Fortschritt und einer kleinen Feier, wenn ein neuer erreicht wird.
- **Als Playlist speichern** (Top-Listen): Die meistgehörten 10–100 Songs eines Zeitraums als private Playlist direkt in Spotify.
- **Aktuell läuft**: Der gerade gespielte Song mit Fortschritt und wie oft du ihn schon gehört hast, mit ⏮ ⏯ ⏭ zum Steuern (auch in der Stage, Tasten N / P / Leertaste). Die Befehle gehen über `POST /api/player/next|previous|play|pause` an die Spotify Web API (Berechtigung `user-modify-playback-state`). Skippen wirkt sofort: Beim Songwechsel holt die App über `GET /api/player/queue` (`/me/player/queue`, Berechtigung `user-read-playback-state`) den nächsten Song samt Cover vorab und zeigt ihn beim Tippen direkt an; für ⏮ merkt sich die Oberfläche die zuletzt gezeigten Songs (ohne Verlauf: zuletzt gehörter Song über `recently-played`) – läuft der Song schon länger als 3,5 s, startet er wie bei Spotify neu, sonst erscheint sofort der vorherige; der Befehl läuft parallel, kurz danach noch gemeldete alte Stände werden ignoriert. Pause/Weiter schalten ebenso sofort um. Steuerbefehle werden nicht wiederholt (kein Doppel-Skip) und jede 2xx-Antwort gilt als Erfolg, weil Spotify hier teils Text statt JSON schickt. Spotify erlaubt das offiziell nur mit Premium; die App versucht es bei jedem Konto und zeigt bei Ablehnung (`PREMIUM_REQUIRED`) einen Hinweis und blendet die Knöpfe aus. Ohne aktives Spotify-Gerät kommt ebenfalls ein Hinweis.
- **Now Playing Stage**: Tippen auf „Läuft gerade“ öffnet eine Vollbild-Bühne; Cover, Titel und Interpret stehen mittig. Der Hintergrund ist eines von **13 Designs**, das sich bei jedem Song neu anpasst: **Flüssige Farbe** (weichgezeichnetes, fließendes Cover mit Farbschlieren und Seidenglanz), **Bühnenlicht** (Nebel, Spots, bei viel Energie Laser und dezenter Strobo auf dem Beat), **Klang-Landschaft** (Drahtgitter-Flug über Gipfel bzw. sanfte Hügel je nach Energie), **Cover-Partikel** (das Cover als 36×36-Raster, das zerfällt und sich im Takt neu zusammensetzt) **Genre-Welten** (Regenfenster, Synthwave, Skyline bei Nacht, Lagerfeuer, Meer, Weltall, Winter, Wüste, Kirschblüten, Gewitter mit Blitzen im Takt), **Plattenteller** (schräg liegendes Vinyl mit Rillenglanz, das Cover als Etikett, Drehzahl nach BPM), **Kaleidoskop** (das Cover in 6–12 Spiegelsegmenten), **Tinte im Wasser** (Farbwolken blühen auf dem Beat auf), **Polarlicht** (Lichtvorhänge über einem Bergsee mit Spiegelung), **Lavalampe** (weiche Retro-Blasen), **VHS-Glitch** (Scanlines, Farbversatz, Rauschen und Bildfehler auf dem Beat), **Equalizer-Kreis** (radiale Frequenzbalken, nachempfunden aus Tempo und Energie – kein echtes Audio) und **Unterwasser** (Lichtstrahlen, Blasen, Quallen). Das Cover wird über `/img/cover` vom eigenen Server geladen, damit der Browser die Pixel lesen darf; Farben kommen sofort per Hash aus Titel/Interpret und dann aus dem Cover. Welches Design und welche Welt ein Song bekommt, hängt von Genre/Stil (Grundgewichte je Genre, z. B. Jazz/Blues → Plattenteller, Psychedelic → Kaleidoskop/Lavalampe, Techno → Equalizer), Energie und Schlüsselwörtern im Titel ab (rain → Regenfenster, night → Skyline, Weihnachtslieder immer Winter); ein Seed aus Song-ID, Titel und Interpret macht Details wie Formen, Bewegung und Anordnung je Song individuell, und dasselbe Design wie beim vorigen Song kommt seltener. Über die Designwahl bzw. ← → lässt sich für den laufenden Song ein anderes wählen, A springt zurück zum passenden; beim nächsten Song wird wieder automatisch gewählt. Ohne externe KI. Abfrage alle 3,5 s, kurz vor Schluss genau zum Songende; übersprungene Songs werden beim nächsten Abruf erkannt. ⓘ öffnet das Detail-Fenster, ⌂ führt zurück. Tasten: F Vollbild, ← → Design, A passendes Design, I Details (Genre, Fortschritt), N / P nächster / vorheriger Song, Leertaste Pause; unten mittig ⏮ ⏯ ⏭. Tippen auf freie Stellen löst dort einen kurzen Effekt in den Cover-Farben aus (zufällig Funkenring, Sternschnuppen, Wellen, Konfetti oder Blüten, ~1 s, eigenes Canvas über Video und Hintergrund), Ziehen hinterlässt eine Leuchtspur; auf Knöpfen passiert nichts. Der Hintergrund reagiert mit: eine Druckwelle läuft vom Tippunkt aus (Linse, die den Hintergrund kurz aufwölbt, plus Lichtring in Cover-Farbe), und die ganze Szene pulsiert kurz wie auf einem Beat; beim Musikvideo zoomt und hellt das Video kurz zum Tippunkt hin auf. Knöpfe verschwinden nach 3 s ohne Bewegung; `prefers-reduced-motion` verlangsamt alles und schaltet das Pulsieren ab.
  - **Musikvideo** (nur mit `YOUTUBE_API_KEY`): Der Server sucht per YouTube Data API ein offizielles Video (nur Interpret + Titel; Treffer und Fehlanzeigen 30 Tage in `video_cache`, max. 20 neue Suchen je Konto und Stunde – eine Suche kostet 100 der 10.000 freien Einheiten am Tag). In der Stage fragt beim ersten Video ein Hinweis „Abspielen / Nein danke“, danach gilt die Wahl für alle Songs (Knopf „Video“, Taste V). Das Video läuft stumm über `youtube-nocookie.com`, startet an der aktuellen Songposition und folgt Pause, Weiterspielen und Springen; dann ist nur das Video im Hintergrund zu sehen, Titel und Interpret mittig davor. Schlüssel: Google Cloud Console → „YouTube Data API v3“ aktivieren → API-Schlüssel anlegen (am besten auf diese API beschränken).
- **Nacht- & Uhrmodus** (Mond-Knopf oben, eigene Ansicht außerhalb der Stage, auch über `/?open=night` bzw. die App-Verknüpfung „Nachtmodus“): schwarzer Bildschirm mit großer Uhr und Datum (Sprache der App), darunter klein der laufende Song mit Cover, Fortschritt und ⏮ ⏯ ⏭. Warmes, gedimmtes Licht in drei Helligkeitsstufen (gemerkt), Bildschirm bleibt per Wake Lock an, der Inhalt verschiebt sich jede Minute leicht (Einbrennschutz für OLED), Knöpfe blenden nach 5 s aus. **Sleep-Timer**: 15/30/45/60/90 Minuten oder „Ende des Titels“ – danach pausiert SoundWave die Wiedergabe über `POST /api/player/pause` (läuft weiter, wenn die Ansicht geschlossen wird, solange SoundWave offen ist). Tasten: Esc, Leertaste, N / P, S (Sleep-Timer).
- **Musik-Weltkarte** (auf der Startseite nur eine kleine Kachel mit Karte und Top-Land; Tippen öffnet die volle Ansicht als Fenster – am Handy Vollbild, Zurück-Taste schließt, auch über `/?open=worldmap`): Woher kommen die Künstler, die du hörst? Das Herkunftsland jedes Hauptkünstlers kommt aus MusicBrainz (`country` bzw. ISO-Code des Gebiets; „weltweit/Europa“ zählt nicht) und steht in `artist_genres.country`. Neue Künstler bekommen es bei der Genre-Einordnung gleich mit; für schon eingeordnete trägt der Hintergrund-Job (`fillArtistCountries`, im selben Minutentakt, MusicBrainz ≤ 1 Anfrage/s) es nach – meistgehörte zuerst. `GET /api/worldmap` liefert Länder mit Wiedergaben, Minuten, Top-5-Künstlern, Anteil und „neu“ (erste Wiedergabe in den letzten 30 Tagen) sowie wöchentlich (montags) wechselnde Tipps für drei Länder, aus denen noch nichts lief (feste Auswahl bekannter Künstler, Link zur Spotify-Suche). Die Karte ist ein eigenes SVG (Equal-Earth-Projektion aus Natural Earth / `world-atlas`, gemeinfrei; `public/assets/world.json`, ~40 KB gzip, Kleinstaaten als Punkte) mit Ausschnitten Welt/Europa/Amerika/Afrika/Asien/Ozeanien; Ländernamen kommen per `Intl.DisplayNames` in der App-Sprache. Tippen auf ein Land zeigt die Künstler von dort.
- **Startbildschirm (Android-App)**: Das „maskable“-Icon hat exakt die Hintergrundfarbe des Manifests (`#0a0c0b`), so erscheint das Logo beim Öffnen ohne sichtbaren Kasten auf dem ganzen Bildschirm. Android übernimmt neue Icons erst beim nächsten automatischen Web-App-Update (meist innerhalb eines Tages nach dem Öffnen).
- **Musik-Adventskalender** (nur im Dezember): Beim Öffnen der Übersicht erscheint der Kalender, solange das heutige Türchen zu ist – „Später“ blendet ihn für den Tag aus, dann bleibt unter dem Rückblick ein kleiner Button („Türchen N öffnen“ / „N Türchen warten auf dich“; auch `/?open=advent`). 24 Türchen in fester, gemischter Anordnung; jedes zeigt etwas aus den eigenen Hördaten (Minuten, Top-Künstler, Lieblingsstunde, Länder, Dezember-Vergleich …), an mehreren Tagen einen lange nicht mehr gehörten Lieblingssong mit Hörprobe, Tag 24 führt zum Jahresrückblick. Verpasste Türchen lassen sich bis 31.12. nachholen, künftige bleiben zu. Geöffnete Türchen stehen als Einträge `advent:JAHR:TAG` im Noten-Ledger (eindeutiger Schlüssel → Belohnung nur einmal: Bronze, an Tag 6/12/18 Silber, an Tag 24 Gold). `GET /api/advent`, `POST /api/advent/:day/open`. Optik: Türchen sind eingepackte Geschenke (reines CSS, sechs Papiermuster, unterschiedliche Formen; Tag 24 groß, 6/12/18 breit), beim Öffnen fliegt der Deckel weg und es funkelt; dazu leichter Schneefall. Der Ton ist eine echte Aufnahme von Schlittenglocken („Sleigh bells.wav“ von The Midnite Wolf, Wikimedia Commons, CC0), zugeschnitten und normalisiert in `public/assets/sounds/` (`adv-bells.mp3` für leise, zufällige Ausschnitte im Hintergrund, `adv-open.mp3` als Geläut beim Öffnen; Wiedergabe per Web Audio). Er startet erst nach einer Berührung, pausieren während Hörproben und lassen sich über die Glocke oben stumm schalten (`localStorage advent-sound`). „Bewegung reduzieren“ schaltet Schnee und Animationen ab.
- **Festliche Grafiken**: Alle Fest-Dekorationen (Logo, Überschriften, Profil-Mütze, Podium, Gruß-Banner, Walkthrough, Laden) sind eigene SVG-Motive (`public/assets/festart.js`) statt Emojis. Die Canvas-Animation (`FestArt.play`, u. a. Schnee, Feuerwerk, Konfetti, Ballons, Blüten) läuft nur noch einmal: am Geburtstag auf der Startseite (Ballons + Konfetti-Regen von oben); sonst gibt es oben nur den dezenten Rand-Effekt (`#fest-rain`, CSS, nur transform/opacity). Respektiert „Bewegung reduzieren“.
- **Plattensammlung** (Übersicht): Ein Plattenschrank, der anfangs leer ist. Mit verdienten **Musiknoten** (Bronze, Silber, Gold, Platin) kaufst du im **Plattenladen** Schallplatten deiner Lieblingskünstler. Details siehe unten.
- **Heute vor einem Jahr** (montags auf der Startseite, an den übrigen Tagen oben im Verlauf): Dein meistgehörter Song vom Montag dieser Woche vor einem Jahr, mit Cover, Künstler und Hörprobe. Der Song wechselt nur einmal pro Woche (montags); nur an diesem Wechseltag steht die Karte auf der Startseite (`isToday` in `GET /api/onthisday`), danach unter Rückblick → Verlauf über dem Hörverlauf. Gab es an dem Tag nichts, zählt die ganze Woche damals, sonst geht es ein weiteres Jahr zurück (bis 5 Jahre).
- **Plattenspieler** (Sammlung): Gekaufte Platten und CDs aus dem Detailfenster auf den Plattenspieler legen – drehende Platte, Tonarm, 30-Sekunden-Hörprobe.
- **Sammel-Sets** (Sammlung → Sets): Für Künstler mit 3–6 Alben im Laden-Sortiment zeigt ein Set den Fortschritt; komplett gibt es einmalig 1 Gold-Note (ab 5 Alben 1 Platin-Note).
- **Deine Playlisten** (Musik → Playlisten, erster Unter-Reiter): eigene und gefolgte Spotify-Playlisten nach Namen durchsuchen und sortieren (Bibliotheks-Reihenfolge, A–Z, Z–A, meiste/wenigste Songs); in einer Playlist die Songs durchsuchen und nach Titel, Künstler, Hinzugefügt (neu/alt), Erscheinung (neu/alt) oder Länge sortieren. Ganz vorne stehen immer die **Lieblingssongs** (im Spotify-Konto gelikte Songs, bis 3000, neueste zuerst; braucht `user-library-read`). Braucht `playlist-read-private` (einmal neu verbinden).
- **Suche überall**: Lupe in der Kopfleiste (oder Taste „/“). Oben stehen deine eigenen Treffer (gehörte Songs und Künstler, Platten der Sammlung, Freunde, Playlisten), darunter Songs, Künstler und Alben aus ganz Spotify (Spotify-Suche, 10 Minuten zwischengespeichert). Gefunden wird nur am Wortanfang („me“ findet „Metro Boomin“, aber nicht „m'aimes“), Treffer am Namensanfang stehen zuerst. Spotify-Songs spielen beim Antippen eine Hörprobe, ↗ öffnet sie in Spotify.
- **Konzert-Tipps** (Startseite, nur mit `TICKETMASTER_API_KEY` oder `BANDSINTOWN_APP_ID`): kommende Konzerte deiner 15 Top-Künstler (letzte 6 Monate) im gewählten Umkreis (25–500 km). Ort im Profil: Stadt eintippen oder Gerätestandort (auf ~1 km gerundet). An den Dienst gehen nur Künstlername und Ort; Ergebnisse werden je Künstler/Ort 12 h zwischengespeichert (`concert_cache`).
- **Push-Benachrichtigungen** (Profil): Web Push mit VAPID, pro Gerät aktivierbar, pro Art schaltbar – *Serie in Gefahr* (20 Uhr, ab 3 Tagen Serie, wenn heute noch nichts gehört), *Neues Tagesangebot* (ab 10 Uhr, standardmäßig aus), *Freundschaftsanfragen* (sofort), *Rückblick ist da* (einmal im Dezember). Jede Nachricht geht höchstens einmal raus (`push_log`); abgelaufene Geräte werden automatisch entfernt. Die Schlüssel kommen aus `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` oder werden einmalig erzeugt und in `app_meta` gespeichert. Auf iPhone/iPad nur, wenn SoundWave zum Home-Bildschirm hinzugefügt ist. Zeitgesteuerte Hinweise laufen im internen Zeitplan bzw. über `/cron/run`.
- **Offline-Modus**: Der Service Worker lädt Statistiken immer zuerst frisch; ohne Netz zeigt die App den zuletzt geladenen Stand dieses Geräts mit Hinweis „Offline“. App-Dateien werden im Hintergrund aktualisiert. Beim An- und Abmelden wird der zwischengespeicherte Stand gelöscht.
- **Datenschutz** (`/datenschutz`): Zustimmung bei der Registrierung, Hinweis für bestehende Konten, Datenexport als JSON im Profil (vollständig: Konto inkl. Konzert-Ort und Benachrichtigungs-Einstellungen, Spotify-Profil, Hörverlauf, Snapshots, Freunde, Playlists, Logins, Noten, Sammlung, Studio-Ergebnisse, Push-Geräte, eigenes Profilbild). Das Login-Protokoll (Zeit + User-Agent) wird nach 90 Tagen automatisch gelöscht (Scheduler); die Kontolöschung entfernt alle Daten inkl. Entdecken-Cache.
- **Backup** (Admin): Komplette Datenbank als `.json.gz` herunterladen und wiederherstellen (ergänzt nur fehlende Daten, überschreibt nichts).
- **Eigene Konten**: Jeder registriert sich mit Benutzername und Passwort, verbindet danach sein Spotify-Konto und sieht nur die eigenen Werte.
- **Admin-Tab „Admin“**: Wer Admin ist, sieht oben „Meine Statistik | Admin“. Dort gibt es:

- **Kennzahlen**: registrierte Nutzer, Aktive der letzten 7 Tage, Logins, Plays.
- **Kontenliste** mit Suche: Benutzername, Spotify-Name, E-Mail, Spotify-ID, Land, Abo, Registrierung, letzter Login und Sync, Plays. Pro Konto kannst du:
  - **Jetzt synchronisieren**
  - **Passwort zurücksetzen** (zeigt einmalig ein neues Zufallspasswort)
  - **Zum Admin machen** bzw. **Admin entziehen** (der letzte Admin bleibt geschützt)
  - **Löschen** (samt aller Hördaten)
- **CSV-Export** aller Nutzer (öffnet sich direkt in Excel).
- **Letzte Logins**: die 50 neuesten Anmeldungen mit Browser und Gerät.
- **System**: Datenbankgröße, Katalog (Songs und Künstler, fehlende Cover und Genres), Sync-Läufe und Fehler der letzten 24 h, Zeitplan, Zeitzone.
- **Sync-Fehler**: die letzten fehlgeschlagenen Läufe mit Fehlermeldung.

**Wer ist Admin?** Der erste Nutzer, der sich registriert, wird automatisch Admin mit allen Funktionen. Weitere Admins ernennst du im Admin-Tab. Der letzte Admin kann weder entfernt noch gelöscht werden.

---

## Einrichtung auf Render (Schritt für Schritt)

### 1. Postgres-Datenbank anlegen

1. Wähle im Render-Dashboard **New → Postgres**.
2. Gib einen beliebigen Namen ein, z. B. `spotify-db`. Wähle als **Region** dieselbe, die du gleich für den Web Service nimmst (z. B. Frankfurt).
3. Wähle den Plan und klicke **Create Database**.
   > Die kostenlose Render-Datenbank wird nach 30 Tagen gelöscht. Für eine dauerhafte Hörhistorie brauchst du einen bezahlten Plan (z. B. *Basic 256 MB*).
4. Kopiere danach auf der Seite der Datenbank die **Internal Database URL**.

#### Alternative: kostenlose Datenbank bei Neon (ohne Ablaufdatum)

Statt Render-Postgres geht jeder Postgres-Anbieter, z. B. **[Neon](https://neon.tech)** (Free-Plan, 0,5 GB, ohne Ablaufdatum):

1. Registriere dich auf neon.tech und lege ein **Project** an. Wähle als Region z. B. *AWS Europe Central (Frankfurt)*.
2. Klicke im Projekt auf **Connect** und kopiere den **Connection string**. Er beginnt mit `postgresql://` und endet z. B. mit `?sslmode=require`.
3. Trage diesen String in Render als `DATABASE_URL` ein. Die verschlüsselte Verbindung (TLS) schaltet die App automatisch ein.

Ohne irgendeine Datenbank geht es nicht: Der kostenlose Render-Web-Service hat keine dauerhafte Festplatte. Lokale Dateien wären nach jedem Deploy weg.

### 2. Spotify-App anlegen

1. Öffne <https://developer.spotify.com/dashboard> und klicke **Create app**.
2. Name und Beschreibung sind beliebig. Wähle bei den APIs **Web API**.
3. Trage als **Redirect URI** vorerst `https://example.com/callback` ein. Die richtige URL ergänzt du in Schritt 4.
4. Notiere dir unter **Settings** die **Client ID** und das **Client Secret** („View client secret“).

> Seit Februar 2026 braucht der Entwickler-Account für Apps im *Development Mode* Spotify Premium. Falls der Login später mit „user not registered“ scheitert, trage deine Spotify-E-Mail unter **User Management** der App ein.

### 3. Web Service anlegen

1. Wähle **New → Web Service** und verbinde dieses GitHub-Repository.
2. Fülle die Felder so aus:

   | Feld | Wert |
   |---|---|
   | **Language** | **Node** (nicht Docker!) |
   | **Branch** | der Branch mit diesem Code (z. B. `main`) |
   | **Region** | dieselbe wie die Datenbank |
   | **Root Directory** | *leer lassen* |
   | **Build Command** | `npm install` |
   | **Start Command** | `npm start` |
   | **Instance Type** | Free reicht |

3. Lege unter **Environment Variables** diese Werte an:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | die *Internal Database URL* aus Schritt 1 |
   | `SPOTIFY_CLIENT_ID` | aus Schritt 2 |
   | `SPOTIFY_CLIENT_SECRET` | aus Schritt 2 |
   | `TIMEZONE` | `Europe/Berlin` *(optional, ist Standard)* |

4. Klicke **Deploy Web Service**.

Unter **Settings** bleiben *Pre-Deploy Command* und *Docker Command* leer.

### 4. Redirect URI bei Spotify eintragen

Nach dem Deploy hat dein Service eine URL wie `https://spotify-xyz.onrender.com`. Trage in der Spotify-App unter **Settings → Redirect URIs** genau diese Adresse ein und speichere:

```
https://spotify-xyz.onrender.com/auth/callback
```

Den Platzhalter `https://example.com/callback` kannst du entfernen.

### 5. Loslegen

1. Öffne deine Render-URL, klicke **Registrieren** und lege dein Konto an. Als erster Nutzer wirst du automatisch Admin.
2. Klicke **Mit Spotify verbinden** und bestätige bei Spotify.
3. Danach läuft sofort ein erster Sync inklusive Top-Snapshot. Ab dann synchronisiert die App alle 30 Minuten von selbst.
4. Andere registrieren sich auf der Login-Seite unter **Registrieren** mit eigenem Benutzernamen und Passwort und verbinden danach ihr Spotify.

Siehst du statt des Logins eine Seite **„Einrichtung unvollständig“**, steht dort, welche Variable fehlt oder warum die Datenbank nicht erreichbar ist.

### Alternativ: Blueprint

Statt Schritt 1 und 3 kannst du auch **New → Blueprint** wählen und dieses Repo verbinden. `render.yaml` legt dann Datenbank und Web Service automatisch an. Render fragt nur noch nach Client ID und Client Secret.

---

## Andere Nutzer einladen

Jeder kann sich mit dem eigenen Spotify-Konto anmelden und sieht nur die eigenen Statistiken. Spotify erlaubt im **Development Mode** allerdings nur Konten, die du freigeschaltet hast:

1. Öffne <https://developer.spotify.com/dashboard> → deine App → **User Management**.
2. Trage Name und **Spotify-E-Mail-Adresse** der Person ein und speichere.
3. Danach kann sich die Person unter deiner Render-URL anmelden.

Ohne Freischaltung zeigt die Login-Seite „Dein Spotify-Konto ist für diese App noch nicht freigeschaltet“. Im Development Mode ist die Zahl der Nutzer stark begrenzt (aktuell 5). Für mehr Nutzer bräuchte die App eine „Extended Quota“, die Spotify nur Unternehmen gewährt.

Ablauf für neue Nutzer: Login-Seite → **Registrieren** (Benutzername 3–24 Zeichen, Passwort mind. 8 Zeichen) → **Mit Spotify verbinden**. Ein Spotify-Konto kann nur mit einem SoundWave-Konto verbunden sein. Wer sein Passwort vergisst, bekommt im Admin-Tab über **Passwort zurücksetzen** ein neues. Mit `ALLOW_REGISTRATION=false` schließt du die Registrierung.

## Damit der Free-Service nicht einschläft

Render legt kostenlose Web Services nach ca. 15 Minuten ohne Aufrufe schlafen, und dann läuft auch der Sync nicht. Die App sorgt auf zwei Wegen dafür, dass trotzdem nichts verloren geht:

- **Keep-Alive**: Die App ruft alle 10 Minuten ihre eigene öffentliche URL auf (`/healthz`). Auf Render ist das automatisch aktiv, abschaltbar mit `KEEP_ALIVE=false`. Ein einzelner Service bleibt damit innerhalb der 750 freien Stunden pro Monat.
- **Nachholen**: Wann zuletzt synchronisiert wurde, steht in der Datenbank. Wacht der Service auf (oder startet neu), holt er den Sync sofort nach. Spotify liefert die letzten 50 Songs, kurze Pausen sind also kein Problem.

Zusätzlich kannst du einen **externen Pinger** nutzen, z. B. cron-job.org oder UptimeRobot:

1. Setze `CRON_SECRET` auf einen langen Zufallswert.
2. Lass den Pinger alle 30 Minuten `https://<deine-url>/cron/run?key=<CRON_SECRET>` aufrufen.

---

## Alte Daten importieren (empfohlen)

`recently-played` liefert nur die letzten 50 Songs. Deine komplette Historie bekommst du so:

1. Gehe auf spotify.com zu **Konto → Datenschutzeinstellungen** und fordere **„Extended streaming history“** an. Die Daten kommen nach einigen Tagen per Mail.
2. Entpacke das ZIP und öffne das Dashboard.
3. Klicke **Import** und ziehe alle `Streaming_History_Audio_*.json` hinein.

Alternativ per Kommandozeile mit der **External Database URL**:

```bash
npm install
DATABASE_URL="postgres://…render.com/…" npm run import -- "./Spotify Extended Streaming History"
```

Der Import ist **idempotent**. Doppelte Plays werden übersprungen, auch wenn sie sich mit schon per API gespeicherten Plays überschneiden: Derselbe Track innerhalb von ±90 s gilt als derselbe Play. Podcasts und Plays unter 30 s werden ignoriert.

Cover und Genres der importierten Songs lädt die App direkt nach dem Import und bei jedem Sync im Hintergrund nach (bis zu `ENRICH_LIMIT` = 2000 pro Lauf, die meistgehörten zuerst; ist mehr offen, startet sofort der nächste Durchgang). Damit die Cover schnell erscheinen, läuft das in drei Stufen:
1. **Album-Geschwister**: Songs vom selben Album (gleicher Albumname + Hauptkünstler) übernehmen ein schon bekanntes Cover – ein SQL-Befehl, sofort.
2. **Schnell-Cover über Spotifys öffentliches oEmbed** (8 Abrufe parallel, ohne Login, zählt nicht gegen das API-Limit) – nach jedem Paket werden die Cover wieder auf Album-Geschwister verteilt.
3. **Ersatz-Cover von Deezer/iTunes** für alles, was oEmbed nicht liefert (oder wenn oEmbed vom Server aus blockiert ist): ein Abruf pro Album (Künstler + Albumname), das Cover gilt dann für alle Songs des Albums. Die Bilder laufen über `/img/cover` durch den eigenen Server (nur Deezer-/Apple-Bild-CDNs erlaubt, nur für angemeldete Nutzer, 30 Tage gecacht) – der Browser kontaktiert keinen Fremddienst. Alben ohne Treffer werden erst nach 7 Tagen erneut gesucht.
4. **Vollständige Metadaten** (Artist-IDs, Dauer, Genres) über die Web API, 3 Abrufe parallel. Sperrt Spotify die App mit einem langen Rate-Limit (bei Development-Mode-Apps teils Stunden), pausiert nur dieser Teil bis zum Ende der Sperre – die Cover-Schritte 1–3 laufen weiter, und der Lauf scheitert nicht.
Platten und CDs in Sammlungen, die beim Kauf noch kein Cover hatten, bekommen es automatisch nachträglich. Im Profil zeigt „Warten auf Cover“ den Stand und bietet **Jetzt laden** an.
Typisch sind die Cover nach einem Import so in 1–2 Minuten da statt nach ~10 Minuten. Der Sync-Button wartet darauf nicht; „ohne Cover“ im Profil zählt nur Songs, die wirklich noch kein Cover haben.

---

## Umgebungsvariablen

| Variable | Pflicht | Beschreibung |
|---|---|---|
| `DATABASE_URL` | ✔ | Postgres-Connection-String |
| `SPOTIFY_CLIENT_ID` | ✔ | Spotify-App |
| `SPOTIFY_CLIENT_SECRET` | ✔ | Spotify-App |
| `ALLOW_REGISTRATION` | – | Neue Registrierungen erlauben (Standard `true`) |
| `SPOTIFY_REDIRECT_URI` | – | Standard: `${RENDER_EXTERNAL_URL}/auth/callback`; bei eigener Domain setzen |
| `TIMEZONE` | – | Zeitzone für Tage, Heatmap und Snapshots (Standard `Europe/Berlin`) |
| `SESSION_SECRET` | – | Cookie-Schlüssel; Standard: abgeleitet aus dem Client-Secret |
| `SESSION_DAYS` | – | Gültigkeit des Logins in Tagen (Standard 30) |
| `INTERNAL_SCHEDULER` | – | Interner Zeitplan an/aus (Standard `true`) |
| `SYNC_INTERVAL_MINUTES` | – | Sync-Intervall (Standard 30) |
| `KEEP_ALIVE` | – | Selbst-Ping gegen Einschlafen (Standard: an auf Render) |
| `CRON_SECRET` | – | Aktiviert `/cron/run?key=…` für externe Trigger |
| `ENRICH_LIMIT` | – | Tracks bzw. Künstler, die pro Lauf angereichert werden (Standard 2000) |
| `LASTFM_API_KEY` | – | optional: Last.fm-Hörerzahlen fließen in die Bekanntheit (Seltenheit) der Platten ein; kostenloser Schlüssel unter last.fm/api |
| `MIN_PLAY_MS` | – | Mindestdauer für importierte Plays (Standard 30000) |
| `OPERATOR_NAME` | für öffentliche Nutzung | Name des Verantwortlichen (Datenschutzerklärung) |
| `OPERATOR_ADDRESS` | für öffentliche Nutzung | Ladungsfähige Anschrift, Zeilen mit `|` trennen, z. B. `Musterstraße 1 \| 12345 Musterstadt` |
| `OPERATOR_EMAIL` | für öffentliche Nutzung | Kontakt-E-Mail |
| `OPERATOR_PHONE` | – | Telefon (optional) |
| `HOSTING_PROVIDER` / `DATABASE_PROVIDER` | – | Angaben in der Datenschutzerklärung überschreiben (Standard: Render bzw. automatisch aus `DATABASE_URL`) |
| `PGSSL` | – | `true`/`false` erzwingt TLS für Postgres (sonst automatisch: an für externe Hosts wie Neon/Supabase) |

## Nach dem Update: einmal Spotify neu verbinden

„Aktuell läuft“ und „Als Playlist speichern“ brauchen zusätzliche Spotify-Berechtigungen (`user-read-currently-playing`, `playlist-modify-private`, für Weiter/Zurück/Pause `user-modify-playback-state` und `user-read-playback-state`). Bestehende Nutzer sehen dafür einen Hinweis und verbinden Spotify einmal neu. Die Hördaten bleiben dabei erhalten. Im Development Mode muss der Besitzer der Spotify-App Premium haben, damit Playlists angelegt werden können.

## Plattensammlung & Musiknoten

**Plattenschrank**: In der Übersicht steht dein Plattenschrank, anfangs leer. Ein Klick auf eine Platte zeigt Hülle und drehende Schallplatte.

**Regal**: Warmes, einladendes Design, das dem Farbschema folgt (hell: cremefarben, dunkel: gemütliches Dunkelgrün statt Schwarz) – Fachböden aus hellem Holz, warmes Licht von oben. Platten und CDs stehen wie in einem echten Regal schräg nebeneinander (leicht gedreht, Cover bleibt erkennbar), so braucht das Regal deutlich weniger Fachböden; beim Darüberfahren dreht sich ein Stück nach vorne und hebt sich an. Die Scrollleiste der Seite ist ausgeblendet (Scrollen funktioniert weiter).

**Begehbarer Laden**: Die Ladenfront hat eine grün-weiß gestreifte Markise, Pflanzen und Glas-Schiebetüren, die auseinandergleiten. Drinnen (hell oder abendlich-gemütlich je nach Farbschema): grünes Schild „SoundWave Records“ im Spotify-Stil, pendelnde Hängelampen mit warmem Licht, Holzregale, eine grüne Studio-Tür mit Bullauge und Pflanzen daneben, Holzdielen mit rundem Teppich, Holztische auf Sockeln. **Rechts** steht der Plattentisch mit einer Plattenkiste, **links** der CD-Tisch mit gefächerten CDs (die Labels zeigen Anzahl und das seltenste Stück), **geradeaus** die Studio-Tür („ON AIR“). Ein Tisch-Tipp fährt die Kamera hin; auf der Tischplatte liegen alle Stücke des Tages mit Preisschild. Eine Platte/CD antippen hebt sie heraus und lässt sie nach vorne schweben – dann **Kaufen** oder **Zurücklegen** (fliegt zurück an ihren Platz; auch Esc oder Tipp daneben). Legendäre und mythische Stücke funkeln beim Anheben. Beim Kauf fliegen die Noten zum Button, „Gekauft“-Stempel, das Stück fliegt in die Sammlung.

**Reinhören**: Öffnet man eine Platte oder CD – in der Sammlung, beim Anheben im Laden, in den Details oder in der Sammlung eines Freundes –, läuft sofort die 30-s-Hörprobe in Schleife und blendet beim Wegklicken (✕, Esc, Zurücklegen, Bereichswechsel, App im Hintergrund) weich aus. CD-Single → genau dieser Song; Schallplatte → der „Hauptsong“ des Albums: dein meistgehörter Song daraus, sonst der beliebteste Song des Albums laut Deezer (Ersatz iTunes). Eine kleine Anzeige zeigt Equalizer und Songtitel, 🔊/🔇 schaltet stumm (wird gemerkt). Wechselt man vom angehobenen Stück in die Details oder kauft es, läuft derselbe Song nahtlos weiter. Die Hörprobe endet zuverlässig auch dann, wenn man zurücklegt, während sie noch lädt (sie startet dann gar nicht erst), beim Wechsel zwischen Laden-Bereichen, beim Verlassen der Seite und wenn die App in den Hintergrund geht. Server: `/api/records/song` (Titel) und `/api/records/song/audio` (Hörprobe über den eigenen Server). Alle Deezer-Anfragen (Hörproben, Cover, Bekanntheit) laufen über eine gemeinsame Warteschlange (`src/apiclient.js`, höchstens ~8 pro Sekunde, Hörproben haben Vorrang); meldet Deezer „Quota überschritten“, pausiert sie kurz und versucht es erneut, statt „nicht gefunden“ zu speichern. Findet sich trotzdem keine Hörprobe, bietet die Anzeige „↻ Nochmal versuchen“.

**Festlicher Laden**: Sind „Festliche Effekte“ an und läuft gerade ein Fest, ist der Laden geschmückt – Girlande unter der Decke, Deko in den Ecken, auf beiden Tischen und an Studio- und Ladentür, fallende Teilchen und ein Neon-Schild in Festfarben; Tischansicht und Studio bekommen Girlande und Teilchen mit:
| Fest | Girlande | Deko | Teilchen |
|---|---|---|---|
| Weihnachten | bunte Lichterkette (funkelt) | 🎄🎁 ⛄🎁, 🎅 auf den Tischen, 🎄 an der Tür; Schild rot/grün | Schnee |
| Silvester | Gold-/Silber-Luftschlangen | 🍾🥂 🎆🕛, 🎉; Schild gold | goldene Funken |
| Ostern | Pastell-Wimpel | 🐰🌷 🧺🥚, 🥚, 🐣 an der Tür; Schild rosa/gelb | Blüten |
| Fasching | bunte Wimpel | 🎭🎉 🎺🎊; Schild wechselt die Farbe | Konfetti |
| Mittsommer | Blütenkranz | 🌻🌿 🍓🌼, 🌸; Schild gelb/grün | Blüten & Blätter |
| Geburtstag | bunte Wimpel + Banner „Alles Gute zum Geburtstag, …!“ | 🎈🎈🎂 🎁🎈, 🎂 | Konfetti |
Admins können jedes Fest über das Test-Datum ansehen.

**Studio** (im Laden geradeaus durch die Tür mit „ON AIR“-Lampe): Die Tür schwingt auf, die Kamera fährt hinein. Zwei Stationen:
- **Platten veredeln**: Ein Stück aus der eigenen Sammlung auf die Presse legen und gegen Noten eine Seltenheit höher heben (bis Mythisch). Die Presse senkt sich, Blitz, Funken, die neue Seltenheit erscheint. Kosten Platte / CD: gewöhnlich→selten 2 Silber / 1 Silber, selten→episch 2 Gold / 1 Gold, episch→legendär 1 Platin / 3 Gold, legendär→mythisch 3 Platin / 2 Platin. Gibt es die höhere Ausführung schon in der Sammlung, geht es nicht. Mit „Plattenladen kostenlos“ (Admin) gratis.
- **Intro-Quiz (tägliche Session)**: Einmal am Tag 5 Runden mit eigenen Lieblingssongs (≥ 2 Wiedergaben im letzten Jahr). Pro Runde ein ganz kurzer Ausschnitt vom Anfang der 30-s-Hörprobe (Deezer, Ersatz iTunes; Spotify bietet keine Hörproben mehr – die Hörprobe ist meist nicht der echte Songanfang), dazu 4 Antworten. 1 s hören = 3 Punkte, auf 2 s verlängern = 2, auf 4 s = 1, falsch = 0. Lösung und Song-IDs bleiben auf dem Server; der Server liefert bei MP3 wirklich nur die angeforderten Sekunden und merkt sich die längste angehörte Stufe. Belohnung am Ende: ≥ 12 Punkte 1 Gold, ≥ 8 → 2 Silber, ≥ 4 → 2 Bronze, sonst 1 Bronze.

**Plattenladen**: Für jeden Nutzer jeden Tag (ab Mitternacht) komplett zufällig: immer genau 15 Schallplatten aus allen Alben deines Hörverlaufs (jedes Album höchstens einmal pro Tag). Reicht der eigene Hörverlauf nicht, wird mit Alben bzw. Songs aus dem gesamten Katalog (alles, was Nutzer der Instanz gehört haben) und zuletzt mit bekannten Klassikern auf 15 + 15 aufgefüllt; die Ergänzung wird pro Tag in `shop_fill` gespeichert, damit Anzeige und Kauf übereinstimmen. **Seltenheit = Bekanntheit & Status**: Jedes Album und jeder Song hat eine feste Seltenheit nach einem Wert 0–100 (echte Verkaufszahlen gibt es nicht frei abrufbar, daher alles Freie kombiniert): **Beliebtheit des Stücks** 50 % (Deezer-Album-Fans und „Rank“ des Songs bzw. stärksten Album-Songs, Spotify-Popularität falls geliefert, Last.fm-Hörer mit `LASTFM_API_KEY`), **Status des Künstlers** 20 % (Deezer-Fans, Wikidata-Wikipedia-Sprachen & Auszeichnungen, Last.fm-Hörer), **kultureller Status** 30 % (Wikidata: in wie vielen Wikipedia-Sprachen es einen Artikel gibt, eingetragene Auszeichnungen/Zertifizierungen wie Grammy, Gold, Platin) und **+8 Bonus**, wenn es aktuell in den Deezer-Weltcharts (Top 100) steht. Fehlende Quellen zählen nicht, die übrigen werden neu gewichtet. Stufen: ab 95 mythisch („Weltbekannt“), ab 85 legendär („Superstar-Status“), ab 70 episch („Sehr bekannt“), ab 50 selten („Bekannt“), darunter gewöhnlich („Geheimtipp“). Gemessen wird im Hintergrund beim Nachladen der Cover (`src/fame.js`, Tabelle `fame`, meistgehörte zuerst, nach 60 Tagen aufgefrischt). Pro Ladenplatz wird weiterhin gewürfelt, *welche* Seltenheit drankommt (Platten 55/28/12/4/1 %, CDs 58/27/11/3/1 %) – dann wird ein Album/Song genau dieser Bekanntheitsstufe gezogen; noch nicht gemessene Stücke füllen Lücken. Geschenke und Höranstöße folgen derselben Regel; Veredeln im Studio darf darüber hinausgehen. Seltenheiten:

| Seltenheit | Ausführung | Preis |
|---|---|---|
| Gewöhnlich | Schwarzes Vinyl | 2–4 Bronze |
| Selten | Farbiges Vinyl | 1–2 Silber |
| Episch | Limitierte Picture Disc | 1–2 Gold |
| Legendär | Signierte Erstpressung | 1 Platin |
| **Mythisch** | Holografische Unikat-Pressung, signiert (CD: holografische Unikat-Single) | 3 Platin (CD: 2 Platin) |

**Autogramme**: Legendäre Platten und CDs tragen ein Autogramm des Künstlers. Echte Unterschriften werden bewusst nicht nachgebildet; jeder Künstler bekommt stattdessen eine eigene, immer gleiche Handschrift (Schrift, Stiftfarbe, Neigung, Schnörkel, ggf. Stern oder Herz), abgeleitet aus seinem Namen. Die Handschrift-Schriften (Permanent Marker, Rock Salt, Mrs Saint Delafield, Homemade Apple, Caveat; SIL OFL / Apache 2.0) werden lokal über `/vendor/sign/` ausgeliefert.

Nicht jedes Album gibt es in jeder Seltenheit. 4 Noten einer Stufe lassen sich gegen 1 Note der nächsten Stufe tauschen. Die Noten-Münzen glänzen: Ein Lichtstreif mit kurzem Funkeln wandert nacheinander über Bronze, Silber, Gold und Platin (abgeschaltet bei „Bewegung reduzieren“).

**Schon gekauft = nicht mehr im Laden**: Stücke, die man bereits besitzt (egal in welcher Seltenheit), erscheinen nicht mehr im Angebot. Gezogen wird mit Reserve in fester Reihenfolge – nach einem Kauf rückt genau ein neues Stück nach, der Rest des Tagesangebots bleibt gleich.

**CD-Singles**: Auf der zweiten Seite des Ladens gibt es jeden Tag 15 einzelne Songs deiner Lieblingskünstler als CD-Single, günstiger als Schallplatten. Sie kommen in ein eigenes **CD-Regal** (gleiches warmes Design, CDs schräg nebeneinander).

| Seltenheit | Ausführung | Preis |
|---|---|---|
| Gewöhnlich | Jewel Case | 1–2 Bronze |
| Selten | Farbige Edition | 1 Silber |
| Episch | Holografische CD | 1 Gold |
| Legendär | Signierte Single | 3 Gold |

Für CD-Singles gibt es eigene Sammler-Belohnungen (1 / 10 / 25 / 50 / 100 CDs).

**Höranstoß im Laden**: Ein Teil des Angebots sind Stücke deiner Lieblingskünstler, die du **noch nie gehört** hast (4 von 15 Platten, 4 von 15 CDs), markiert mit „✨ Noch nie gehört“ und einem „▶ Reinhören“-Link. SoundWave sucht die Kandidaten einmal pro Woche über die Spotify-Suche (die tägliche Auswahl daraus wechselt jeden Tag) (6 Anfragen pro Nutzer, gecacht in `discover_cache`); klappt das nicht, nimmt es ungehörte Songs und Alben dieser Künstler aus dem eigenen Katalog (z. B. von Freunden).

**Versteckte Überraschungen**: Jede Woche sind 1–2 kleine 🎁 an zufälligen Stellen in der App versteckt (z. B. Heatmap, Podium, Plattenschrank, CD-Regal, Laden, Profil, Rückblick, Freunde). Ein Klick öffnet ein Geschenk: meist Noten (3 Bronze, 2 Silber, 1 Gold, selten 1 Platin), manchmal eine Gratis-CD-Single oder Schallplatte für die Sammlung. Deren Seltenheit wird eigens gewürfelt: 52 % gewöhnlich, 28 % selten, 15,5 % episch, 4 % legendär, 0,5 % mythisch (gibt es die Stufe nicht mehr ungekauft, die nächstniedrigere). Legendäre und mythische Geschenke kommen mit eigenen Strahlen, Lichtschein und doppeltem Konfetti. Es gibt bewusst keinen Hinweis darauf – man muss sie selbst entdecken.

**Admin – Plattenladen kostenlos**: Im Admin-Tab schaltet ein Schalter alle Platten und CD-Singles für das eigene Admin-Konto kostenlos (zum Testen). Andere Nutzer sind nicht betroffen. Der reguläre Preis bleibt trotzdem sichtbar (im Laden durchgestrichen, in der Detailansicht mit dem Vermerk „gratis erhalten“ bzw. bei Überraschungen „geschenkt bekommen“); auch in der Sammlung eines Freundes steht der Preis.

**Musiknoten verdienen**:

| Kategorie | Belohnung |
|---|---|
| Startguthaben (erstes Öffnen) | 5 Bronze, 2 Silber, 1 Gold |
| Spotify verbunden / Geburtstag eingetragen / History importiert | 3 Bronze / 1 Silber / 1 Gold |
| Hörminuten 500 … 1 Mio. | 2 Bronze … 5 Platin |
| Tagesserie 3 … 365 Tage | 2 Bronze … 3 Platin |
| Vielfalt: 25 / 100 / 250 / 500 Künstler | 1 Silber / 1 Gold / 2 Gold / 1 Platin |
| Freunde: erster / 5 | 1 Silber / 1 Gold |
| Playlists: erste / 5 | 1 Silber / 1 Gold |
| Sammler: 1 / 10 / 25 / 50 Platten, erste legendäre | 2 Bronze / 1 Silber / 1 Gold / 1 Platin, 1 Gold |
| Täglicher Besuch | 1 Bronze pro Tag |
| Wochenhörer (120 Min. in einer Kalenderwoche) | 2 Bronze pro Woche |
| Entdecker des Monats (5 neue Künstler) | 1 Silber pro Monat |
| Geburtstagsgeschenk | 1 Gold pro Jahr |
| Jahresrückblick bis zum Ende angesehen | 1 Silber pro Jahr |
| 🎯 Tagesfrage zu deinen eigenen Hördaten (z. B. „Wer war gestern dein meistgehörter Künstler?“) | richtig 1 Silber, falsch 1 Bronze, einmal pro Tag |
| 🎵 Song des Tages: ein alter Favorit (≥ 3 Plays, seit 30 Tagen nicht gehört) heute erneut hören | 1 Silber pro Tag (wird beim Sync erkannt) |

Bereits erreichte Meilensteine werden beim ersten Öffnen nachträglich gutgeschrieben; wöchentliche und monatliche Belohnungen zählen ab dann.

## Datenschutz

Die Seite `/datenschutz` ist ohne Login erreichbar und auf der Login-Seite und in der App-Fußzeile verlinkt. Trage in Render `OPERATOR_NAME`, `OPERATOR_ADDRESS` und `OPERATOR_EMAIL` ein (Abschnitt „Verantwortlicher“), sonst zeigt die Seite einen Warnhinweis. Der Text ist eine sorgfältige Vorlage für ein privates, nicht-kommerzielles Projekt, aber **keine Rechtsberatung**.

## Backups

Im Admin-Tab unter **Backup**:

- **Backup herunterladen** erzeugt eine `soundwave-backup-JJJJ-MM-TT.json.gz` mit allen Tabellen. Die Datei enthält Passwort-Hashes und Spotify-Tokens, bewahre sie also privat auf. Der Tab zeigt, wann zuletzt gesichert wurde, und erinnert nach 7 Tagen.
- **Backup wiederherstellen** spielt eine solche Datei ein. Es werden nur fehlende Zeilen ergänzt, vorhandene bleiben unverändert. So lässt sich nach einem Datenbank-Verlust (z. B. abgelaufene Free-Postgres auf Render) eine neue, leere Datenbank vollständig wiederherstellen: neue `DATABASE_URL` setzen, deployen, als erster Nutzer registrieren (wird Admin), Backup einspielen.
- Zusätzlich bietet Neon eine Wiederherstellung auf einen früheren Zeitpunkt (Point-in-time Restore) in der Neon-Konsole.

## Lokale Entwicklung

```bash
cp .env.example .env    # Werte eintragen
npm install
npm run dev             # http://127.0.0.1:3000
npm run cron            # einen Sync-Lauf manuell ausführen
npm run snapshot        # Top-Snapshot erzwingen
```

Du brauchst Node ≥ 20 und Postgres. Das Schema legt sich beim Start selbst an. Lokal muss in der Spotify-App die Redirect URI `http://127.0.0.1:3000/auth/callback` eingetragen sein; Spotify akzeptiert dafür kein `localhost`.

## Aufbau

| Datei | Zweck |
|---|---|
| `src/server.js` | Einstieg: prüft die Konfiguration, zeigt sonst die Setup-Seite |
| `src/app.js` | Express: Login, OAuth, JSON-API, statische Dateien |
| `src/scheduler.js` | Interner Zeitplan, Keep-Alive |
| `src/spotify.js` | OAuth, Token-Refresh, API-Client mit Retry (401/429/5xx) |
| `src/sync.js` | Recently Played, Snapshots, Anreicherung, Duplikat-Schutz |
| `src/importer.js` | Parser für `Streaming_History_Audio_*.json` |
| `src/stats.js` | SQL-Auswertungen |
| `src/features.js` | Rückblick, Suche & Details, Meilensteine, Freunde, Playlist, Aktuell läuft, Datenexport |
| `src/records.js` | Plattensammlung & CD-Singles: Musiknoten, Belohnungen, tägliche Aufgaben, täglich neuer Laden, Kauf & Tausch |
| `src/backup.js` | Backup (gestreamt, gzip) und Wiederherstellung |
| `src/schema.sql` | Idempotentes Schema |
| `public/` | Frontend (Vanilla JS + Chart.js, ohne Build-Schritt) |

## Gut zu wissen

- **Hördauer**: Für per API erfasste Plays liefert Spotify keine echte Hördauer, daher zählt die volle Track-Länge. Importierte Plays nutzen das exakte `ms_played`.
- **Genres (eigene Einordnung)**: SoundWave übernimmt keine Genres von Spotify. Für jeden Künstler holt die App im Hintergrund die offenen Genre-Tags von [MusicBrainz](https://musicbrainz.org) (ohne API-Key, max. 1 Anfrage/s, ca. 20 Künstler pro Minute) und ordnet sie selbst einer festen Liste von Hauptgenres zu: Pop, Hip-Hop & Rap, Rock, Electronic & Dance, R&B & Soul, Indie & Alternative, Jazz, Klassik, Country & Folk, Metal, Latin, Reggae & Dancehall, Blues, Schlager & Volksmusik, Soundtrack. Jeder Song zählt für das Hauptgenre seines Hauptkünstlers. Die Regeln stehen in `src/genres.js`.
- **Snapshots** entstehen beim ersten Sync eines Tages in `TIMEZONE`. Der Rangverlauf wird also nach einigen Tagen interessant.
- **Sicherheit**:
  - Alles außer `/login`, `/datenschutz`, `/healthz` und dem optionalen `/cron/run` erfordert eine Anmeldung. Jeder Nutzer sieht nur die eigenen Daten (Freunde nur zusammengefasste Werte nach gegenseitiger Bestätigung), `/api/admin/*` nur Admins.
  - Eine strenge Content-Security-Policy verhindert externe Skripte.
