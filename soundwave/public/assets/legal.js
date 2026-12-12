/* SoundWave – Datenschutzerklärung (Deutsch maßgeblich, Englisch als Übersetzung) */
(() => {
  const I = window.SoundWaveI18n;
  const de = I.lang === 'de';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const el = document.getElementById('legal');
  document.querySelectorAll('.legal-nav a').forEach((a) => a.classList.add('active'));

  const L = (deText, enText) => (de ? deText : enText);

  function operator(c) {
    if (!c.configured) {
      return `<div class="legal-warn">${L(
        '⚠️ Die Betreiberangaben sind noch nicht eingerichtet. Der Betreiber muss in Render die Umgebungsvariablen <code>OPERATOR_NAME</code>, <code>OPERATOR_ADDRESS</code> und <code>OPERATOR_EMAIL</code> setzen.',
        '⚠️ The operator details have not been set up yet. The operator has to set the environment variables <code>OPERATOR_NAME</code>, <code>OPERATOR_ADDRESS</code> and <code>OPERATOR_EMAIL</code> on Render.',
      )}</div>`;
    }
    return `<address>${esc(c.name)}<br>${c.address.map(esc).join('<br>')}<br>
      ${L('E-Mail', 'Email')}: <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>${c.phone ? `<br>${L('Telefon', 'Phone')}: ${esc(c.phone)}` : ''}</address>`;
  }

  function privacy(c) {
    const dbLine = c.database ? esc(c.database) : L('den vom Betreiber gewählten Postgres-Anbieter', 'the Postgres provider chosen by the operator');
    return `
      <h1>${L('Datenschutzerklärung', 'Privacy policy')}</h1>
      <p class="muted">${L('Stand: Dezember 2026', 'Last updated: December 2026')}</p>

      <h2>1. ${L('Verantwortlicher', 'Controller')}</h2>
      ${operator(c)}

      <h2>2. ${L('Kurz zusammengefasst', 'In short')}</h2>
      <ul>
        <li>${L('SoundWave ist ein privates Statistik-Dashboard für dein eigenes Spotify-Konto.', 'SoundWave is a private statistics dashboard for your own Spotify account.')}</li>
        <li>${L('Keine Werbung, kein Tracking, keine Analyse-Tools, kein Verkauf von Daten.', 'No ads, no tracking, no analytics tools, no selling of data.')}</li>
        <li>${L('Schriftarten und Skripte liegen auf unserem Server – es werden keine fremden CDNs geladen.', 'Fonts and scripts are served from our own server – no third-party CDNs are loaded.')}</li>
        <li>${L('Du kannst deine Daten jederzeit exportieren und dein Konto samt aller Daten löschen (Profil).', 'You can export your data at any time and delete your account including all data (profile).')}</li>
      </ul>

      <h2>3. ${L('Welche Daten wir verarbeiten', 'What data we process')}</h2>
      <h3>${L('SoundWave-Konto', 'SoundWave account')}</h3>
      <p>${L(
        'Benutzername, Passwort (nur als scrypt-Hash, nie im Klartext), Einstellungen (Sprache, Darstellung, festliche Effekte, Benachrichtigungen), freiwillig dein Geburtstag, ein eigenes Profilbild und der Ort für Konzert-Tipps (Stadt oder auf ca. 1 km gerundete Koordinaten), Zeitpunkt der Registrierung, der Zustimmung zu dieser Erklärung und der Logins sowie die Browser-Kennung (User-Agent) bei Logins (90 Tage), gesehene Meilensteine, deine Plattensammlung und CD-Singles, gesammelte Noten (Spielwährung) und deine Ergebnisse im Studio.',
        'Username, password (only as a scrypt hash, never in plain text), settings (language, appearance, festive effects, notifications), optionally your birthday, your own profile picture and the location for concert tips (city or coordinates rounded to about 1 km), time of registration, of accepting this policy and of logins, the browser identifier (user agent) of logins (90 days), milestones you have seen, your record and CD collection, collected notes (in-app currency) and your results in the studio.',
      )}</p>
      <h3>${L('Spotify (erst nachdem du dein Konto verbindest)', 'Spotify (only after you connect your account)')}</h3>
      <p>${L(
        'Spotify-ID, Anzeigename, E-Mail-Adresse, Profilbild, Land und Abo-Art; Zugriffs- und Aktualisierungs-Token; dein Hörverlauf (Song, Zeitpunkt, Hördauer), tägliche Schnappschüsse deiner Top-Künstler und Top-Songs, von dir hochgeladene „Extended Streaming History“, aus der Statistik erstellte Playlists (Name, Link). Der gerade laufende Song wird nur angezeigt und nicht gespeichert.',
        'Spotify ID, display name, email address, profile picture, country and plan; access and refresh tokens; your listening history (song, time, duration), daily snapshots of your top artists and songs, any “Extended Streaming History” you upload, playlists created from your statistics (name, link). The song currently playing is only displayed, not stored.',
      )}</p>
      <p>${L('Angefragte Spotify-Berechtigungen:', 'Requested Spotify permissions:')} <code>user-read-recently-played</code>, <code>user-top-read</code>, <code>user-read-private</code>, <code>user-read-email</code>, <code>user-read-currently-playing</code>, <code>user-modify-playback-state</code>, <code>user-read-playback-state</code>, <code>playlist-modify-private</code>, <code>playlist-read-private</code>, <code>playlist-read-collaborative</code>, <code>user-library-read</code>.
      ${L('„Wiedergabe steuern“ (user-modify-playback-state) wird nur genutzt, wenn du auf Weiter, Zurück oder Pause tippst; mit „Wiedergabestatus lesen“ (user-read-playback-state) holt die App nur den nächsten Song der Warteschlange, damit das Skippen sofort angezeigt wird. Nichts davon wird gespeichert.', '“Control playback” (user-modify-playback-state) is only used when you tap next, previous or pause; “read playback state” (user-read-playback-state) only fetches the next song in your queue so skipping shows instantly. None of this is stored.')}
      ${L('Den Zugriff kannst du jederzeit unter', 'You can revoke access at any time at')} <a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener">spotify.com/account/apps</a>${L(' widerrufen.', '.')}</p>
      <h3>${L('Freunde', 'Friends')}</h3>
      <p>${L(
        'Wen du als Freund hinzufügst oder wer dich anfragt. Bestätigte Freunde sehen im Vergleich nur zusammengefasste Werte: Hörminuten, Plays, Anzahl Künstler und Songs, deine Top 5 Künstler, Songs, Alben, Genres und Hörzeiten sowie deine Plattensammlung und CD-Singles – keinen Verlauf, keine Zeitpunkte einzelner Plays und keine E-Mail-Adresse. Eine Freundschaft kannst du jederzeit beenden.',
        'Who you add as a friend or who sends you a request. Confirmed friends only see aggregated values in the comparison: listening minutes, plays, number of artists and songs, your top 5 artists, songs, albums, genres and listening hours, and your record and CD collection – no history, no timestamps of single plays and no email address. You can end a friendship at any time.',
      )}</p>

      <h3>${L('Andere SoundWave-Nutzer', 'Other SoundWave users')}</h3>
      <p>${L(
        'Andere Nutzer können dich nur über deinen genauen Benutzernamen finden, um dir eine Freundschaftsanfrage zu schicken. Für den „Klang-Zwilling“ im Jahresrückblick vergleicht der Server deine Hörminuten je Künstler mit denen aller SoundWave-Nutzer; angezeigt werden nur ein Ähnlichkeitswert und gemeinsame Künstler – Namen nur, wenn es sich um einen bestätigten Freund handelt. Bei sehr wenigen Nutzern einer Installation kann man trotzdem erahnen, wer gemeint ist. Die Musik-Weltkarte nutzt nur deine eigenen Daten und allgemeine Angaben zu Künstlern.',
        'Other users can only find you by your exact username to send you a friend request. For the “sound twin” in the yearly review, the server compares your listening minutes per artist with those of all SoundWave users; only a similarity score and shared artists are shown – names only for confirmed friends. On an installation with very few users it may still be possible to guess who is meant. The music world map only uses your own data and general information about artists.',
      )}</p>

      <h2>4. ${L('Zwecke und Rechtsgrundlagen', 'Purposes and legal bases')}</h2>
      <ul>
        <li>${L('Bereitstellung des Dienstes und deiner Statistiken (Art. 6 Abs. 1 lit. b DSGVO).', 'Providing the service and your statistics (Art. 6(1)(b) GDPR).')}</li>
        <li>${L('Verbindung mit Spotify, Freunde-Vergleich und Geburtstag: deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), jederzeit widerrufbar.', 'Spotify connection, friend comparison and birthday: your consent (Art. 6(1)(a) GDPR), revocable at any time.')}</li>
        <li>${L('Sicherheit und Missbrauchsschutz (Login-Protokoll, Sperre nach Fehlversuchen), Backups: berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO).', 'Security and abuse prevention (login log, lockout after failed attempts), backups: legitimate interest (Art. 6(1)(f) GDPR).')}</li>
      </ul>

      <h2>5. ${L('Empfänger und Dienstleister', 'Recipients and service providers')}</h2>
      <ul>
        <li><b>Spotify</b> (Spotify AB, Regeringsgatan 19, 111 53 ${L('Stockholm, Schweden', 'Stockholm, Sweden')}): ${L('Abruf deiner Daten über die offizielle Web API. Cover und Profilbilder werden direkt von Spotify-Servern (scdn.co) geladen; dabei erhält Spotify deine IP-Adresse.', 'your data is retrieved via the official Web API. Covers and profile pictures are loaded directly from Spotify servers (scdn.co), which receive your IP address.')}</li>
        <li><b>Hosting</b>: ${esc(c.hosting)}.</li>
        <li><b>${L('Datenbank', 'Database')}</b>: ${dbLine}.</li>
        <li><b>Deezer</b> (Deezer SA, Frankreich) ${L('und ersatzweise', 'and, as a fallback,')} <b>Apple iTunes Search</b> (Apple Inc., USA): ${L('für die Musik im Jahresrückblick sucht der Server 30-Sekunden-Hörproben und für Songs ohne Spotify-Cover ersatzweise Albumcover. Übermittelt werden nur Songtitel, Albumname und Künstlername, ohne Bezug zu deiner Person; Hörproben und Cover werden über diesen Server an deinen Browser durchgereicht, dein Browser verbindet sich nicht mit diesen Diensten.', 'for the music in the year in review, the server looks up 30-second previews and, for songs without a Spotify cover, replacement album covers. Only song title, album name and artist name are sent, without any reference to you; previews and covers are relayed through this server, your browser does not connect to these services.')}</li>
        <li><b>Wikidata</b> (Wikimedia Foundation, USA) ${L('und – falls eingerichtet –', 'and – if configured –')} <b>Last.fm</b> (Last.fm Ltd., Großbritannien): ${L('zur Einordnung der Bekanntheit von Alben, Songs und Künstlern (Seltenheit im Plattenladen) werden ausschließlich Künstler- und Titelnamen ohne Bezug zu deiner Person abgefragt.', 'to rate how well-known albums, songs and artists are (rarity in the record shop), only artist and title names are queried, without any reference to you.')}</li>
        <li>${L('Falls eingerichtet:', 'If configured:')} <b>YouTube</b> (Google Ireland Ltd. / Google LLC): ${L('für Musikvideos in der Now Playing Stage sucht der Server mit Interpret und Songtitel ein passendes Video, ohne Bezug zu deiner Person. Erst wenn du in der Stage „Abspielen“ wählst, lädt dein Browser das Video über youtube-nocookie.com; dabei erhält Google deine IP-Adresse und Geräteinformationen. Die Wahl kannst du in der Stage jederzeit mit „Video“ ändern.', 'for music videos in the Now Playing Stage, the server searches for a matching video using artist and song title, without any reference to you. Only when you choose “Play” in the stage does your browser load the video via youtube-nocookie.com; Google then receives your IP address and device information. You can change this at any time with “Video” in the stage.')}</li>
        <li>${L('Falls eingerichtet:', 'If configured:')} <b>Ticketmaster</b> (Ticketmaster L.L.C., USA) ${L('bzw.', 'or')} <b>Bandsintown</b> (Bandsintown Inc., USA): ${L('für die Konzert-Tipps sendet der Server die Namen deiner Top-Künstler und den von dir gewählten Ort (Stadt oder auf ca. 1 km gerundete Koordinaten) ohne Bezug zu deiner Person. Den Ort kannst du im Profil jederzeit ändern oder leeren.', 'for concert tips, the server sends the names of your top artists and the location you chose (city or coordinates rounded to about 1 km), without any reference to you. You can change or clear the location in your profile at any time.')}</li>
        <li>${L('Push-Dienst deines Browsers (z. B. Google, Apple oder Mozilla)', 'Your browser’s push service (e.g. Google, Apple or Mozilla)')}: ${L('nur wenn du Benachrichtigungen aktivierst. Gespeichert wird die vom Browser erzeugte Empfangsadresse; die Inhalte sind Ende-zu-Ende verschlüsselt und werden über den Push-Dienst deines Browsers zugestellt. Ausschalten im Profil löscht das Abo.', 'only if you turn on notifications. We store the delivery address created by your browser; contents are end-to-end encrypted and delivered via your browser’s push service. Turning them off in your profile deletes the subscription.')}</li>
        <li><b>MusicBrainz</b> (MetaBrainz Foundation, USA): ${L('zur Genre-Einordnung und für die Musik-Weltkarte (Herkunftsland) werden ausschließlich Künstlernamen ohne Bezug zu deiner Person abgefragt.', 'for genre classification and the music world map (country of origin), only artist names are queried, without any reference to you.')}</li>
      </ul>
      <p>${L(
        'Soweit Anbieter Daten in den USA verarbeiten, erfolgt die Übermittlung auf Grundlage des EU-US Data Privacy Framework (sofern der Anbieter zertifiziert ist) oder der EU-Standardvertragsklauseln (Art. 46 DSGVO).',
        'Where providers process data in the USA, transfers are based on the EU-US Data Privacy Framework (if the provider is certified) or the EU Standard Contractual Clauses (Art. 46 GDPR).',
      )}</p>
      <p>${L(
        'Administratoren dieser Installation sehen zum Betrieb: Benutzername, Spotify-Name, E-Mail, Spotify-ID, Land, Abo-Art, Login-Zeiten mit Browser und die Anzahl deiner Plays und Hörminuten.',
        'Administrators of this installation see, for operating the service: username, Spotify name, email, Spotify ID, country, plan, login times with browser, and your number of plays and listening minutes.',
      )}</p>

      <h2>6. ${L('Cookies und lokaler Speicher', 'Cookies and local storage')}</h2>
      <p>${L(
        'Wir verwenden nur technisch notwendige Cookies (§ 25 Abs. 2 TDDDG): <code>sd_session</code> hält dich angemeldet (signiert, max. 30 Tage) und <code>sd_oauth_state</code> schützt die Spotify-Anmeldung (10 Minuten). Im lokalen Speicher deines Browsers liegen nur Einstellungen wie Sprache, Darstellung und zuletzt geöffneter Tab. Für den Offline-Modus speichert die App außerdem den zuletzt geladenen Stand deiner Statistiken im Browser-Cache dieses Geräts; er wird beim An- und Abmelden gelöscht. Es gibt keine Tracking- oder Werbe-Cookies.',
        'We only use technically necessary cookies (§ 25(2) TDDDG): <code>sd_session</code> keeps you signed in (signed, max. 30 days) and <code>sd_oauth_state</code> protects the Spotify sign-in (10 minutes). Your browser’s local storage only holds settings such as language, appearance and the last opened tab. For offline mode, the app also keeps the last loaded state of your statistics in this device’s browser cache; it is deleted when you sign in or out. There are no tracking or advertising cookies.',
      )}</p>

      <h2>7. ${L('Speicherdauer', 'Retention')}</h2>
      <p>${L(
        'Deine Daten bleiben gespeichert, solange dein Konto besteht; das Login-Protokoll (Zeitpunkt und Browser) wird nach 90 Tagen automatisch gelöscht. Löschst du dein Konto, werden Konto, Hörverlauf, Snapshots, Logins, Freundschaften, Playlists-Einträge, Profilbild, Sammlung, Noten, Studio-Ergebnisse und Benachrichtigungs-Abos sofort gelöscht. Trennst du nur Spotify, bleiben die Hördaten erhalten und kehren beim erneuten Verbinden zurück. Vom Administrator heruntergeladene Backups können Daten enthalten, bis sie gelöscht werden.',
        'Your data is kept as long as your account exists; the login log (time and browser) is deleted automatically after 90 days. If you delete your account, the account, listening history, snapshots, logins, friendships, playlist entries, profile picture, collection, notes, studio results and notification subscriptions are deleted immediately. If you only disconnect Spotify, your listening data is kept and comes back when you reconnect. Backups downloaded by the administrator may contain data until they are deleted.',
      )}</p>

      <h2>8. ${L('Deine Rechte', 'Your rights')}</h2>
      <p>${L(
        'Du hast das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21 DSGVO) sowie auf Widerruf erteilter Einwilligungen (Art. 7 Abs. 3). Den Export (JSON) und die Kontolöschung findest du direkt im Profil. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO).',
        'You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction (Art. 18), data portability (Art. 20) and objection (Art. 21 GDPR), and to withdraw consent (Art. 7(3)). Data export (JSON) and account deletion are available directly in your profile. You may also lodge a complaint with a data protection supervisory authority (Art. 77 GDPR).',
      )}</p>

      <h2>9. ${L('Sicherheit', 'Security')}</h2>
      <p>${L(
        'Verbindungen sind per HTTPS verschlüsselt, Passwörter werden mit scrypt gehasht, Sitzungen sind signiert und Anmeldeversuche werden begrenzt.',
        'Connections are encrypted via HTTPS, passwords are hashed with scrypt, sessions are signed and sign-in attempts are rate-limited.',
      )}</p>`;
  }

  fetch('/api/legal')
    .then((r) => r.json())
    .then((c) => {
      const note = !de ? `<p class="legal-note">${esc(I.t('legal.enNote'))}</p>` : '';
      el.innerHTML = note + privacy(c);
      document.title = `${L('Datenschutz', 'Privacy')} · SoundWave`;
    })
    .catch(() => { el.textContent = 'Error'; });
})();
