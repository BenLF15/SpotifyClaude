/* Spotlfy – Neuigkeiten („Was ist neu?“).
   Nur WICHTIGE Neuerungen (neue Funktion, großer sichtbarer Umbau) bekommen hier oben einen Eintrag mit
   major: true – nur die erscheinen im Pop-up. Kleine Anpassungen und Fixes brauchen keinen Eintrag
   (ältere Einträge ohne major bleiben als Verlauf stehen, werden aber nicht mehr angezeigt). Aufbau:
   - id: eindeutig und aufsteigend (Datum + Buchstabe), date: 'YYYY-MM-DD'
   - items: höchstens 4–5 kurze Punkte, je Icon, Titel (t) und ein knapper Satz (d) in allen 7 Sprachen
     [de, en, fr, es, it, sv, da]; optional go: Bereich zum Ausprobieren
     ('overview', 'top', 'times', 'genres', 'trends', 'history', 'wrapped', 'friends', 'profile', 'glass', 'records').
   Nutzer sehen beim nächsten Öffnen einmalig ein Pop-up mit allen Einträgen, die sie noch nicht kennen. */
window.SpotlfyNews = [
  {
    id: '2026-12-16b',
    date: '2026-12-16',
    major: true,
    items: [
      {
        icon: '🎚️',
        t: ['Song-Story neu erzählt', 'Song story, retold', 'Story du titre, réécrite', 'La historia, contada de nuevo', 'La storia del brano, riscritta', 'Låtstoryn, omberättad', 'Sangstoryen, genfortalt'],
        d: ['5 bis 8 Kapitel zu Geschichte, Samples und Credits – plus deine Zahlen zum Song und jedes Mal andere Formulierungen.', '5 to 8 chapters on history, samples and credits – plus your own stats and fresh wording every time.', '5 à 8 chapitres sur l’histoire, les samples et les crédits – avec tes chiffres et des formulations variées.', 'De 5 a 8 capítulos sobre historia, samples y créditos, con tus cifras y textos que cambian.', 'Da 5 a 8 capitoli su storia, campioni e crediti – con i tuoi numeri e frasi sempre diverse.', '5–8 kapitel om historia, samplingar och medverkande – plus din statistik och nya formuleringar.', '5–8 kapitler om historie, samples og medvirkende – plus dine tal og nye formuleringer.'],
        go: 'overview',
      },
      {
        icon: '✨',
        t: ['Eigene Icons', 'Custom icons', 'Icônes maison', 'Iconos propios', 'Icone su misura', 'Egna ikoner', 'Egne ikoner'],
        d: ['Statt Emojis zeigt Spotlfy jetzt eigene, zweifarbige Icons in der Akzentfarbe.', 'Instead of emojis Spotlfy now shows its own two-tone icons in your accent colour.', 'À la place des emojis, Spotlfy affiche ses propres icônes bicolores.', 'En lugar de emojis, Spotlfy muestra iconos propios a dos tonos.', 'Al posto delle emoji, Spotlfy mostra icone proprie bicolori.', 'I stället för emojis visar Spotlfy nu egna tvåfärgade ikoner.', 'I stedet for emojis viser Spotlfy nu egne tofarvede ikoner.'],
      },
    ],
  },
  {
    id: '2026-12-16a',
    date: '2026-12-16',
    major: true,
    items: [
      {
        icon: '🎚️',
        t: ['Song der Woche: die Story', 'Song of the week: the story', 'Titre de la semaine : l’histoire', 'Canción de la semana: la historia', 'Brano della settimana: la storia', 'Veckans låt: historien', 'Ugens sang: historien'],
        d: ['Dein meistgehörter Song der Woche als Story: Entstehung, Samples zum Anhören, Credits, Geschichte und Bedeutung.', 'Your most played song of the week as a story: how it was made, samples to listen to, credits, history and meaning.', 'Ton titre le plus écouté de la semaine en story : création, samples à écouter, crédits, histoire et sens.', 'Tu canción más escuchada de la semana como historia: creación, samples para escuchar, créditos, historia y significado.', 'Il tuo brano più ascoltato della settimana come storia: nascita, campioni da ascoltare, crediti, storia e significato.', 'Veckans mest spelade låt som story: hur den gjordes, samplingar att lyssna på, medverkande, historia och betydelse.', 'Ugens mest spillede sang som story: tilblivelse, samples at lytte til, medvirkende, historie og betydning.'],
        go: 'overview',
      },
    ],
  },
  {
    id: '2026-12-15a',
    date: '2026-12-15',
    major: true,
    items: [
      {
        icon: '📶',
        t: ['Schnell trotz schwachem Netz', 'Fast even on a weak connection', 'Rapide même avec un réseau faible', 'Rápido incluso con mala conexión', 'Veloce anche con rete debole', 'Snabb även med svagt nät', 'Hurtig selv med svagt net'],
        d: ['Bei schlechter Verbindung öffnet Spotlfy nach kurzer Zeit automatisch mit dem gespeicherten Stand und lädt neue Daten im Hintergrund nach.', 'On a poor connection Spotlfy opens with your saved data after a moment and loads new data in the background.', 'Avec une mauvaise connexion, Spotlfy s’ouvre vite avec les données enregistrées et charge les nouvelles en arrière-plan.', 'Con mala conexión, Spotlfy se abre enseguida con los datos guardados y carga los nuevos en segundo plano.', 'Con una connessione scarsa, Spotlfy si apre subito con i dati salvati e carica quelli nuovi in background.', 'Vid dålig anslutning öppnas Spotlfy snabbt med sparade data och laddar nya i bakgrunden.', 'Ved dårlig forbindelse åbner Spotlfy hurtigt med gemte data og henter nye i baggrunden.'],
      },
    ],
  },
  {
    id: '2026-12-12a',
    date: '2026-12-12',
    major: true,
    items: [
      {
        icon: '🎯',
        t: ['Tagesfrage: echtes Musikwissen', 'Daily question: real music knowledge', 'Question du jour : vraie culture musicale', 'Pregunta del día: cultura musical de verdad', 'Domanda del giorno: vera cultura musicale', 'Dagens fråga: riktig musikkunskap', 'Dagens spørgsmål: ægte musikviden'],
        d: ['Deutlich schwerer und passend zu deinem Geschmack: Erscheinungsjahre, Alben, Features, Herkunft, Gründungsjahre, Hits und aktuelle Charts deiner Künstler.', 'Much harder and tailored to your taste: release years, albums, features, origins, founding years, hits and current charts of your artists.', 'Bien plus difficile et adaptée à tes goûts : années de sortie, albums, featurings, origines, dates de création, tubes et charts actuels de tes artistes.', 'Mucho más difícil y a tu gusto: años de lanzamiento, álbumes, colaboraciones, origen, año de formación, éxitos y listas actuales de tus artistas.', 'Molto più difficile e su misura: anni di uscita, album, featuring, provenienza, anni di fondazione, hit e classifiche attuali dei tuoi artisti.', 'Mycket svårare och efter din smak: utgivningsår, album, gästartister, ursprung, startår, hits och aktuella listor för dina artister.', 'Meget sværere og efter din smag: udgivelsesår, albums, gæsteoptrædener, oprindelse, startår, hits og aktuelle hitlister for dine kunstnere.'],
        go: 'records',
      },
    ],
  },
  {
    id: '2026-12-10d',
    date: '2026-12-10',
    items: [
      {
        icon: '⏭️',
        t: ['Schneller skippen', 'Faster skipping', 'Passer plus vite', 'Saltar más rápido', 'Salto più rapido', 'Snabbare skippning', 'Hurtigere skip'],
        d: ['„Läuft gerade“ zeigt den neuen Song sofort bzw. nach wenigen Sekunden statt erst nach bis zu 20 s – auch beim mehrfachen Skippen.', '“Now playing” shows the new song instantly or within seconds instead of up to 20 s – even when skipping several times.', '« En cours » affiche le nouveau titre aussitôt ou en quelques secondes au lieu de 20 s – même en passant plusieurs titres.', '«Sonando ahora» muestra la nueva canción al instante o en pocos segundos en lugar de hasta 20 s, también al saltar varias veces.', '«In riproduzione» mostra il nuovo brano subito o in pochi secondi invece che fino a 20 s – anche saltando più volte.', '”Spelas nu” visar den nya låten direkt eller inom några sekunder i stället för upp till 20 s – även vid flera skipp.', '“Afspilles nu” viser den nye sang med det samme eller inden for få sekunder i stedet for op til 20 s – også ved flere skip.'],
        go: 'overview',
      },
      {
        icon: '⏮️',
        t: ['Zurück auch auf dem Handy', 'Back button on phones too', 'Retour aussi sur mobile', 'Atrás también en el móvil', 'Indietro anche sul telefono', 'Bakåt även på mobilen', 'Tilbage også på mobilen'],
        d: ['Mit Spotify Premium gibt es in „Läuft gerade“ jetzt auch auf schmalen Bildschirmen ⏮.', 'With Spotify Premium, “Now playing” now has ⏮ on narrow screens as well.', 'Avec Spotify Premium, « En cours » propose désormais ⏮ aussi sur les petits écrans.', 'Con Spotify Premium, «Sonando ahora» tiene ⏮ también en pantallas estrechas.', 'Con Spotify Premium, «In riproduzione» ha ⏮ anche sugli schermi stretti.', 'Med Spotify Premium finns ⏮ i ”Spelas nu” nu även på smala skärmar.', 'Med Spotify Premium har “Afspilles nu” nu også ⏮ på smalle skærme.'],
        go: 'overview',
      },
    ],
  },
  {
    id: '2026-12-10c',
    date: '2026-12-10',
    items: [
      {
        icon: '🌈',
        t: ['Stage in kräftigen Farben', 'Stage in vivid colours', 'Stage aux couleurs vives', 'Stage con colores intensos', 'Stage dai colori vivaci', 'Stage i starka färger', 'Stage i stærke farver'],
        d: ['Flüssigmarmor, Seidenwellen, Laser im Nebel, goldener Spot, Neon-Gitterberge und Funkenregen – leuchtend wie die Entwürfe, Farben aus dem Cover.', 'Liquid marble, silk waves, lasers in haze, a golden spot, neon wireframe peaks and spark showers – as bright as the concepts, coloured by the cover.', 'Marbre liquide, vagues de soie, lasers dans la brume, spot doré, montagnes néon et pluie d’étincelles – lumineux comme les maquettes, aux couleurs de la pochette.', 'Mármol líquido, ondas de seda, láseres en la niebla, foco dorado, montañas de neón y lluvia de chispas: tan brillantes como los bocetos, con los colores de la portada.', 'Marmo liquido, onde di seta, laser nella nebbia, spot dorato, montagne al neon e pioggia di scintille – luminosi come i bozzetti, con i colori della copertina.', 'Flytande marmor, sidenvågor, laser i dimma, gyllene spot, neonberg och gnistregn – lika starka som skisserna, färgade av omslaget.', 'Flydende marmor, silkebølger, lasere i tåge, gylden spot, neonbjerge og gnistregn – lige så stærke som skitserne, farvet af coveret.'],
      },
    ],
  },
  {
    id: '2026-12-10b',
    date: '2026-12-10',
    major: true,
    items: [
      {
        icon: '💿',
        t: ['8 neue Stage-Designs', '8 new Stage designs', '8 nouveaux designs du Stage', '8 nuevos diseños del Stage', '8 nuovi design dello Stage', '8 nya Stage-designer', '8 nye Stage-designs'],
        d: ['Plattenteller, Kaleidoskop, Tinte im Wasser, Polarlicht, Lavalampe, VHS-Glitch, Equalizer-Kreis und Unterwasser – jetzt 13 Designs, die sich jedem Song anpassen.', 'Turntable, Kaleidoscope, Ink in Water, Aurora, Lava Lamp, VHS Glitch, Equalizer Ring and Underwater – now 13 designs that adapt to every song.', 'Platine vinyle, Kaléidoscope, Encre dans l’eau, Aurore boréale, Lampe à lave, Glitch VHS, Cercle égaliseur et Sous l’eau – 13 designs qui s’adaptent à chaque titre.', 'Tocadiscos, Caleidoscopio, Tinta en el agua, Aurora boreal, Lámpara de lava, Glitch VHS, Anillo ecualizador y Bajo el agua: ya son 13 diseños que se adaptan a cada canción.', 'Giradischi, Caleidoscopio, Inchiostro nell’acqua, Aurora boreale, Lampada lava, Glitch VHS, Anello equalizzatore e Sott’acqua – ora 13 design che si adattano a ogni brano.', 'Skivspelare, Kalejdoskop, Bläck i vatten, Norrsken, Lavalampa, VHS-glitch, Equalizer-ring och Under vatten – nu 13 designer som anpassar sig efter varje låt.', 'Pladespiller, Kalejdoskop, Blæk i vand, Nordlys, Lavalampe, VHS-glitch, Equalizer-ring og Under vandet – nu 13 designs, der tilpasser sig hver sang.'],
      },
      {
        icon: '🌸',
        t: ['Neue Genre-Welten', 'New genre worlds', 'Nouveaux mondes musicaux', 'Nuevos mundos de género', 'Nuovi mondi di genere', 'Nya genrevärldar', 'Nye genreverdener'],
        d: ['Wüste bei Nacht, Kirschblüten und Gewitter mit Blitzen im Takt.', 'Desert at night, cherry blossoms and a thunderstorm with lightning on the beat.', 'Désert de nuit, cerisiers en fleurs et orage avec éclairs en rythme.', 'Desierto nocturno, cerezos en flor y tormenta con rayos al ritmo.', 'Deserto di notte, ciliegi in fiore e temporale con fulmini a tempo.', 'Öken om natten, körsbärsblom och åskväder med blixtar i takt.', 'Ørken om natten, kirsebærblomster og tordenvejr med lyn i takt.'],
      },
    ],
  },
  {
    id: '2026-12-10a',
    date: '2026-12-10',
    major: true,
    items: [
      {
        icon: '🎨',
        t: ['Neue Stage-Designs', 'New Stage designs', 'Nouveaux designs du Stage', 'Nuevos diseños del Stage', 'Nuovi design dello Stage', 'Nya Stage-designer', 'Nye Stage-designs'],
        d: ['Flüssige Farbe, Bühnenlicht, Klang-Landschaft, Cover-Partikel und Genre-Welten ersetzen die alten Szenen.', 'Liquid Colour, Stage Lights, Sound Terrain, Cover Particles and Genre Worlds replace the old scenes.', 'Couleur liquide, Lumières de scène, Paysage sonore, Particules de pochette et Mondes musicaux remplacent les anciennes scènes.', 'Color líquido, Luces de escenario, Paisaje sonoro, Partículas de portada y Mundos de género sustituyen a las escenas anteriores.', 'Colore liquido, Luci di scena, Paesaggio sonoro, Particelle di copertina e Mondi di genere sostituiscono le vecchie scene.', 'Flytande färg, Scenljus, Ljudlandskap, Omslagspartiklar och Genrevärldar ersätter de gamla scenerna.', 'Flydende farve, Scenelys, Lydlandskab, Coverpartikler og Genreverdener erstatter de gamle scener.'],
      },
      {
        icon: '🎶',
        t: ['Passt sich jedem Song an', 'Adapts to every song', 'S’adapte à chaque titre', 'Se adapta a cada canción', 'Si adatta a ogni brano', 'Anpassar sig efter varje låt', 'Tilpasser sig hver sang'],
        d: ['Design, Farben, Tempo und Details kommen bei jedem Song neu aus Cover, Genre, Energie und Titel – Weihnachtslieder bekommen die Winterwelt.', 'Design, colours, tempo and details are derived anew for each song from its cover, genre, energy and title – Christmas songs get the winter world.', 'Design, couleurs, tempo et détails se recalculent à chaque titre selon la pochette, le genre, l’énergie et le titre – les chants de Noël ont droit au monde d’hiver.', 'Diseño, colores, tempo y detalles se generan en cada canción a partir de la portada, el género, la energía y el título; los villancicos reciben el mundo invernal.', 'Design, colori, tempo e dettagli si ricavano per ogni brano da copertina, genere, energia e titolo – le canzoni di Natale ricevono il mondo invernale.', 'Design, färger, tempo och detaljer tas fram på nytt för varje låt ur omslag, genre, energi och titel – julsånger får vintervärlden.', 'Design, farver, tempo og detaljer udledes på ny for hver sang ud fra cover, genre, energi og titel – julesange får vinterverdenen.'],
      },
      {
        icon: '✨',
        t: ['Touch-Effekte bleiben', 'Touch effects stay', 'Les effets tactiles restent', 'Los efectos táctiles siguen', 'Gli effetti al tocco restano', 'Touch-effekterna finns kvar', 'Touch-effekterne bliver'],
        d: ['Tippen und Wischen auf der Stage funktionieren wie gewohnt.', 'Tapping and swiping on the Stage work as before.', 'Toucher et glisser sur le Stage fonctionnent comme avant.', 'Tocar y deslizar en el Stage funciona como siempre.', 'Toccare e scorrere sullo Stage funziona come prima.', 'Tryck och svep på Stage fungerar som vanligt.', 'Tryk og swipe på Stage virker som før.'],
      },
    ],
  },
  {
    id: '2026-12-08t',
    date: '2026-12-08',
    items: [
      {
        icon: '🕰️',
        t: ['„Heute vor einem Jahr“ im Verlauf', '“On this day” in history', '« Ce jour-là » dans l’historique', '«Tal día como hoy» en el historial', '«Accadde oggi» nella cronologia', '”Den här dagen” i historiken', '”På denne dag” i historikken'],
        d: ['Der Song steht nur am Wechseltag (montags) auf der Startseite, danach findest du ihn oben im Verlauf.', 'The song shows on the home page only on the day it changes (Monday); after that you’ll find it at the top of your history.', 'Le titre n’apparaît sur l’accueil que le jour où il change (lundi) ; ensuite, il est en haut de l’historique.', 'La canción solo aparece en el inicio el día que cambia (lunes); después la encontrarás arriba en el historial.', 'Il brano compare in home solo il giorno in cui cambia (lunedì); poi lo trovi in cima alla cronologia.', 'Låten visas på startsidan bara den dag den byts (måndag); sedan hittar du den överst i historiken.', 'Sangen vises kun på forsiden den dag, den skifter (mandag); derefter finder du den øverst i historikken.'],
        go: 'history',
      },
    ],
  },
  {
    id: '2026-12-08s',
    date: '2026-12-08',
    items: [
      {
        icon: '🔔',
        t: ['Echte Schlittenglocken', 'Real sleigh bells', 'De vrais grelots', 'Cascabeles de verdad', 'Veri sonagli', 'Riktiga bjällror', 'Ægte kanebjælder'],
        d: ['Im Adventskalender klingen jetzt echte Glocken statt Pieptönen.', 'The advent calendar now plays real bells instead of beeps.', 'Le calendrier de l’Avent joue maintenant de vrais grelots au lieu de bips.', 'El calendario de Adviento suena ahora con cascabeles reales en lugar de pitidos.', 'Il calendario dell’Avvento ora suona con veri sonagli invece dei bip.', 'Adventskalendern spelar nu riktiga bjällror i stället för pip.', 'Julekalenderen spiller nu ægte bjælder i stedet for bip.'],
        go: 'overview',
      },
      {
        icon: '🫧',
        t: ['Glas-Hintergrund nach Jahreszeit', 'Seasonal glass background', 'Fond verre de saison', 'Fondo de cristal según la estación', 'Sfondo vetro stagionale', 'Glasbakgrund efter årstid', 'Glasbaggrund efter årstid'],
        d: ['Bei Liquid Glass wechseln die Farben im Hintergrund jeden Monat – im Dezember weihnachtlich, im Sommer sonnig.', 'With Liquid Glass the background colours change every month – festive in December, sunny in summer.', 'Avec Liquid Glass, les couleurs du fond changent chaque mois – festives en décembre, ensoleillées en été.', 'Con Liquid Glass, los colores del fondo cambian cada mes: navideños en diciembre, soleados en verano.', 'Con Liquid Glass i colori di sfondo cambiano ogni mese – natalizi a dicembre, solari d’estate.', 'Med Liquid Glass byter bakgrundsfärgerna varje månad – juliga i december, soliga på sommaren.', 'Med Liquid Glass skifter baggrundsfarverne hver måned – julede i december, solrige om sommeren.'],
        go: 'profile',
      },
      {
        icon: '📱',
        t: ['Schönerer Startbildschirm', 'Nicer splash screen', 'Écran de démarrage plus joli', 'Pantalla de inicio más bonita', 'Schermata iniziale più bella', 'Snyggare startskärm', 'Pænere startskærm'],
        d: ['Das Logo erscheint beim Öffnen ohne Kasten auf dem ganzen Bildschirm.', 'The logo now appears without a box on the full screen when opening.', 'Le logo s’affiche désormais sans cadre sur tout l’écran à l’ouverture.', 'Al abrir, el logo aparece sin recuadro en toda la pantalla.', 'All’apertura il logo appare senza riquadro su tutto lo schermo.', 'Logotypen visas nu utan ruta över hela skärmen vid start.', 'Logoet vises nu uden kasse på hele skærmen ved åbning.'],
      },
    ],
  },
  {
    id: '2026-12-08r',
    date: '2026-12-08',
    items: [
      {
        icon: '🎁',
        t: ['Adventskalender als Geschenke', 'Advent calendar as gifts', 'Calendrier de l’Avent en cadeaux', 'Calendario de Adviento con regalos', 'Calendario dell’Avvento a regali', 'Adventskalender med paket', 'Julekalender med gaver'],
        d: ['24 eingepackte Geschenke, leiser Schneefall und Glöckchen im Hintergrund – der Ton lässt sich mit der Glocke oben ausschalten.', '24 wrapped gifts, gentle snowfall and soft bells in the background – mute them with the bell at the top.', '24 cadeaux emballés, une neige légère et des clochettes en fond – coupe le son avec la cloche en haut.', '24 regalos envueltos, nieve suave y cascabeles de fondo; silencia el sonido con la campana de arriba.', '24 regali incartati, neve leggera e campanelli in sottofondo – disattiva l’audio con la campanella in alto.', '24 inslagna paket, lätt snöfall och bjällror i bakgrunden – stäng av ljudet med klockan högst upp.', '24 indpakkede gaver, let snefald og bjælder i baggrunden – slå lyden fra med klokken øverst.'],
        go: 'overview',
      },
    ],
  },
  {
    id: '2026-12-08q',
    date: '2026-12-08',
    major: true,
    items: [
      {
        icon: '🎄',
        t: ['Musik-Adventskalender', 'Music advent calendar', 'Calendrier de l’Avent musical', 'Calendario de Adviento musical', 'Calendario dell’Avvento musicale', 'Musikalisk adventskalender', 'Musik-julekalender'],
        d: ['Bis Heiligabend jeden Tag ein Türchen mit etwas über deine Musik – vergessene Lieblingssongs inklusive – und Noten für deine Sammlung.', 'Until Christmas Eve, one door a day with something about your music – forgotten favourites included – plus notes for your collection.', 'Jusqu’au 24, une case par jour avec un détail sur ta musique – y compris des favoris oubliés – et des notes pour ta collection.', 'Hasta Nochebuena, una ventanita al día con algo sobre tu música –incluidas canciones favoritas olvidadas– y notas para tu colección.', 'Fino alla Vigilia, una finestrella al giorno con qualcosa sulla tua musica – compresi preferiti dimenticati – e note per la tua collezione.', 'Fram till julafton en lucka om dagen med något om din musik – bortglömda favoriter inräknade – och noter till din samling.', 'Frem til juleaften en låge om dagen med noget om din musik – også glemte favoritter – og noder til din samling.'],
        go: 'overview',
      },
    ],
  },
  {
    id: '2026-12-08p',
    date: '2026-12-08',
    items: [
      {
        icon: '🗺️',
        t: ['Weltkarte aufgeräumt', 'World map tidied up', 'Carte du monde allégée', 'Mapa del mundo más ordenado', 'Mappa del mondo più ordinata', 'Världskartan städad', 'Verdenskortet ryddet op'],
        d: ['Auf der Startseite steht nur noch die Karte. Tippe darauf für Länder, Künstler und Tipps.', 'The home page now shows just the map. Tap it for countries, artists and tips.', 'L’accueil n’affiche plus que la carte. Touche-la pour les pays, artistes et idées.', 'En el inicio solo aparece el mapa. Tócalo para ver países, artistas y sugerencias.', 'In home c’è solo la mappa. Toccala per paesi, artisti e consigli.', 'Startsidan visar nu bara kartan. Tryck på den för länder, artister och tips.', 'Forsiden viser nu kun kortet. Tryk på det for lande, kunstnere og tips.'],
        go: 'overview',
      },
    ],
  },
  {
    id: '2026-12-08o',
    date: '2026-12-08',
    items: [
      {
        icon: '🔒',
        t: ['Mehr Datenschutz', 'More privacy', 'Plus de confidentialité', 'Más privacidad', 'Più privacy', 'Mer integritet', 'Mere privatliv'],
        d: ['Login-Protokolle werden nach 90 Tagen gelöscht, der Export enthält jetzt alle deine Daten und die Datenschutzerklärung ist aktualisiert.', 'Login logs are deleted after 90 days, the export now contains all your data and the privacy policy has been updated.', 'Les journaux de connexion sont supprimés après 90 jours, l’export contient toutes tes données et la politique de confidentialité est à jour.', 'Los registros de inicio de sesión se borran a los 90 días, la exportación incluye todos tus datos y la política de privacidad está actualizada.', 'I registri di accesso vengono eliminati dopo 90 giorni, l’esportazione contiene tutti i tuoi dati e l’informativa privacy è aggiornata.', 'Inloggningsloggar raderas efter 90 dagar, exporten innehåller nu alla dina data och integritetspolicyn är uppdaterad.', 'Login-logs slettes efter 90 dage, eksporten indeholder nu alle dine data, og privatlivspolitikken er opdateret.'],
        go: 'profile',
      },
    ],
  },
  {
    id: '2026-12-08n',
    date: '2026-12-08',
    major: true,
    items: [
      {
        icon: '🗺️',
        t: ['Musik-Weltkarte', 'Music world map', 'Carte musicale du monde', 'Mapa musical del mundo', 'Mappa musicale del mondo', 'Musikvärldskarta', 'Musikverdenskort'],
        d: ['Auf der Startseite siehst du jetzt, aus welchen Ländern deine Künstler kommen. Tippe auf ein Land für die Künstler von dort.', 'The home page now shows which countries your artists come from. Tap a country to see its artists.', 'La page d’accueil montre désormais de quels pays viennent tes artistes. Touche un pays pour voir ses artistes.', 'La página de inicio muestra ahora de qué países vienen tus artistas. Toca un país para ver sus artistas.', 'La home ora mostra da quali paesi vengono i tuoi artisti. Tocca un paese per vederne gli artisti.', 'Startsidan visar nu vilka länder dina artister kommer från. Tryck på ett land för att se artisterna.', 'Forsiden viser nu, hvilke lande dine kunstnere kommer fra. Tryk på et land for at se kunstnerne.'],
        go: 'overview',
      },
      {
        icon: '🧭',
        t: ['Neue Länder entdecken', 'Discover new countries', 'Découvrir de nouveaux pays', 'Descubre países nuevos', 'Scopri nuovi paesi', 'Upptäck nya länder', 'Opdag nye lande'],
        d: ['Jede Woche drei Tipps aus Ländern, aus denen du noch nichts gehört hast.', 'Every week, three tips from countries you haven’t listened to yet.', 'Chaque semaine, trois idées de pays que tu n’as encore jamais écoutés.', 'Cada semana, tres sugerencias de países que aún no has escuchado.', 'Ogni settimana tre consigli da paesi che non hai ancora ascoltato.', 'Varje vecka tre tips från länder du inte har lyssnat på än.', 'Hver uge tre tips fra lande, du ikke har lyttet til endnu.'],
        go: 'overview',
      },
    ],
  },
  {
    id: '2026-12-08m',
    date: '2026-12-08',
    major: true,
    items: [
      {
        icon: '🌙',
        t: ['Nacht- & Uhrmodus', 'Night & clock mode', 'Mode nuit & horloge', 'Modo noche y reloj', 'Modalità notte e orologio', 'Natt- & klockläge', 'Nat- & urtilstand'],
        d: ['Tippe oben auf den Mond: große Uhr, aktueller Song mit Steuerung, gedimmtes warmes Licht – ideal für den Nachttisch.', 'Tap the moon at the top: a big clock, the current song with controls and dimmed warm light – made for the bedside.', 'Touche la lune en haut : grande horloge, morceau en cours avec commandes et lumière chaude tamisée – idéal pour la table de chevet.', 'Toca la luna arriba: reloj grande, canción actual con controles y luz cálida atenuada, ideal para la mesilla.', 'Tocca la luna in alto: orologio grande, brano in corso con comandi e luce calda soffusa – perfetto sul comodino.', 'Tryck på månen högst upp: stor klocka, aktuell låt med kontroller och dämpat varmt ljus – perfekt för nattduksbordet.', 'Tryk på månen øverst: stort ur, aktuel sang med betjening og dæmpet varmt lys – perfekt til natbordet.'],
      },
      {
        icon: '⏾',
        t: ['Sleep-Timer', 'Sleep timer', 'Minuterie de sommeil', 'Temporizador de apagado', 'Timer di spegnimento', 'Insomningstimer', 'Sove-timer'],
        d: ['Im Nachtmodus pausiert Spotify nach 15–90 Minuten oder am Ende des Titels.', 'In night mode, Spotify pauses after 15–90 minutes or at the end of the track.', 'En mode nuit, Spotify se met en pause après 15 à 90 minutes ou à la fin du titre.', 'En modo noche, Spotify se pausa tras 15–90 minutos o al final de la pista.', 'In modalità notte Spotify va in pausa dopo 15–90 minuti o a fine brano.', 'I nattläget pausas Spotify efter 15–90 minuter eller när spåret slutar.', 'I nattilstand sættes Spotify på pause efter 15–90 minutter eller når nummeret slutter.'],
      },
    ],
  },
  {
    id: '2026-12-08l',
    date: '2026-12-08',
    items: [
      {
        icon: '🎨',
        t: ['Eigenes Icon auch im einheitlichen Stil', 'Own icon in themed style too', 'Icône propre aussi en style uniforme', 'Icono propio también en estilo uniforme', 'Icona propria anche in stile uniforme', 'Egen ikon även i enhetlig stil', 'Eget ikon også i ensartet stil'],
        d: ['Nutzt dein Startbildschirm einfarbige Icons, zeigt Spotlfy jetzt sein eigenes Symbol. App einmal vom Startbildschirm entfernen und neu hinzufügen.', 'If your home screen uses single-colour icons, Spotlfy now shows its own symbol. Remove the app from your home screen once and add it again.', 'Si ton écran d’accueil utilise des icônes monochromes, Spotlfy affiche désormais son propre symbole. Retire l’app de l’écran d’accueil puis rajoute-la.', 'Si tu pantalla de inicio usa iconos monocromos, Spotlfy muestra ahora su propio símbolo. Quita la app de la pantalla de inicio y vuelve a añadirla.', 'Se la schermata Home usa icone monocromatiche, Spotlfy ora mostra il proprio simbolo. Rimuovi l’app dalla Home e aggiungila di nuovo.', 'Om hemskärmen använder enfärgade ikoner visar Spotlfy nu sin egen symbol. Ta bort appen från hemskärmen och lägg till den igen.', 'Hvis din hjemmeskærm bruger ensfarvede ikoner, viser Spotlfy nu sit eget symbol. Fjern appen fra hjemmeskærmen, og tilføj den igen.'],
      },
    ],
  },
  {
    id: '2026-12-08k',
    date: '2026-12-08',
    items: [
      {
        icon: '🧹',
        t: ['Android-Widget entfernt', 'Android widget removed', 'Widget Android retiré', 'Widget de Android eliminado', 'Widget Android rimosso', 'Android-widgeten borttagen', 'Android-widgetten fjernet'],
        d: ['Das Android-Widget gibt es nicht mehr; gekoppelte Geräte wurden gelöscht. Die Widget-App kannst du deinstallieren.', 'The Android widget is gone; paired devices were deleted. You can uninstall the widget app.', 'Le widget Android n’existe plus ; les appareils associés ont été supprimés. Tu peux désinstaller l’app.', 'El widget de Android ya no existe; los dispositivos vinculados se han borrado. Puedes desinstalar la app.', 'Il widget Android non c’è più; i dispositivi associati sono stati eliminati. Puoi disinstallare l’app.', 'Android-widgeten finns inte längre; kopplade enheter har raderats. Du kan avinstallera appen.', 'Android-widgetten findes ikke længere; forbundne enheder er slettet. Du kan afinstallere appen.'],
      },
    ],
  },
  {
    id: '2026-12-08i',
    date: '2026-12-08',
    items: [
      {
        icon: '🖥️',
        t: ['Stage ohne Vollbild-Hinweis', 'Stage without full-screen notice', 'Scène sans avis plein écran', 'Escenario sin aviso de pantalla completa', 'Palco senza avviso schermo intero', 'Scenen utan helskärmsmeddelande', 'Scenen uden fuldskærmsbesked'],
        d: ['Auf dem Handy öffnet die Stage nicht mehr automatisch im Vollbild – damit entfällt Chromes Hinweis. Vollbild geht weiter per Knopf.', 'On phones the stage no longer opens in full screen automatically, so Chrome’s notice is gone. Full screen still works via the button.', 'Sur téléphone, la scène ne s’ouvre plus automatiquement en plein écran, donc plus d’avis de Chrome. Le bouton plein écran reste disponible.', 'En el móvil el escenario ya no se abre a pantalla completa automáticamente, así que desaparece el aviso de Chrome. El botón sigue funcionando.', 'Sul telefono il palco non si apre più a schermo intero da solo, quindi niente avviso di Chrome. Lo schermo intero resta disponibile col pulsante.', 'På mobilen öppnas scenen inte längre automatiskt i helskärm, så Chromes meddelande försvinner. Helskärm finns kvar via knappen.', 'På mobilen åbner scenen ikke længere automatisk i fuld skærm, så Chromes besked forsvinder. Fuld skærm virker stadig via knappen.'],
      },
    ],
  },
  {
    id: '2026-12-08g',
    date: '2026-12-08',
    items: [
      {
        icon: '🌊',
        t: ['Tippen bewegt den Hintergrund', 'Taps move the background', 'Le toucher fait réagir le fond', 'Al tocar, el fondo reacciona', 'Il tocco muove lo sfondo', 'Tryck får bakgrunden att reagera', 'Tryk får baggrunden til at reagere'],
        d: ['Jeder Tipp schickt eine kurze Druckwelle durch den Hintergrund und lässt die Szene aufleuchten – auch beim Musikvideo.', 'Every tap sends a short shockwave through the background and makes the scene flare up – music videos too.', 'Chaque toucher envoie une courte onde de choc dans le fond et fait briller la scène – clips compris.', 'Cada toque envía una breve onda expansiva por el fondo y hace brillar la escena, también con videoclips.', 'Ogni tocco manda una breve onda d’urto nello sfondo e fa brillare la scena – anche con i video musicali.', 'Varje tryck skickar en kort tryckvåg genom bakgrunden och får scenen att lysa upp – även med musikvideo.', 'Hvert tryk sender en kort trykbølge gennem baggrunden og får scenen til at lyse op – også med musikvideo.'],
      },
    ],
  },
  {
    id: '2026-12-08f',
    date: '2026-12-08',
    items: [
      {
        icon: '✨',
        t: ['Tipp-Effekte auf der Stage', 'Tap effects on the stage', 'Effets au toucher sur la scène', 'Efectos al tocar en el escenario', 'Effetti al tocco sul palco', 'Tryckeffekter på scenen', 'Tryk-effekter på scenen'],
        d: ['Tippe auf die Stage: Funken, Wellen oder Konfetti in den Cover-Farben – beim Ziehen eine Leuchtspur.', 'Tap the stage: sparks, ripples or confetti in the cover colors – drag for a glowing trail.', 'Touche la scène : étincelles, ondes ou confettis aux couleurs de la pochette – glisse pour une traînée lumineuse.', 'Toca el escenario: chispas, ondas o confeti con los colores de la portada; arrastra para una estela de luz.', 'Tocca il palco: scintille, onde o coriandoli nei colori della copertina – trascina per una scia luminosa.', 'Tryck på scenen: gnistor, vågor eller konfetti i omslagets färger – dra för ett lysande spår.', 'Tryk på scenen: gnister, bølger eller konfetti i coverets farver – træk for et lysende spor.'],
      },
    ],
  },
  {
    id: '2026-12-08e',
    date: '2026-12-08',
    items: [
      {
        icon: '🧹',
        t: ['Song-Details aufgeräumt', 'Song details tidied up', 'Détails du titre allégés', 'Detalles de canción más limpios', 'Dettagli del brano più puliti', 'Låtdetaljer städade', 'Sangdetaljer ryddet op'],
        d: ['Die Liste mit Datum und Uhrzeit der letzten Wiedergaben ist weg.', 'The list of dates and times of recent plays is gone.', 'La liste des dates et heures des dernières écoutes a disparu.', 'Se ha quitado la lista con fecha y hora de las últimas escuchas.', 'La lista con data e ora degli ultimi ascolti è stata rimossa.', 'Listan med datum och tid för senaste lyssningar är borta.', 'Listen med dato og tid for de seneste afspilninger er væk.'],
      },
    ],
  },
  {
    id: '2026-12-08c',
    date: '2026-12-08',
    items: [
      {
        icon: '⚡',
        t: ['Skippen ohne Warten', 'Skip without waiting', 'Passer sans attendre', 'Saltar sin esperar', 'Saltare senza attese', 'Hoppa över utan väntan', 'Spring over uden ventetid'],
        d: ['Der nächste Song erscheint sofort beim Tippen, Pause reagiert direkt. Dafür Spotify einmal neu verbinden.', 'The next song appears the moment you tap, pause reacts instantly. Reconnect Spotify once for this.', 'Le titre suivant s’affiche dès que tu touches, la pause réagit tout de suite. Reconnecte Spotify une fois.', 'La siguiente canción aparece al instante y la pausa responde enseguida. Vuelve a conectar Spotify una vez.', 'Il brano successivo appare subito al tocco, la pausa risponde all’istante. Ricollega Spotify una volta.', 'Nästa låt syns direkt när du trycker, paus reagerar genast. Anslut Spotify igen en gång.', 'Næste sang vises med det samme, pause reagerer straks. Forbind Spotify igen én gang.'],
      },
    ],
  },
  {
    id: '2026-12-08b',
    date: '2026-12-08',
    major: true,
    items: [
      {
        icon: '⏭️',
        t: ['Songs skippen', 'Skip songs', 'Passer des titres', 'Saltar canciones', 'Saltare i brani', 'Hoppa över låtar', 'Spring sange over'],
        d: ['Weiter, Zurück und Pause direkt in „Läuft gerade“ und auf der Stage (Tasten N, P, Leertaste). Dafür Spotify einmal neu verbinden.', 'Next, previous and pause right in “Now playing” and on the stage (keys N, P, space). Reconnect Spotify once for this.', 'Suivant, précédent et pause dans « En cours de lecture » et sur la scène (touches N, P, espace). Reconnecte Spotify une fois.', 'Siguiente, anterior y pausa en «Reproduciendo ahora» y en el escenario (teclas N, P, espacio). Vuelve a conectar Spotify una vez.', 'Avanti, indietro e pausa in «In riproduzione» e sul palco (tasti N, P, spazio). Ricollega Spotify una volta.', 'Nästa, föregående och paus direkt i ”Spelas nu” och på scenen (tangenterna N, P, mellanslag). Anslut Spotify igen en gång.', 'Næste, forrige og pause direkte i ”Afspilles nu” og på scenen (tasterne N, P, mellemrum). Forbind Spotify igen én gang.'],
        go: 'overview',
      },
    ],
  },
  {
    id: '2026-12-08a',
    date: '2026-12-08',
    items: [
      {
        icon: '🌈',
        t: ['Stage: immer neu, passend zum Cover', 'Stage: always new, matched to the cover', 'Scène : toujours nouvelle, assortie à la pochette', 'Escenario: siempre nuevo, a juego con la portada', 'Palco: sempre nuovo, in tinta con la copertina', 'Scenen: alltid ny, efter omslaget', 'Scenen: altid ny, efter coveret'],
        d: ['Der Hintergrund ist jetzt das fließende Albumcover, darüber wechseln Animationen passend zu Song und Künstler – nie zweimal gleich. Feste Szenen gibt es weiter zur Auswahl.', 'The backdrop is now the flowing album cover, with animations that suit the song and artist – never the same twice. Fixed scenes are still there to pick.', 'Le fond est désormais la pochette en mouvement, avec des animations selon le titre et l’artiste – jamais deux fois pareilles. Les scènes fixes restent au choix.', 'El fondo es ahora la portada en movimiento, con animaciones según la canción y el artista, nunca iguales. Las escenas fijas siguen disponibles.', 'Lo sfondo ora è la copertina in movimento, con animazioni adatte a brano e artista – mai uguali. Le scene fisse restano selezionabili.', 'Bakgrunden är nu det flytande omslaget, med animationer efter låt och artist – aldrig likadana. Fasta scener finns kvar att välja.', 'Baggrunden er nu det flydende cover med animationer efter sang og kunstner – aldrig ens. Faste scener kan stadig vælges.'],
      },
      {
        icon: '🔤',
        t: ['Song immer sichtbar', 'Song always visible', 'Titre toujours visible', 'Canción siempre visible', 'Brano sempre visibile', 'Låten syns alltid', 'Sangen ses altid'],
        d: ['Titel und Interpret stehen jetzt bei jedem Song zuverlässig in der Mitte.', 'Title and artist now reliably show in the centre for every song.', 'Titre et artiste s’affichent désormais toujours au centre.', 'Título y artista aparecen ahora siempre en el centro.', 'Titolo e artista ora compaiono sempre al centro.', 'Titel och artist visas nu alltid i mitten.', 'Titel og kunstner vises nu altid i midten.'],
      },
    ],
  },
  {
    id: '2026-12-07p',
    date: '2026-12-07',
    items: [
      {
        icon: '🎬',
        t: ['Video im Vollbild', 'Full-screen video', 'Clip en plein écran', 'Vídeo a pantalla completa', 'Video a schermo intero', 'Video i helskärm', 'Video i fuld skærm'],
        d: ['Läuft ein Musikvideo, füllt es den ganzen Bildschirm – davor nur noch Titel und Interpret.', 'When a music video plays it fills the whole screen – with just title and artist in front.', 'Quand un clip tourne, il remplit tout l’écran – avec seulement le titre et l’artiste devant.', 'Cuando suena un videoclip, llena toda la pantalla, solo con título y artista delante.', 'Quando parte un video musicale riempie tutto lo schermo, con davanti solo titolo e artista.', 'När en musikvideo spelas fyller den hela skärmen – bara titel och artist framför.', 'Når en musikvideo kører, fylder den hele skærmen – kun med titel og kunstner foran.'],
      },
    ],
  },
  {
    id: '2026-12-07o',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🎬',
        t: ['Musikvideo auf der Bühne', 'Music video on stage', 'Clip sur la scène', 'Videoclip en el escenario', 'Video musicale sul palco', 'Musikvideo på scenen', 'Musikvideo på scenen'],
        d: ['Gibt es ein offizielles Video, läuft es auf Wunsch stumm im Hintergrund der Stage – passend zur Stelle im Song.', 'If there is an official video, it can play muted behind the stage – in step with the song.', 'S’il existe un clip officiel, il peut tourner sans son derrière la scène, calé sur le titre.', 'Si hay un vídeo oficial, puede verse sin sonido detrás del escenario, al ritmo de la canción.', 'Se esiste un video ufficiale, può scorrere senza audio dietro il palco, al passo con il brano.', 'Finns en officiell video kan den spelas utan ljud bakom scenen – i takt med låten.', 'Findes der en officiel video, kan den køre uden lyd bag scenen – i takt med sangen.'],
      },
    ],
  },
  {
    id: '2026-12-07n',
    date: '2026-12-07',
    items: [
      {
        icon: '🎨',
        t: ['Song mittig, Farben vom Cover', 'Song in the centre, colours from the cover', 'Titre au centre, couleurs de la pochette', 'Canción en el centro, colores de la portada', 'Brano al centro, colori dalla copertina', 'Låten i mitten, färger från omslaget', 'Sangen i midten, farver fra coveret'],
        d: ['Die Stage zeigt Cover, Titel und Interpret jetzt mittig und färbt sich automatisch in den Farben des Albumcovers.', 'The stage now shows cover, title and artist in the centre and takes on the album cover’s colours automatically.', 'La scène affiche pochette, titre et artiste au centre et prend automatiquement les couleurs de la pochette.', 'El escenario muestra portada, título y artista en el centro y toma los colores de la portada automáticamente.', 'Il palco mostra copertina, titolo e artista al centro e prende automaticamente i colori della copertina.', 'Scenen visar omslag, titel och artist i mitten och tar automatiskt omslagets färger.', 'Scenen viser cover, titel og kunstner i midten og får automatisk coverets farver.'],
      },
    ],
  },
  {
    id: '2026-12-07m',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🎆', go: 'overview',
        t: ['Now Playing Stage', 'Now Playing Stage', 'Now Playing Stage', 'Now Playing Stage', 'Now Playing Stage', 'Now Playing Stage', 'Now Playing Stage'],
        d: ['Tippe auf „Läuft gerade“: Dein Song wird zur Vollbild-Bühne mit 22 Szenen, die im Takt pulsieren.', 'Tap “Now playing”: your song becomes a full-screen stage with 22 scenes that pulse to the beat.', 'Touche « En cours » : ton titre devient une scène plein écran avec 22 décors qui battent au rythme du morceau.', 'Toca «Sonando»: tu canción se convierte en un escenario a pantalla completa con 22 escenas al ritmo.', 'Tocca «In riproduzione»: il brano diventa un palco a schermo intero con 22 scene a tempo.', 'Tryck på ”Spelas nu”: låten blir en helskärmsscen med 22 scener som pulserar i takt.', 'Tryk på ”Spiller nu”: sangen bliver til en fuldskærmsscene med 22 scener, der pulserer i takt.'],
      },
      {
        icon: '🎚️',
        t: ['Szenen passend zum Genre', 'Scenes that fit the genre', 'Des scènes selon le genre', 'Escenas según el género', 'Scene in base al genere', 'Scener efter genre', 'Scener efter genre'],
        d: ['Die Bühne wählt Szenen und Puls nach dem Genre des Künstlers und färbt sich nach dem Albumcover. ⓘ öffnet deine Song-Statistik.', 'The stage picks scenes and pulse from the artist’s genre and takes its colours from the cover. ⓘ opens your song stats.', 'La scène choisit décors et pulsation selon le genre de l’artiste et prend les couleurs de la pochette. ⓘ ouvre tes stats.', 'El escenario elige escenas y pulso según el género del artista y toma los colores de la portada. ⓘ abre tus estadísticas.', 'Il palco sceglie scene e pulsazione dal genere dell’artista e prende i colori dalla copertina. ⓘ apre le tue statistiche.', 'Scenen väljer scener och puls efter artistens genre och tar färgerna från omslaget. ⓘ öppnar din statistik.', 'Scenen vælger scener og puls efter kunstnerens genre og tager farverne fra coveret. ⓘ åbner din statistik.'],
      },
    ],
  },
  {
    id: '2026-12-07k',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '💜', go: 'playlists',
        t: ['Deine Lieblingssongs', 'Your Liked Songs', 'Tes titres likés', 'Tus canciones que te gustan', 'I brani che ti piacciono', 'Dina gillade låtar', 'Dine yndlingssange'],
        d: ['Unter Playlisten stehen jetzt ganz vorne die Songs, die du auf Spotify gelikt hast – durchsuchbar und sortierbar.', 'Your liked songs from Spotify now sit at the front of Playlists – searchable and sortable.', 'Tes titres likés sur Spotify sont maintenant en tête des playlists – à chercher et trier.', 'Tus canciones que te gustan de Spotify ahora están al principio de Playlists, con búsqueda y orden.', 'I brani che ti piacciono su Spotify ora sono in cima alle playlist – da cercare e ordinare.', 'Dina gillade låtar från Spotify ligger nu först under Spellistor – sökbara och sorterbara.', 'Dine yndlingssange fra Spotify ligger nu forrest under Playlister – til at søge i og sortere.'],
      },
    ],
  },
  {
    id: '2026-12-07j',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🎵', go: 'playlists',
        t: ['„Statistik“ heißt jetzt „Musik“', '“Stats” is now “Music”', '« Statistiques » devient « Musique »', '«Estadísticas» ahora es «Música»', '«Statistiche» ora si chiama «Musica»', '”Statistik” heter nu ”Musik”', '”Statistik” hedder nu ”Musik”'],
        d: ['Mit deinen Playlisten ganz vorne, danach Top-Listen, Genres, Hörzeiten und Entwicklung.', 'With your playlists up front, then top lists, genres, listening times and trends.', 'Avec tes playlists en premier, puis classements, genres, horaires et évolution.', 'Con tus playlists primero, luego listas top, géneros, horarios y evolución.', 'Con le tue playlist in primo piano, poi classifiche, generi, orari e andamento.', 'Med dina spellistor först, sedan topplistor, genrer, lyssningstider och utveckling.', 'Med dine playlister forrest, derefter toplister, genrer, lyttetider og udvikling.'],
      },
      {
        icon: '🔎',
        t: ['Suche in ganz Spotify', 'Search all of Spotify', 'Recherche dans tout Spotify', 'Busca en todo Spotify', 'Cerca in tutto Spotify', 'Sök i hela Spotify', 'Søg i hele Spotify'],
        d: ['Die Suche findet jetzt auch Songs, Künstler und Alben, die du noch nie gehört hast – und passt genauer.', 'Search now also finds songs, artists and albums you’ve never played – with more precise matches.', 'La recherche trouve aussi des titres, artistes et albums jamais écoutés – et plus précisément.', 'La búsqueda ahora también encuentra canciones, artistas y álbumes que nunca escuchaste, con más precisión.', 'La ricerca trova anche brani, artisti e album mai ascoltati – con risultati più precisi.', 'Sökningen hittar nu även låtar, artister och album du aldrig spelat – och mer träffsäkert.', 'Søgningen finder nu også sange, kunstnere og albums, du aldrig har hørt – og mere præcist.'],
      },
    ],
  },
  {
    id: '2026-12-07i',
    date: '2026-12-07',
    items: [
      {
        icon: '🕰️', go: 'overview',
        t: ['Dein Song vor einem Jahr', 'Your song from a year ago', 'Ton titre d’il y a un an', 'Tu canción de hace un año', 'Il tuo brano di un anno fa', 'Din låt för ett år sedan', 'Din sang fra for et år siden'],
        d: ['„Heute vor einem Jahr“ zeigt jetzt nur deinen Top-Song von damals – jeden Montag ein neuer.', '“On this day” now shows just your top song from back then – a new one every Monday.', '« Ce jour-là » montre maintenant ton titre phare d’alors – un nouveau chaque lundi.', '«Tal día como hoy» ahora muestra solo tu canción top de entonces, una nueva cada lunes.', '«Accadde oggi» ora mostra solo il tuo brano top di allora – uno nuovo ogni lunedì.', '”Den här dagen” visar nu bara din topplåt från då – en ny varje måndag.', '”På denne dag” viser nu kun din topsang fra dengang – en ny hver mandag.'],
      },
    ],
  },
  {
    id: '2026-12-07h',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🔎',
        t: ['Suche überall', 'Search everywhere', 'Recherche partout', 'Buscar en todo', 'Cerca ovunque', 'Sök överallt', 'Søg overalt'],
        d: ['Die Lupe oben (oder „/“) durchsucht Songs, Künstler, Sammlung, Freunde und Playlisten auf einmal.', 'The magnifier at the top (or “/”) searches songs, artists, collection, friends and playlists at once.', 'La loupe en haut (ou « / ») cherche titres, artistes, collection, amis et playlists d’un coup.', 'La lupa de arriba (o «/») busca canciones, artistas, colección, amigos y playlists a la vez.', 'La lente in alto (o «/») cerca brani, artisti, collezione, amici e playlist insieme.', 'Förstoringsglaset uppe (eller ”/”) söker låtar, artister, samling, vänner och spellistor på en gång.', 'Luppen øverst (eller ”/”) søger sange, kunstnere, samling, venner og playlister på én gang.'],
      },
      {
        icon: '🔔', go: 'profile',
        t: ['Benachrichtigungen', 'Notifications', 'Notifications', 'Notificaciones', 'Notifiche', 'Aviseringar', 'Notifikationer'],
        d: ['Auf Wunsch Hinweise, wenn deine Serie in Gefahr ist, bei Freundschaftsanfragen, neuem Tagesangebot oder deinem Rückblick.', 'Optional alerts when your streak is at risk, for friend requests, new daily offers or your Wrapped.', 'Alertes au choix : série en danger, demandes d’ami, offres du jour ou ton bilan.', 'Avisos opcionales: racha en peligro, solicitudes de amistad, ofertas del día o tu resumen.', 'Avvisi a scelta: serie a rischio, richieste di amicizia, offerte del giorno o il tuo riepilogo.', 'Valfria aviseringar: svit i fara, vänförfrågningar, dagserbjudanden eller din återblick.', 'Valgfrie beskeder: stime i fare, venneanmodninger, dagstilbud eller dit tilbageblik.'],
      },
      {
        icon: '📴',
        t: ['Offline-Modus', 'Offline mode', 'Mode hors ligne', 'Modo sin conexión', 'Modalità offline', 'Offlineläge', 'Offlinetilstand'],
        d: ['Ohne Netz zeigt die App den zuletzt geladenen Stand statt einer leeren Seite.', 'Without a connection the app shows the last loaded data instead of an empty page.', 'Sans réseau, l’app affiche les dernières données chargées au lieu d’une page vide.', 'Sin conexión, la app muestra los últimos datos cargados en vez de una página vacía.', 'Senza rete l’app mostra gli ultimi dati caricati invece di una pagina vuota.', 'Utan nät visar appen senast laddade data i stället för en tom sida.', 'Uden net viser appen de senest indlæste data i stedet for en tom side.'],
      },
    ],
  },
  {
    id: '2026-12-07g',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🕰️', go: 'overview',
        t: ['Heute vor einem Jahr', 'One year ago today', 'Il y a un an aujourd’hui', 'Hoy hace un año', 'Un anno fa oggi', 'I dag för ett år sedan', 'I dag for et år siden'],
        d: ['Auf der Startseite: was du am selben Tag vor einem Jahr (und früher) gehört hast – mit Hörprobe.', 'On the start page: what you listened to on this day a year ago (and earlier) – with previews.', 'Sur l’accueil : ce que tu écoutais ce jour-là il y a un an (et avant) – avec extraits.', 'En el inicio: lo que escuchabas este día hace un año (y antes), con avances.', 'Nella home: cosa ascoltavi questo giorno un anno fa (e prima) – con anteprime.', 'På startsidan: vad du lyssnade på samma dag för ett år sedan (och tidigare) – med smakprov.', 'På forsiden: hvad du lyttede til samme dag for et år siden (og før) – med smagsprøver.'],
      },
      {
        icon: '🎚️', go: 'records',
        t: ['Plattenspieler', 'Turntable', 'Platine', 'Tocadiscos', 'Giradischi', 'Skivspelare', 'Pladespiller'],
        d: ['Leg gekaufte Platten auf den Plattenspieler und hör rein – mit drehender Platte und Tonarm.', 'Put records you bought on the turntable and listen – with spinning vinyl and tonearm.', 'Pose tes vinyles achetés sur la platine et écoute – disque qui tourne et bras.', 'Pon los discos comprados en el tocadiscos y escucha, con vinilo girando y brazo.', 'Metti i dischi acquistati sul giradischi e ascolta – con disco che gira e braccio.', 'Lägg köpta skivor på skivspelaren och lyssna – med snurrande vinyl och tonarm.', 'Læg købte plader på pladespilleren og lyt – med snurrende vinyl og pickuparm.'],
      },
      {
        icon: '🧩', go: 'records',
        t: ['Sammel-Sets', 'Collector sets', 'Collections à compléter', 'Sets de colección', 'Set da collezione', 'Samlarset', 'Samlesæt'],
        d: ['Sammle alle Alben eines Künstlers und bekomm dafür Gold- oder Platin-Noten.', 'Collect all albums by an artist and earn gold or platinum notes.', 'Collectionne tous les albums d’un artiste et gagne des notes or ou platine.', 'Colecciona todos los álbumes de un artista y gana notas de oro o platino.', 'Colleziona tutti gli album di un artista e ottieni note d’oro o platino.', 'Samla alla album av en artist och få guld- eller platinanoter.', 'Saml alle albums af en kunstner og få guld- eller platinnoder.'],
      },
      {
        icon: '📚', go: 'playlists',
        t: ['Deine Playlisten', 'Your playlists', 'Tes playlists', 'Tus playlists', 'Le tue playlist', 'Dina spellistor', 'Dine playlister'],
        d: ['Durchsuche und sortiere deine Spotify-Playlisten nach Name, A–Z, Erscheinung und mehr.', 'Search and sort your Spotify playlists by name, A–Z, release date and more.', 'Cherche et trie tes playlists Spotify par nom, A–Z, date de sortie et plus.', 'Busca y ordena tus playlists de Spotify por nombre, A–Z, lanzamiento y más.', 'Cerca e ordina le tue playlist Spotify per nome, A–Z, uscita e altro.', 'Sök och sortera dina Spotify-spellistor efter namn, A–Ö, utgivning med mera.', 'Søg og sortér dine Spotify-playlister efter navn, A–Å, udgivelse og mere.'],
      },
    ],
  },
  {
    id: '2026-12-07f',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🗺️', go: 'wrapped',
        t: ['Rückblick 2026: Topo-Edition', 'Wrapped 2026: Topo edition', 'Rétro 2026 : édition Topo', 'Resumen 2026: edición Topo', 'Riepilogo 2026: edizione Topo', 'Årskrönika 2026: Topo-utgåva', 'Årets musik 2026: Topo-udgave'],
        d: ['Höhenlinien-Look mit Kassenbon, Sammelkarten, deinem Jahr als Buch, Hörort und Hör-Alter.', 'Contour-line look with a receipt, trading cards, your year as a book, listening place and listening age.', 'Look en courbes de niveau avec ticket, cartes, ton année en livre, lieu et âge d’écoute.', 'Estilo de curvas de nivel con ticket, cartas, tu año como libro, lugar y edad musical.', 'Stile a curve di livello con scontrino, carte, il tuo anno come libro, luogo ed età d’ascolto.', 'Höjdkurvor med kvitto, samlarkort, ditt år som bok, lyssnarplats och lyssnarålder.', 'Højdekurver med kvittering, samlekort, dit år som bog, lyttested og lyttealder.'],
      },
      {
        icon: '👯', go: 'wrapped',
        t: ['Klang-Zwilling & Party', 'Sound twin & party', 'Jumeau sonore & fête', 'Gemelo sonoro y fiesta', 'Gemello sonoro e festa', 'Ljudtvilling & fest', 'Lydtvilling & fest'],
        d: ['Finde, wer auf Spotlfy fast wie du hört, und vergleiche dein Jahr mit deinen Freunden.', 'Find who on Spotlfy listens almost like you and compare your year with friends.', 'Découvre qui écoute presque comme toi et compare ton année avec tes amis.', 'Descubre quién escucha casi como tú y compara tu año con tus amigos.', 'Scopri chi ascolta quasi come te e confronta il tuo anno con gli amici.', 'Se vem som lyssnar nästan som du och jämför ditt år med vänner.', 'Find ud af, hvem der lytter næsten som dig, og sammenlign dit år med venner.'],
      },
      {
        icon: '⏳', go: 'wrapped',
        t: ['Zeitmaschine & Hörstatus', 'Time machine & listener status', 'Machine à remonter le temps & statut', 'Máquina del tiempo y estado', 'Macchina del tempo e stato', 'Tidsmaskin & lyssnarstatus', 'Tidsmaskine & lytterstatus'],
        d: ['Sieh, wie sich dein Geschmack über die Jahre verändert hat – und ob du eher skippst oder durchhörst.', 'See how your taste changed over the years – and whether you skip or listen through.', 'Vois comment tes goûts ont évolué – et si tu zappes ou écoutes jusqu’au bout.', 'Mira cómo cambió tu gusto con los años y si saltas o escuchas hasta el final.', 'Guarda come sono cambiati i tuoi gusti – e se salti o ascolti fino in fondo.', 'Se hur din smak förändrats – och om du skippar eller lyssnar klart.', 'Se hvordan din smag har ændret sig – og om du skipper eller lytter færdig.'],
      },
    ],
  },
  {
    id: '2026-12-07e',
    date: '2026-12-07',
    items: [
      {
        icon: '🥁', go: 'wrapped',
        t: ['Spannender Rückblick', 'More exciting wrap-up', 'Rétro plus captivante', 'Resumen más emocionante', 'Riepilogo più avvincente', 'Mer spännande årskrönika', 'Mere spændende årets musik'],
        d: ['Trommelwirbel vor deiner Nr. 1, Rubbellos, „Mehr oder weniger?“, deine Rekorde – und alles pulsiert im Takt.', 'A drumroll before your #1, a scratch card, “more or less?”, your records – all pulsing to the beat.', 'Roulement de tambour avant ton n° 1, ticket à gratter, « plus ou moins ? », tes records – au rythme de la musique.', 'Redoble antes de tu n.º 1, rasca y gana, «¿más o menos?», tus récords, todo al ritmo.', 'Rullo di tamburi prima del tuo n. 1, gratta e vinci, «di più o di meno?», i tuoi record – tutto a tempo.', 'Trumvirvel före din etta, skraplott, ”mer eller mindre?”, dina rekord – allt i takt.', 'Trommehvirvel før din nr. 1, skrabelod, ”mere eller mindre?”, dine rekorder – alt i takt.'],
      },
    ],
  },
  {
    id: '2026-12-07d',
    date: '2026-12-07',
    items: [
      {
        icon: '🎨', go: 'wrapped',
        t: ['Rückblick in deinen Farben', 'Wrapped in your colours', 'Rétro à tes couleurs', 'Resumen con tus colores', 'Riepilogo nei tuoi colori', 'Årskrönika i dina färger', 'Årets musik i dine farver'],
        d: ['Jede Folie färbt sich passend: nach Cover und Foto, deinen Genres, der Jahreszeit und deiner Hörzeit.', 'Every slide takes matching colours: from covers and photos, your genres, the season and when you listen.', 'Chaque diapo prend ses couleurs : pochettes, photos, genres, saison et moment d’écoute.', 'Cada diapositiva toma sus colores: portadas y fotos, tus géneros, la estación y tu hora de escucha.', 'Ogni slide prende i suoi colori: copertine e foto, generi, stagione e orario di ascolto.', 'Varje bild får passande färger: omslag och foton, dina genrer, årstiden och när du lyssnar.', 'Hvert billede får passende farver: covers og fotos, dine genrer, årstiden og hvornår du lytter.'],
      },
    ],
  },
  {
    id: '2026-12-07c',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '⏪', go: 'wrapped',
        t: ['Bereich „Rückblick“', '“Wrapped” section', 'Section « Rétrospective »', 'Sección «Resumen»', 'Sezione «Riepilogo»', 'Delen ”Årskrönika”', 'Sektionen ”Årets musik”'],
        d: ['Aus „Verlauf“ wird „Rückblick“: zuerst dein Jahresrückblick, daneben der Verlauf.', '“History” is now “Wrapped”: your year in music first, history next to it.', '« Historique » devient « Rétrospective » : d’abord ton année, puis l’historique.', '«Historial» pasa a ser «Resumen»: primero tu año, luego el historial.', '«Cronologia» diventa «Riepilogo»: prima il tuo anno, poi la cronologia.', '”Historik” blir ”Årskrönika”: först ditt år, sedan historiken.', '”Historik” bliver til ”Årets musik”: først dit år, derefter historikken.'],
      },
    ],
  },
  {
    id: '2026-12-07b',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🔥', go: 'overview',
        t: ['Tagesserie', 'Daily streak', 'Série de jours', 'Racha diaria', 'Serie di giorni', 'Dagssvit', 'Dagsstribe'],
        d: ['Auf der Startseite: aktuelle / längste Serie – ist die aktuelle dein Rekord, steht nur sie da.', 'On Home: current / longest streak – if your current one is the record, only it is shown.', 'Accueil : série actuelle / record – si l’actuelle est le record, elle seule s’affiche.', 'En inicio: racha actual / récord; si la actual es el récord, solo se muestra esa.', 'Nella home: serie attuale / record – se l’attuale è il record, compare solo lei.', 'På Start: nuvarande / längsta svit – är den nuvarande rekordet visas bara den.', 'På Start: nuværende / længste stribe – er den nuværende rekorden, vises kun den.'],
      },
    ],
  },
  {
    id: '2026-12-07a',
    date: '2026-12-07',
    major: true,
    items: [
      {
        icon: '🎞️', go: 'wrapped',
        t: ['Jedes Jahr ein neuer Rückblick', 'A new wrap-up every year', 'Une rétro différente chaque année', 'Un resumen distinto cada año', 'Un riepilogo diverso ogni anno', 'Ny årskrönika varje år', 'Nyt årets musik hvert år'],
        d: ['Sechs Editionen – Duoton, Collage, Aura, Hörtyp, Phasen, Arcade – jedes Jahr anders.', 'Six editions – Duotone, Collage, Aura, Listener type, Phases, Arcade – different every year.', 'Six éditions – Duoton, Collage, Aura, Profil, Phases, Arcade – différentes chaque année.', 'Seis ediciones: Duotono, Collage, Aura, Tipo de oyente, Fases, Arcade, distintas cada año.', 'Sei edizioni – Duotono, Collage, Aura, Tipo, Fasi, Arcade – diverse ogni anno.', 'Sex utgåvor – Duoton, Collage, Aura, Lyssnartyp, Faser, Arcade – olika varje år.', 'Seks udgaver – Duoton, Collage, Aura, Lyttertype, Faser, Arcade – forskellige hvert år.'],
      },
      {
        icon: '👆', go: 'wrapped',
        t: ['Zum Mitmachen', 'Interactive', 'Interactif', 'Interactivo', 'Interattivo', 'Interaktivt', 'Interaktivt'],
        d: ['Rate deine Nr. 1, schätz deine Minuten, deck deine Top 5 auf und dreh deinen Hörtyp um.', 'Guess your #1, estimate your minutes, reveal your top 5 and flip your listener type.', 'Devine ton n° 1, estime tes minutes, révèle ton top 5 et retourne ton profil.', 'Adivina tu n.º 1, calcula tus minutos, descubre tu top 5 y da la vuelta a tu tipo.', 'Indovina il tuo n. 1, stima i minuti, scopri la top 5 e gira il tuo tipo.', 'Gissa din etta, uppskatta minuterna, visa din topp 5 och vänd din lyssnartyp.', 'Gæt din nr. 1, anslå dine minutter, afslør din top 5 og vend din lyttertype.'],
      },
      {
        icon: '📱', go: 'wrapped',
        t: ['Vollbild auf Tablets', 'Full screen on tablets', 'Plein écran sur tablette', 'Pantalla completa en tablets', 'Schermo intero su tablet', 'Helskärm på surfplattor', 'Fuld skærm på tablets'],
        d: ['Der Rückblick füllt jetzt auf Tablets den ganzen Bildschirm – auch quer, mit eigenem Layout.', 'The wrap-up now fills the whole screen on tablets – landscape too, with its own layout.', 'La rétro remplit tout l’écran des tablettes – aussi en paysage, avec sa propre mise en page.', 'El resumen ocupa toda la pantalla en tablets, también en horizontal, con su propio diseño.', 'Il riepilogo riempie lo schermo dei tablet – anche in orizzontale, con un layout dedicato.', 'Årskrönikan fyller hela skärmen på surfplattor – även liggande, med egen layout.', 'Årets musik fylder hele skærmen på tablets – også på tværs, med eget layout.'],
      },
    ],
  },
  {
    id: '2026-11-24a',
    date: '2026-11-24',
    items: [
      {
        icon: '🔥', go: 'overview',
        t: ['Längste Serie = Rekord', 'Longest streak = record', 'Plus longue série = record', 'Racha más larga = récord', 'Serie più lunga = record', 'Längsta svit = rekord', 'Længste stime = rekord'],
        d: ['„Längste Serie“ zeigt jetzt deinen Rekord über den ganzen Verlauf.', '“Longest streak” now shows your all-time record.', '« Plus longue série » affiche votre record de tous les temps.', '«Racha más larga» muestra ahora tu récord de siempre.', '«Serie più lunga» ora mostra il tuo record assoluto.', '”Längsta svit” visar nu ditt rekord genom tiderna.', '”Længste stime” viser nu din rekord gennem tiden.'],
      },
    ],
  },
  {
    id: '2026-11-17o',
    date: '2026-11-17',
    items: [
      {
        icon: '🎊', go: null,
        t: ['Ruhigere Fest-Effekte', 'Calmer festive effects', 'Effets festifs plus doux', 'Efectos festivos más tranquilos', 'Effetti festivi più tranquilli', 'Lugnare festeffekter', 'Roligere festeffekter'],
        d: ['Statt Animation bei jeder Seite rieselt oben dezent Konfetti, Schnee oder Blüten – am Geburtstag gibt es beim Öffnen Ballons.', 'Instead of an animation on every page, confetti, snow or petals now drift gently at the top – on your birthday, balloons greet you.', 'Au lieu d’une animation à chaque page, confettis, neige ou pétales tombent doucement en haut – ballons à votre anniversaire.', 'En lugar de una animación en cada página, arriba caen suavemente confeti, nieve o pétalos; en tu cumpleaños, globos.', 'Invece di un’animazione a ogni pagina, in alto cadono dolcemente coriandoli, neve o petali – al compleanno, palloncini.', 'I stället för animation på varje sida faller nu konfetti, snö eller kronblad diskret överst – på födelsedagen ballonger.', 'I stedet for animation på hver side falder konfetti, sne eller blade nu stille øverst – på fødselsdagen balloner.'],
      },
    ],
  },
  {
    id: '2026-11-17n',
    date: '2026-11-17',
    items: [
      {
        icon: '🫧', go: 'glass',
        t: ['Liquid Glass flüssiger', 'Smoother Liquid Glass', 'Liquid Glass plus fluide', 'Liquid Glass más fluido', 'Liquid Glass più fluido', 'Smidigare Liquid Glass', 'Mere flydende Liquid Glass'],
        d: ['Liquid Glass läuft deutlich flüssiger – und an Festtagen schweben passende Motive hinter dem Glas.', 'Liquid Glass runs much more smoothly – and on holidays matching motifs float behind the glass.', 'Liquid Glass est bien plus fluide – et les jours de fête, des motifs flottent derrière le verre.', 'Liquid Glass va mucho más fluido y en días festivos flotan motivos tras el cristal.', 'Liquid Glass è molto più fluido – e nei giorni di festa motivi a tema fluttuano dietro il vetro.', 'Liquid Glass går mycket smidigare – och på högtider svävar passande motiv bakom glaset.', 'Liquid Glass kører meget mere flydende – og på festdage svæver passende motiver bag glasset.'],
      },
    ],
  },
  {
    id: '2026-11-17m',
    date: '2026-11-17',
    items: [
      {
        icon: '↩️', go: null,
        t: ['Zurück-Taste Schritt für Schritt', 'Back button, step by step', 'Retour pas à pas', 'Atrás paso a paso', 'Indietro passo dopo passo', 'Bakåt steg för steg', 'Tilbage trin for trin'],
        d: ['Die Zurück-Taste führt jetzt Schritt für Schritt zurück – zuletzt zur Startseite, erst dann aus der App.', 'The back button now goes back step by step – finally to Home, only then out of the app.', 'Le bouton retour revient pas à pas – puis à l’accueil, et seulement ensuite hors de l’app.', 'El botón atrás retrocede paso a paso: al final al inicio y solo después sale de la app.', 'Il tasto indietro torna passo dopo passo – infine alla home, solo dopo esce dall’app.', 'Bakåtknappen går nu tillbaka steg för steg – sist till Start, först sedan ut ur appen.', 'Tilbage-knappen går nu tilbage trin for trin – til sidst til Start, først derefter ud af appen.'],
      },
    ],
  },
  {
    id: '2026-11-17l',
    date: '2026-11-17',
    items: [
      {
        icon: '↕️', go: null,
        t: ['Mehr Platz beim Scrollen', 'More room while scrolling', 'Plus d’espace en défilant', 'Más espacio al desplazarte', 'Più spazio scorrendo', 'Mer plats när du scrollar', 'Mere plads når du scroller'],
        d: ['Die Kopfleiste verschwindet beim Runterscrollen und kommt beim Hochscrollen sofort zurück.', 'The header hides when you scroll down and comes right back when you scroll up.', 'L’en-tête se cache en descendant et revient dès que vous remontez.', 'La cabecera se oculta al bajar y vuelve en cuanto subes.', 'L’intestazione si nasconde scorrendo in giù e torna subito scorrendo in su.', 'Sidhuvudet döljs när du scrollar ner och kommer direkt tillbaka när du scrollar upp.', 'Toppen skjules, når du scroller ned, og kommer straks tilbage, når du scroller op.'],
      },
    ],
  },
  {
    id: '2026-11-17k',
    date: '2026-11-17',
    items: [
      {
        icon: '🎞️', go: 'overview',
        t: ['Rückblick auf der Startseite', 'Wrapped on the home screen', 'Rétrospective sur l’accueil', 'Resumen en el inicio', 'Riepilogo nella home', 'Årskrönika på startsidan', 'Årets musik på forsiden'],
        d: ['Dein Jahresrückblick ist jetzt auch direkt von Start aus erreichbar – mit Story-Knopf.', 'Your year in music is now also reachable right from Home – with a story button.', 'Ta rétrospective est aussi accessible depuis l’accueil – avec un bouton story.', 'Tu resumen anual también está en el inicio, con botón de historia.', 'Il tuo riepilogo annuale è ora raggiungibile anche dalla home – con pulsante storia.', 'Din årskrönika nås nu också direkt från Start – med story-knapp.', 'Dit år i musik kan nu også nås direkte fra Start – med story-knap.'],
      },
    ],
  },
  {
    id: '2026-11-17j',
    date: '2026-11-17',
    items: [
      {
        icon: '⚡', go: null,
        t: ['Flüssiger', 'Smoother', 'Plus fluide', 'Más fluida', 'Più fluida', 'Smidigare', 'Mere flydende'],
        d: ['Bereichswechsel und Glanz-Effekte laufen jetzt deutlich ruckelfreier, auch auf älteren Handys.', 'Switching sections and shine effects now run much more smoothly, even on older phones.', 'Changer de section et les effets brillants sont bien plus fluides, même sur d’anciens téléphones.', 'Cambiar de sección y los efectos de brillo van mucho más fluidos, incluso en móviles antiguos.', 'Il cambio sezione e gli effetti lucidi sono molto più fluidi, anche su telefoni meno recenti.', 'Byte av del och glanseffekter går nu mycket smidigare, även på äldre mobiler.', 'Skift af sektion og glanseffekter kører nu meget mere flydende, også på ældre telefoner.'],
      },
    ],
  },
  {
    id: '2026-11-17i',
    date: '2026-11-17',
    items: [
      {
        icon: '🏝️', go: null,
        t: ['Schwebende Leiste', 'Floating tab bar', 'Barre flottante', 'Barra flotante', 'Barra fluttuante', 'Svävande meny', 'Svævende menu'],
        d: ['Die Leiste unten schwebt jetzt als runde Insel über dem Inhalt.', 'The bottom bar now floats as a rounded island above the content.', 'La barre du bas flotte désormais comme un îlot arrondi au-dessus du contenu.', 'La barra inferior flota ahora como una isla redondeada sobre el contenido.', 'La barra in basso ora fluttua come un’isola arrotondata sopra il contenuto.', 'Menyn längst ner svävar nu som en rundad ö ovanför innehållet.', 'Menuen nederst svæver nu som en afrundet ø over indholdet.'],
      },
    ],
  },
  {
    id: '2026-11-17h',
    date: '2026-11-17',
    items: [
      {
        icon: '💿', go: null,
        t: ['Runterziehen mit Schallplatte', 'Pull down with a record', 'Tirer avec un vinyle', 'Desliza con un vinilo', 'Trascina con un vinile', 'Dra ned med en skiva', 'Træk ned med en plade'],
        d: ['Beim Runterziehen dreht sich jetzt eine Schallplatte mit – dazu eine neue, leuchtende Ladeleiste oben.', 'Pulling down now spins a record along with your finger – plus a new glowing loading bar at the top.', 'En tirant vers le bas, un vinyle tourne avec votre doigt – et une nouvelle barre de chargement lumineuse en haut.', 'Al deslizar hacia abajo gira un vinilo con tu dedo, y arriba hay una nueva barra de carga luminosa.', 'Trascinando in giù gira un vinile insieme al dito – e in alto c’è una nuova barra di caricamento luminosa.', 'När du drar nedåt snurrar en skiva med fingret – plus en ny lysande laddningslist överst.', 'Når du trækker ned, drejer en plade med fingeren – plus en ny lysende indlæsningsbjælke øverst.'],
      },
    ],
  },
  {
    id: '2026-11-17g',
    date: '2026-11-17',
    items: [
      {
        icon: '📅', go: 'overview',
        t: ['Neu: Heute', 'New: Today', 'Nouveau : Aujourd’hui', 'Nuevo: Hoy', 'Novità: Oggi', 'Nytt: Idag', 'Nyt: I dag'],
        d: ['Die Übersicht startet jetzt mit dem heutigen Tag – ab Mitternacht, verglichen mit gestern.', 'The overview now starts with today – since midnight, compared with yesterday.', 'L’aperçu commence par aujourd’hui – depuis minuit, comparé à hier.', 'El resumen empieza ahora con hoy: desde medianoche, comparado con ayer.', 'La panoramica parte da oggi – dalla mezzanotte, confrontata con ieri.', 'Översikten börjar nu med idag – från midnatt, jämfört med igår.', 'Overblikket starter nu med i dag – fra midnat, sammenlignet med i går.'],
      },
    ],
  },
  {
    id: '2026-11-17f',
    date: '2026-11-17',
    items: [
      {
        icon: '🛒', go: 'records',
        t: ['Immer volles Angebot', 'Always a full shop', 'Boutique toujours pleine', 'Tienda siempre llena', 'Negozio sempre pieno', 'Alltid full butik', 'Altid fuld butik'],
        d: ['Auch mit kleinem Hörverlauf gibt es täglich 15 Platten und 15 CDs – ergänzt um bekannte Alben und Hits.', 'Even with a short listening history there are 15 records and 15 CDs every day – topped up with well-known albums and hits.', 'Même avec peu d’écoutes : 15 vinyles et 15 CD par jour, complétés par des albums et tubes connus.', 'Aunque escuches poco, hay 15 vinilos y 15 CD al día, completados con álbumes y éxitos conocidos.', 'Anche con pochi ascolti ci sono 15 vinili e 15 CD al giorno, completati da album e hit famosi.', 'Även med kort lyssningshistorik finns 15 skivor och 15 cd varje dag – kompletterat med kända album och hits.', 'Selv med kort lyttehistorik er der 15 plader og 15 cd’er hver dag – suppleret med kendte albums og hits.'],
      },
    ],
  },
  {
    id: '2026-11-17e',
    date: '2026-11-17',
    items: [
      {
        icon: '🛍️', go: 'records',
        t: ['15 + 15 im Laden', '15 + 15 in the shop', '15 + 15 en boutique', '15 + 15 en la tienda', '15 + 15 nel negozio', '15 + 15 i butiken', '15 + 15 i butikken'],
        d: ['Jeden Tag gibt es jetzt genau 15 Schallplatten und 15 CD-Singles.', 'Every day there are now exactly 15 records and 15 CD singles.', 'Chaque jour, exactement 15 vinyles et 15 singles CD.', 'Cada día hay ahora exactamente 15 vinilos y 15 sencillos en CD.', 'Ogni giorno ci sono ora esattamente 15 vinili e 15 singoli CD.', 'Varje dag finns nu exakt 15 vinylskivor och 15 cd-singlar.', 'Hver dag er der nu præcis 15 plader og 15 cd-singler.'],
      },
    ],
  },
  {
    id: '2026-11-17d',
    date: '2026-11-17',
    items: [
      {
        icon: '🪴', go: 'records',
        t: ['Laden zum Wohlfühlen', 'A shop to feel at home', 'Une boutique accueillante', 'Una tienda acogedora', 'Un negozio accogliente', 'En butik att trivas i', 'En butik at hygge sig i'],
        d: ['Heller und wärmer: Holz, Hängelampen, Pflanzen und eine gestreifte Markise am Eingang.', 'Brighter and warmer: wood, pendant lamps, plants and a striped awning at the entrance.', 'Plus clair et chaleureux : bois, suspensions, plantes et un store rayé à l’entrée.', 'Más luminosa y cálida: madera, lámparas colgantes, plantas y un toldo a rayas en la entrada.', 'Più luminoso e caldo: legno, lampade a sospensione, piante e una tenda a righe all’ingresso.', 'Ljusare och varmare: trä, taklampor, växter och en randig markis vid entrén.', 'Lysere og varmere: træ, pendellamper, planter og en stribet markise ved indgangen.'],
      },
      {
        icon: '✨', go: null,
        t: ['Neue Fest-Grafiken', 'New festive artwork', 'Nouveaux décors de fête', 'Nuevos gráficos festivos', 'Nuova grafica festiva', 'Ny festgrafik', 'Ny festgrafik'],
        d: ['Eigene Motive statt Emojis – mit echtem Schneefall, Feuerwerk, Konfetti-Kanonen, Blüten und Ballons.', 'Custom artwork instead of emojis – with real snowfall, fireworks, confetti cannons, petals and balloons.', 'Des motifs maison au lieu d’emojis – neige, feux d’artifice, canons à confettis, pétales et ballons.', 'Motivos propios en lugar de emojis: nieve, fuegos artificiales, cañones de confeti, pétalos y globos.', 'Motivi propri al posto delle emoji – neve, fuochi d’artificio, cannoni di coriandoli, petali e palloncini.', 'Egna motiv i stället för emojis – snöfall, fyrverkerier, konfettikanoner, kronblad och ballonger.', 'Egne motiver i stedet for emojis – snefald, fyrværkeri, konfettikanoner, blomsterblade og balloner.'],
      },
    ],
  },
  {
    id: '2026-11-17c',
    date: '2026-11-17',
    items: [
      {
        icon: '🎨', go: 'records',
        t: ['Neues Design für Laden & Regale', 'New look for shop & shelves', 'Nouveau look boutique & étagères', 'Nuevo diseño de tienda y estantes', 'Nuovo look per negozio e scaffali', 'Ny design för butik & hyllor', 'Nyt design til butik & reoler'],
        d: ['Modern im Spotify-Stil: Leuchtböden, Glastüren, Podeste – Platten und CDs stehen wie im echten Regal.', 'Modern Spotify style: glowing shelves, glass doors, podiums – records and CDs stand like on a real shelf.', 'Style Spotify moderne : étagères lumineuses, portes vitrées, podiums – vinyles et CD comme sur une vraie étagère.', 'Estilo Spotify moderno: estantes luminosos, puertas de cristal, podios; discos y CD como en una estantería real.', 'Stile Spotify moderno: mensole luminose, porte in vetro, podi – dischi e CD come su uno scaffale vero.', 'Modern Spotify-stil: lysande hyllor, glasdörrar, podier – skivor och cd står som i en riktig hylla.', 'Moderne Spotify-stil: lysende hylder, glasdøre, podier – plader og cd’er står som på en rigtig reol.'],
      },
    ],
  },
  {
    id: '2026-11-17b',
    date: '2026-11-17',
    items: [
      {
        icon: '↩️', go: null,
        t: ['Immer frisch am Anfang', 'Always back to the start', 'Toujours au début', 'Siempre desde el principio', 'Sempre dall’inizio', 'Alltid från början', 'Altid fra start'],
        d: ['Beim Wechsel zwischen Bereichen und beim Öffnen der App steht alles wieder auf Anfang (z. B. 7 T).', 'Switching sections or opening the app resets everything to the start (e.g. 7 d).', 'Changer de section ou ouvrir l’app remet tout au début (ex. 7 j).', 'Al cambiar de sección o abrir la app todo vuelve al inicio (p. ej. 7 d).', 'Cambiando sezione o aprendo l’app tutto torna all’inizio (es. 7 g).', 'Byter du del eller öppnar appen börjar allt från början (t.ex. 7 d).', 'Skifter du sektion eller åbner appen, starter alt forfra (fx 7 d).'],
      },
    ],
  },
  {
    id: '2026-11-17a',
    date: '2026-11-17',
    items: [
      {
        icon: '🧭', go: null,
        t: ['Aufgeräumte Navigation', 'Tidier navigation', 'Navigation simplifiée', 'Navegación más clara', 'Navigazione più ordinata', 'Tydligare navigering', 'Enklere navigation'],
        d: ['Nur noch 5 Bereiche: Start, Statistik, Verlauf, Sammlung, Freunde – Unterpunkte als Reiter.', 'Just 5 sections: Home, Stats, History, Collection, Friends – sub-pages as tabs.', 'Plus que 5 sections : Accueil, Statistiques, Historique, Collection, Amis.', 'Solo 5 secciones: Inicio, Estadísticas, Historial, Colección, Amigos.', 'Solo 5 sezioni: Home, Statistiche, Cronologia, Collezione, Amici.', 'Bara 5 delar: Start, Statistik, Historik, Samling, Vänner.', 'Kun 5 sektioner: Start, Statistik, Historik, Samling, Venner.'],
      },
      {
        icon: '📚', go: 'records',
        t: ['Kompakteres Regal', 'More compact shelves', 'Étagères plus compactes', 'Estanterías más compactas', 'Scaffali più compatti', 'Kompaktare hyllor', 'Mere kompakte reoler'],
        d: ['Platten und CDs stehen leicht versetzt hintereinander und brauchen weniger Platz.', 'Records and CDs stand slightly staggered and take up less space.', 'Vinyles et CD légèrement décalés prennent moins de place.', 'Discos y CD ligeramente escalonados ocupan menos espacio.', 'Dischi e CD leggermente sfalsati occupano meno spazio.', 'Skivor och cd står lätt förskjutna och tar mindre plats.', 'Plader og cd’er står let forskudt og fylder mindre.'],
      },
    ],
  },
  {
    id: '2026-11-16c',
    date: '2026-11-16',
    items: [
      {
        icon: '🎧', go: 'records',
        t: ['Hörproben zuverlässiger', 'More reliable previews', 'Extraits plus fiables', 'Avances más fiables', 'Anteprime più affidabili', 'Pålitligare provlyssning', 'Mere pålidelige smagsprøver'],
        d: ['Platten spielen ihren Song jetzt zuverlässig – und „Nochmal versuchen“ hilft, falls es doch hakt.', 'Records now reliably play their song – and “Try again” helps if it ever stalls.', 'Les vinyles jouent leur titre de façon fiable – « Réessayer » aide en cas de souci.', 'Los discos reproducen su canción de forma fiable; «Reintentar» ayuda si falla.', 'I dischi riproducono la canzone in modo affidabile – «Riprova» aiuta se si blocca.', 'Skivor spelar sin låt pålitligt – ”Försök igen” hjälper om det krånglar.', 'Plader spiller deres sang pålideligt – ”Prøv igen” hjælper, hvis det driller.'],
      },
    ],
  },
  {
    id: '2026-11-16b',
    date: '2026-11-16',
    items: [
      {
        icon: '🌟', go: 'records',
        t: ['Status zählt mit', 'Status counts too', 'Le statut compte aussi', 'El estatus también cuenta', 'Conta anche lo status', 'Status räknas också', 'Status tæller også'],
        d: ['Für die Seltenheit zählen jetzt auch Künstler-Status, Auszeichnungen, Wikipedia-Präsenz und aktuelle Charts.', 'Rarity now also considers artist status, awards, Wikipedia presence and current charts.', 'La rareté tient compte du statut de l’artiste, des distinctions, de Wikipédia et des charts.', 'La rareza ahora considera estatus del artista, premios, Wikipedia y listas actuales.', 'La rarità considera ora status dell’artista, premi, Wikipedia e classifiche.', 'Sällsyntheten räknar nu även artiststatus, utmärkelser, Wikipedia och listor.', 'Sjældenheden tæller nu også kunstnerstatus, priser, Wikipedia og hitlister.'],
      },
    ],
  },
  {
    id: '2026-11-16a',
    date: '2026-11-16',
    items: [
      {
        icon: '🏆', go: 'records',
        t: ['Seltenheit nach Bekanntheit', 'Rarity by fame', 'Rareté selon la notoriété', 'Rareza según la fama', 'Rarità in base alla notorietà', 'Sällsynthet efter kändhet', 'Sjældenhed efter kendthed'],
        d: ['Welthits und Erfolgsalben sind jetzt legendär oder mythisch, Geheimtipps gewöhnlich.', 'Global hits and blockbuster albums are now legendary or mythic, hidden gems common.', 'Tubes mondiaux et albums à succès sont légendaires ou mythiques, les pépites communes.', 'Éxitos mundiales y superventas son legendarios o míticos; las joyas escondidas, comunes.', 'Hit mondiali e album di successo sono leggendari o mitici, le chicche comuni.', 'Världshits och storsäljare är legendariska eller mytiska, dolda pärlor vanliga.', 'Verdenshits og storsællere er legendariske eller mytiske, skjulte perler almindelige.'],
      },
    ],
  },
  {
    id: '2026-11-15e',
    date: '2026-11-15',
    items: [
      {
        icon: '📱', go: null,
        t: ['Leiste unten auf dem Handy', 'Bottom bar on phones', 'Barre en bas sur mobile', 'Barra inferior en el móvil', 'Barra in basso sul telefono', 'Nedre fält på mobilen', 'Bundlinje på mobilen'],
        d: ['Übersicht, Top-Listen, Verlauf und Freunde sind jetzt mit dem Daumen erreichbar – der Rest steckt unter „Mehr“.', 'Overview, top lists, history and friends are now within thumb reach – everything else is under “More”.', 'Aperçu, classements, historique et amis à portée de pouce – le reste est dans « Plus ».', 'Resumen, tops, historial y amigos al alcance del pulgar; el resto en «Más».', 'Panoramica, classifiche, cronologia e amici a portata di pollice – il resto in «Altro».', 'Översikt, topplistor, historik och vänner nås med tummen – resten finns under ”Mer”.', 'Overblik, toplister, historik og venner kan nås med tommelfingeren – resten ligger under ”Mere”.'],
      },
    ],
  },
  {
    id: '2026-11-15d',
    date: '2026-11-15',
    items: [
      {
        icon: '📅', go: 'records',
        t: ['Jeden Tag neues Angebot', 'New offers every day', 'Nouvelles offres chaque jour', 'Ofertas nuevas cada día', 'Nuove offerte ogni giorno', 'Nya erbjudanden varje dag', 'Nye tilbud hver dag'],
        d: ['Der Plattenladen füllt Plattentisch und CD-Tisch jetzt täglich neu.', 'The record shop now restocks the record and CD tables every day.', 'Le disquaire renouvelle ses tables chaque jour.', 'La tienda renueva sus mesas cada día.', 'Il negozio rinnova i tavoli ogni giorno.', 'Skivbutiken fyller på skiv- och cd-borden varje dag.', 'Pladebutikken fylder plade- og cd-bordene op hver dag.'],
      },
    ],
  },
  {
    id: '2026-11-15c',
    date: '2026-11-15',
    items: [
      {
        icon: '🔊', go: 'records',
        t: ['Reinhören im Laden', 'Listen in the shop', 'Écoute en magasin', 'Escucha en la tienda', 'Ascolta nel negozio', 'Lyssna i butiken', 'Lyt i butikken'],
        d: ['Platte oder CD öffnen – der Song läuft, bis du wegklickst. Bei Alben der Hauptsong.', 'Open a record or CD – the song plays until you close it. Albums play their main song.', 'Ouvre un disque ou un CD – le titre joue jusqu’à la fermeture. Pour un album, le titre phare.', 'Abre un disco o CD: suena hasta que lo cierres. En álbumes, la canción principal.', 'Apri un disco o CD: la canzone suona finché non chiudi. Per gli album il brano principale.', 'Öppna en skiva eller cd – låten spelas tills du stänger. Album spelar huvudlåten.', 'Åbn en plade eller cd – sangen spiller, til du lukker. Albums spiller hovedsangen.'],
      },
    ],
  },
  {
    id: '2026-11-15b',
    date: '2026-11-15',
    items: [
      {
        icon: '🎄', go: 'records',
        t: ['Festlicher Plattenladen', 'Festive record shop', 'Disquaire en fête', 'Tienda de discos festiva', 'Negozio di dischi in festa', 'Festlig skivbutik', 'Festlig pladebutik'],
        d: ['Zu Weihnachten, Silvester, Ostern, Fasching, Mittsommer und deinem Geburtstag ist der Laden geschmückt.', 'At Christmas, New Year, Easter, carnival, midsummer and on your birthday the shop is decorated.', 'À Noël, au Nouvel An, à Pâques, au carnaval, à la Saint-Jean et à ton anniversaire, le magasin est décoré.', 'En Navidad, Año Nuevo, Pascua, Carnaval, San Juan y tu cumpleaños, la tienda está decorada.', 'A Natale, Capodanno, Pasqua, Carnevale, mezza estate e al tuo compleanno il negozio è addobbato.', 'Till jul, nyår, påsk, karneval, midsommar och din födelsedag är butiken pyntad.', 'Til jul, nytår, påske, fastelavn, sankthans og din fødselsdag er butikken pyntet.'],
      },
    ],
  },
  {
    id: '2026-11-14k',
    date: '2026-11-14',
    items: [
      {
        icon: '🎨', go: 'profile',
        t: ['Profilbild-Auswahl', 'Profile picture options', 'Choix de la photo', 'Opciones de foto', 'Scelta dell’immagine', 'Profilbildsval', 'Valg af profilbillede'],
        d: ['Tipp aufs Profilbild: Foto wählen, Selfie aufnehmen oder eine von 12 Vorlagen nehmen.', 'Tap your picture: choose a photo, take a selfie or pick one of 12 presets.', 'Touche ta photo : choisis une photo, prends un selfie ou un des 12 modèles.', 'Toca tu foto: elige una, hazte un selfie o usa una de 12 plantillas.', 'Tocca l’immagine: scegli una foto, scatta un selfie o usa uno dei 12 modelli.', 'Tryck på bilden: välj foto, ta en selfie eller välj en av 12 mallar.', 'Tryk på billedet: vælg foto, tag en selfie eller vælg en af 12 skabeloner.'],
      },
    ],
  },
  {
    id: '2026-11-14j',
    date: '2026-11-14',
    items: [
      {
        icon: '🎁', go: null,
        t: ['Seltenere Geschenke', 'Rarer gifts', 'Cadeaux plus rares', 'Regalos más raros', 'Regali più rari', 'Sällsyntare presenter', 'Sjældnere gaver'],
        d: ['Versteckte Geschenke können jetzt legendär – und ganz selten sogar mythisch – sein.', 'Hidden gifts can now be legendary – and very rarely even mythic.', 'Les cadeaux cachés peuvent être légendaires – et très rarement mythiques.', 'Los regalos ocultos pueden ser legendarios, y muy rara vez míticos.', 'I regali nascosti possono essere leggendari e, rarissimamente, mitici.', 'Gömda presenter kan nu vara legendariska – och mycket sällan mytiska.', 'Skjulte gaver kan nu være legendariske – og meget sjældent mytiske.'],
      },
    ],
  },
  {
    id: '2026-11-14i',
    date: '2026-11-14',
    items: [
      {
        icon: '🖼️', go: 'profile',
        t: ['Eigenes Profilbild', 'Your own profile picture', 'Ta propre photo de profil', 'Tu propia foto de perfil', 'La tua immagine del profilo', 'Egen profilbild', 'Dit eget profilbillede'],
        d: ['Im Profil aufs Bild tippen, Foto wählen, zuschneiden – fertig.', 'Tap your picture in the profile, pick a photo, crop – done.', 'Touche ta photo dans le profil, choisis, recadre – c’est fait.', 'Toca tu foto en el perfil, elige una, recórtala y listo.', 'Tocca l’immagine nel profilo, scegli, ritaglia – fatto.', 'Tryck på bilden i profilen, välj foto, beskär – klart.', 'Tryk på billedet i profilen, vælg foto, beskær – færdig.'],
      },
      {
        icon: '🌊', go: null,
        t: ['Sanftere Übergänge', 'Smoother transitions', 'Transitions plus douces', 'Transiciones más suaves', 'Transizioni più morbide', 'Mjukare övergångar', 'Blødere overgange'],
        d: ['Bereiche gleiten ineinander, Fenster blenden weich ein und aus.', 'Sections glide into each other, windows fade in and out softly.', 'Les sections glissent, les fenêtres apparaissent en douceur.', 'Las secciones se deslizan y las ventanas aparecen suavemente.', 'Le sezioni scorrono, le finestre appaiono e spariscono dolcemente.', 'Vyer glider in i varandra, fönster tonar mjukt in och ut.', 'Visninger glider ind i hinanden, vinduer toner blødt ind og ud.'],
      },
    ],
  },
  {
    id: '2026-11-14h',
    date: '2026-11-14',
    items: [
      {
        icon: '🎙️', go: 'records',
        t: ['Das Studio ist offen', 'The studio is open', 'Le studio est ouvert', 'El estudio está abierto', 'Lo studio è aperto', 'Studion är öppen', 'Studiet er åbent'],
        d: ['Im Laden geradeaus durch die Tür – mit zwei neuen Stationen.', 'Straight ahead through the door in the shop – with two new stations.', 'Tout droit au fond du magasin – avec deux nouvelles stations.', 'Al fondo de la tienda, por la puerta – con dos estaciones nuevas.', 'In fondo al negozio, oltre la porta – con due nuove postazioni.', 'Rakt fram genom dörren i butiken – med två nya stationer.', 'Lige frem gennem døren i butikken – med to nye stationer.'],
      },
      {
        icon: '✨', go: 'records',
        t: ['Platten veredeln', 'Refine records', 'Améliorer les disques', 'Mejorar discos', 'Migliora i dischi', 'Förädla skivor', 'Forædl plader'],
        d: ['Hebe Platten und CDs gegen Noten eine Seltenheit höher – bis mythisch.', 'Raise records and CDs one rarity higher for notes – up to mythic.', 'Monte tes disques et CD d’une rareté contre des notes – jusqu’à mythique.', 'Sube discos y CD una rareza a cambio de notas, hasta mítico.', 'Alza dischi e CD di una rarità con le note, fino a mitico.', 'Höj skivor och cd en sällsynthet mot noter – ända till mytisk.', 'Hæv plader og cd’er én sjældenhed for noder – helt op til mytisk.'],
      },
      {
        icon: '🎧', go: 'records',
        t: ['Intro-Quiz', 'Intro quiz', 'Quiz d’intro', 'Quiz de intros', 'Quiz degli intro', 'Introquiz', 'Introquiz'],
        d: ['Jeden Tag 5 Songs an 1–4 Sekunden erkennen und Noten verdienen.', 'Recognise 5 songs from 1–4 seconds every day and earn notes.', 'Reconnais 5 titres en 1 à 4 secondes chaque jour et gagne des notes.', 'Reconoce 5 canciones en 1–4 segundos cada día y gana notas.', 'Riconosci 5 canzoni in 1–4 secondi ogni giorno e guadagna note.', 'Känn igen 5 låtar på 1–4 sekunder varje dag och tjäna noter.', 'Genkend 5 sange på 1–4 sekunder hver dag og tjen noder.'],
      },
    ],
  },
  {
    id: '2026-11-14g',
    date: '2026-11-14',
    items: [
      {
        icon: '🚪', go: 'records',
        t: ['Begehbarer Plattenladen', 'Walk-in record shop', 'Disquaire à visiter', 'Tienda de discos recorrible', 'Negozio di dischi da esplorare', 'Skivbutik att gå in i', 'Pladebutik du kan gå ind i'],
        d: ['Tür auf, rein: rechts Platten, links CDs – antippen, anheben, kaufen.', 'Open the door: records on the right, CDs on the left – tap, lift, buy.', 'Entre : vinyles à droite, CD à gauche – touche, soulève, achète.', 'Entra: vinilos a la derecha, CD a la izquierda – toca, levanta, compra.', 'Entra: vinili a destra, CD a sinistra – tocca, solleva, compra.', 'In genom dörren: skivor till höger, cd till vänster – tryck, lyft, köp.', 'Ind ad døren: plader til højre, cd’er til venstre – tryk, løft, køb.'],
      },
      {
        icon: '🌈', go: 'records',
        t: ['Neue Seltenheit: Mythisch', 'New rarity: Mythic', 'Nouvelle rareté : Mythique', 'Nueva rareza: Mítico', 'Nuova rarità: Mitico', 'Ny sällsynthet: Mytisk', 'Ny sjældenhed: Mytisk'],
        d: ['Holografisch, signiert und noch seltener als legendär.', 'Holographic, signed and even rarer than legendary.', 'Holographique, dédicacé et plus rare que légendaire.', 'Holográfico, firmado y aún más raro que legendario.', 'Olografico, autografato e più raro del leggendario.', 'Holografisk, signerad och ännu ovanligare än legendarisk.', 'Holografisk, signeret og endnu sjældnere end legendarisk.'],
      },
    ],
  },
  {
    id: '2026-11-14f',
    date: '2026-11-14',
    items: [
      {
        icon: '🖼️', go: 'records',
        t: ['Fehlende Cover ergänzt', 'Missing covers filled in', 'Pochettes manquantes ajoutées', 'Portadas que faltaban', 'Copertine mancanti aggiunte', 'Saknade omslag tillagda', 'Manglende covers tilføjet'],
        d: ['Auch Platten und CDs in deiner Sammlung bekommen ihr Cover nachträglich.', 'Records and CDs in your collection now get their cover afterwards, too.', 'Les vinyles et CD de ta collection reçoivent aussi leur pochette.', 'Los discos y CD de tu colección también reciben su portada.', 'Anche dischi e CD della tua collezione ricevono la copertina.', 'Även skivor och cd-skivor i samlingen får sitt omslag i efterhand.', 'Også plader og cd’er i din samling får deres cover bagefter.'],
      },
    ],
  },
  {
    id: '2026-11-14e',
    date: '2026-11-14',
    items: [
      {
        icon: '🖼️', go: 'top',
        t: ['Cover viel schneller', 'Covers load much faster', 'Pochettes bien plus rapides', 'Portadas mucho más rápidas', 'Copertine molto più veloci', 'Omslag mycket snabbare', 'Covers meget hurtigere'],
        d: ['Nach einem Import erscheinen die Albumcover jetzt in wenigen Minuten.', 'After an import, album covers now show up within minutes.', 'Après un import, les pochettes apparaissent en quelques minutes.', 'Tras importar, las portadas aparecen en pocos minutos.', 'Dopo un’importazione le copertine compaiono in pochi minuti.', 'Efter en import syns omslagen nu inom några minuter.', 'Efter en import vises covers nu på få minutter.'],
      },
    ],
  },
  {
    id: '2026-11-14d',
    date: '2026-11-14',
    items: [
      {
        icon: '👆', go: 'wrapped',
        t: ['Rückblick wegwischen', 'Swipe away your review', 'Balaie pour fermer', 'Desliza para cerrar', 'Scorri per chiudere', 'Svep bort återblicken', 'Swipe tilbageblikket væk'],
        d: ['Hoch oder runter wischen schließt die Story.', 'Swipe up or down to close the story.', 'Balaie vers le haut ou le bas pour fermer la story.', 'Desliza arriba o abajo para cerrar la historia.', 'Scorri su o giù per chiudere la storia.', 'Svep upp eller ner för att stänga storyn.', 'Swipe op eller ned for at lukke storyen.'],
      },
    ],
  },
  {
    id: '2026-11-14c',
    date: '2026-11-14',
    items: [
      {
        icon: '🫧', go: 'glass',
        t: ['Liquid Glass', 'Liquid Glass', 'Liquid Glass', 'Liquid Glass', 'Liquid Glass', 'Liquid Glass', 'Liquid Glass'],
        d: ['Neuer Look aus Glas – im Profil unter Farbschema einschalten.', 'A new glass look – turn it on in your profile under colour scheme.', 'Un nouveau look en verre – à activer dans le profil, thème.', 'Nuevo aspecto de cristal – actívalo en el perfil, tema.', 'Nuovo look in vetro – attivalo nel profilo, tema.', 'Nytt glasutseende – slå på i profilen under färgtema.', 'Nyt glas-look – slå det til i profilen under farvetema.'],
      },
      {
        icon: '🎵', go: 'wrapped',
        t: ['Rückblick mit Musik', 'Year in review with music', 'Rétrospective en musique', 'Resumen con música', 'Riepilogo con musica', 'Återblick med musik', 'Tilbageblik med musik'],
        d: ['Zu jeder Folie läuft ein passender Song – mit DJ-Übergängen, stummschaltbar.', 'Every slide plays a matching song – with DJ transitions, can be muted.', 'Chaque diapo joue un titre assorti – transitions DJ, son coupable.', 'Cada diapositiva suena con su canción – transiciones DJ, silenciable.', 'Ogni slide ha la sua canzone – transizioni da DJ, silenziabile.', 'Varje bild spelar en passande låt – DJ-övergångar, kan tystas.', 'Hvert dias spiller en passende sang – DJ-overgange, kan slås fra.'],
      },
      {
        icon: '✨', go: 'wrapped',
        t: ['Anschaulichere Folien', 'Livelier slides', 'Diapos plus vivantes', 'Diapositivas más vivas', 'Slide più vivaci', 'Livligare bilder', 'Mere levende dias'],
        d: ['Plattenspieler, Genre-Donut, 24-Stunden-Uhr und flüssige Übergänge.', 'Turntable, genre donut, 24-hour clock and smooth transitions.', 'Platine, donut des genres, horloge 24 h et transitions fluides.', 'Tocadiscos, donut de géneros, reloj de 24 h y transiciones fluidas.', 'Giradischi, ciambella dei generi, orologio 24 h e transizioni fluide.', 'Skivspelare, genremunk, 24-timmarsklocka och mjuka övergångar.', 'Pladespiller, genre-donut, 24-timers ur og bløde overgange.'],
      },
      {
        icon: '✍️', go: 'records',
        t: ['Autogramme', 'Autographs', 'Autographes', 'Autógrafos', 'Autografi', 'Autografer', 'Autografer'],
        d: ['Legendäre Platten und CDs tragen jetzt ein eigenes Künstler-Autogramm.', 'Legendary records and CDs now carry their own artist autograph.', 'Les vinyles et CD légendaires portent un autographe de l’artiste.', 'Los discos y CD legendarios llevan un autógrafo del artista.', 'I dischi e CD leggendari hanno un autografo dell’artista.', 'Legendariska skivor och cd-skivor har nu en egen autograf.', 'Legendariske plader og cd’er har nu deres egen autograf.'],
      },
      {
        icon: '🪙', go: 'records',
        t: ['Glänzende Noten', 'Shiny notes', 'Notes brillantes', 'Notas brillantes', 'Note scintillanti', 'Glänsande noter', 'Skinnende noder'],
        d: ['Deine Noten funkeln, Preise sind immer sichtbar.', 'Your notes sparkle and prices are always shown.', 'Tes notes scintillent, les prix restent visibles.', 'Tus notas brillan y los precios siempre se ven.', 'Le tue note brillano, i prezzi sono sempre visibili.', 'Dina noter glittrar och priser syns alltid.', 'Dine noder funkler, og priser vises altid.'],
      },
    ],
  },
];
