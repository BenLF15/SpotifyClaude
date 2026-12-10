# Hinweise für Claude

- **Nur bei wichtigen Neuerungen** (neue Funktion, großer sichtbarer Umbau) einen neuen Eintrag oben in
  `public/assets/changelog.js` mit `major: true` ergänzen (neue, aufsteigende `id`, heutiges `date`, 1–4 kurze Punkte
  mit Icon, Titel `t` und einem knappen Satz `d` in allen 7 Sprachen [de, en, fr, es, it, sv, da], optional `go` zum
  Ausprobieren). Nur diese Einträge erscheinen beim nächsten Öffnen einmalig im Pop-up „Neu in Spotlfy“ – vom Nutzer
  ausdrücklich so gewünscht. Kleine Anpassungen, Design-Feinschliff und Bugfixes bekommen keinen Eintrag.
- Danach den Cache-Parameter `?v=…` in `public/*.html` hochzählen, damit Browser die neuen Dateien laden.
- Neue UI-Texte immer in `public/assets/i18n.js` in allen 7 Sprachen anlegen.
- Nach jedem Push auf den Arbeits-Branch diesen automatisch auch nach `main` übernehmen
  (Fast-Forward: `git push origin HEAD:main`), damit Render deployt – vom Nutzer ausdrücklich so gewünscht.
  Lässt sich `main` nicht vorspulen (eigene Commits auf `main`), erst `origin/main` in den Branch mergen.

## App-Icons & Startbildschirm (gilt für alle Builds/Projekte)
- Startbildschirm (Splash) immer **randlos im Vollbild**: Der Hintergrund des Icons, das der Splash nutzt
  (PWA: `maskable`-Icon; native Android: Splash-/Adaptive-Icon-Hintergrund; iOS: Launch-Screen), muss **exakt**
  dieselbe einfarbige Farbe haben wie die Splash-Hintergrundfarbe (`background_color` im Manifest bzw.
  `windowSplashScreenBackground`). Kein Verlauf, keine Vignette, kein eigener Kasten im Icon – sonst erscheint das
  Logo in einem sichtbaren Kasten statt auf einem durchgehenden Vollbild.
- Logo im sicheren Bereich (~60 % der Fläche) zentrieren; Hintergrundfarbe = `theme_color`/App-Hintergrund,
  damit der Übergang vom Splash in die App nahtlos ist.
- Beim Ändern eines Icons die Icon-URL mit `?v=…` versionieren (erzwingt das WebAPK-Update) und den Nutzer
  darauf hinweisen, dass Android das Icon erst nach einiger Zeit oder nach Neuinstallation übernimmt.
