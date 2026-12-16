/* Spotlfy – eigenes Icon-Set (Linien + farbige Fläche in der Akzentfarbe) statt Emojis.
   SpotlfyIcons.svg(name) liefert ein Icon als SVG-Text. Außerdem werden Emojis am Anfang von Texten der
   Oberfläche (Knöpfe, Überschriften, Hinweise) automatisch durch das passende Icon ersetzt. */
(() => {
  'use strict';
  const F = 'class="f"'; // Fläche in Akzentfarbe
  const P = {
    party: `<path ${F} d="M4 20l4.4-11.8 7.4 7.4z"/><path d="M4 20l4.4-11.8 7.4 7.4zM14 3.5v2.2M19.2 8.6h2.3M17.6 5l-1.6 1.6M11.5 8.8c.9-1.9 2.9-2.3 4.2-1.2M15.4 12.5c1-1.3 2.9-1.4 4.1-.2"/>`,
    headphones: `<path d="M4 15.5V12a8 8 0 0 1 16 0v3.5"/><rect ${F} x="3" y="14" width="5" height="7" rx="2"/><rect ${F} x="16" y="14" width="5" height="7" rx="2"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>`,
    gift: `<rect ${F} x="4.5" y="12.5" width="15" height="8" rx="1"/><rect x="3" y="8.5" width="18" height="4" rx="1.2"/><path d="M5 12.5v8h14v-8M12 8.5v12M12 8.5C10.6 5 6.5 4.6 6.5 6.9S9.8 8.5 12 8.5zM12 8.5c1.4-3.5 5.5-3.9 5.5-1.6S14.2 8.5 12 8.5z"/>`,
    sparkle: `<path ${F} d="M11 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/><path d="M11 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7zM19 15.5c.3 1.5 1 2.2 2.5 2.5-1.5.3-2.2 1-2.5 2.5-.3-1.5-1-2.2-2.5-2.5 1.5-.3 2.2-1 2.5-2.5z"/>`,
    disc: `<circle ${F} cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M7.2 10.2a5.2 5.2 0 0 1 3-3M16.8 13.8a5.2 5.2 0 0 1-3 3"/>`,
    flame: `<path ${F} d="M12 3c1 3.6 5.2 5.6 5.2 10.2a5.2 5.2 0 0 1-10.4 0c0-2.6 1.5-4.1 2.6-5.1.3 1.7 1 2.6 2 3.1.5-3.1-.5-5.6.6-8.2z"/><path d="M12 3c1 3.6 5.2 5.6 5.2 10.2a5.2 5.2 0 0 1-10.4 0c0-2.6 1.5-4.1 2.6-5.1.3 1.7 1 2.6 2 3.1.5-3.1-.5-5.6.6-8.2zM12 20.4a2.2 2.2 0 0 1-2.2-2.2c0-1.3 1.2-2 2.2-3.2 1 1.2 2.2 1.9 2.2 3.2a2.2 2.2 0 0 1-2.2 2.2z"/>`,
    mic: `<rect ${F} x="9" y="3" width="6" height="11" rx="3"/><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>`,
    moon: `<path ${F} d="M20 14.6A8 8 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6z"/><path d="M20 14.6A8 8 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6zM16 3.5v3M14.5 5h3"/>`,
    notes: `<path d="M9 18V6.5l10-2.2V16"/><circle ${F} cx="6.5" cy="18" r="2.5"/><circle ${F} cx="16.5" cy="16" r="2.5"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M9 10l10-2.2"/>`,
    bolt: `<path ${F} d="M13.5 2L4.5 13.5H11L10 22l9-11.5h-6.5z"/><path d="M13.5 2L4.5 13.5H11L10 22l9-11.5h-6.5z"/>`,
    map: `<path ${F} d="M9 4l6 2v14l-6-2z"/><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>`,
    compass: `<circle cx="12" cy="12" r="9"/><path ${F} d="M15.5 8.5l-2 5-5 2 2-5z"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>`,
    link: `<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>`,
    heart: `<path ${F} d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>`,
    people: `<circle ${F} cx="9" cy="8" r="3.2"/><circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.5"/><path d="M3 19.5a6 6 0 0 1 12 0M15 14.6a4.6 4.6 0 0 1 6.5 4.2"/>`,
    pin: `<path ${F} d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>`,
    palette: `<path ${F} d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.9s-1-1.6-1-2.6 1-1.9 2.2-1.9H18a3 3 0 0 0 3-3C21 6.6 17 3 12 3z"/><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.9s-1-1.6-1-2.6 1-1.9 2.2-1.9H18a3 3 0 0 0 3-3C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.1"/><circle cx="10" cy="7" r="1.1"/><circle cx="15" cy="7" r="1.1"/>`,
    tree: `<path ${F} d="M12 3l5 7h-2.6l3.8 6H5.8l3.8-6H7z"/><path d="M12 3l5 7h-2.6l3.8 6H5.8l3.8-6H7zM12 16v5M10 21h4"/>`,
    calendar: `<rect ${F} x="3" y="5" width="18" height="5" rx="2"/><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17.5h2"/>`,
    clock: `<circle ${F} cx="12" cy="13" r="8"/><circle cx="12" cy="13" r="8"/><path d="M12 9v4.2l2.8 1.8M9.5 2.5h5M12 2.5V5"/>`,
    image: `<rect x="3" y="4" width="18" height="16" rx="2.5"/><path ${F} d="M3 17l5-5 4 4 3-3 6 6v.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 17l5-5 4 4 3-3 6 6"/><circle cx="16" cy="8.5" r="1.7"/>`,
    camera: `<path ${F} d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>`,
    speaker: `<path ${F} d="M4 9h4l5-4v14l-5-4H4z"/><path d="M4 9h4l5-4v14l-5-4H4zM16.5 8.8a4.6 4.6 0 0 1 0 6.4M19 6.2a8.4 8.4 0 0 1 0 11.6"/>`,
    mute: `<path ${F} d="M4 9h4l5-4v14l-5-4H4z"/><path d="M4 9h4l5-4v14l-5-4H4zM16.5 9.5l5 5M21.5 9.5l-5 5"/>`,
    target: `<circle cx="12" cy="12" r="9"/><circle ${F} cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.8"/><path d="M12 12l7-7M16.5 4.5H19.5V7.5"/>`,
    bag: `<path ${F} d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8zM9 10V6.5a3 3 0 0 1 6 0V10"/>`,
    sliders: `<path d="M6 3v18M12 3v18M18 3v18"/><rect ${F} x="3.5" y="13" width="5" height="3.5" rx="1"/><rect ${F} x="9.5" y="6" width="5" height="3.5" rx="1"/><rect ${F} x="15.5" y="10" width="5" height="3.5" rx="1"/><rect x="3.5" y="13" width="5" height="3.5" rx="1"/><rect x="9.5" y="6" width="5" height="3.5" rx="1"/><rect x="15.5" y="10" width="5" height="3.5" rx="1"/>`,
    signal: `<path d="M4 20v-3M9 20v-7M14 20V9M19 20V4"/>`,
    offline: `<path d="M4 20v-3M9 20v-7M14 20v-4M19 20v-2M3 4l18 15"/>`,
    blossom: `<g ${F}><circle cx="12" cy="6.5" r="3.2"/><circle cx="17.2" cy="10.3" r="3.2"/><circle cx="15.2" cy="16.5" r="3.2"/><circle cx="8.8" cy="16.5" r="3.2"/><circle cx="6.8" cy="10.3" r="3.2"/></g><circle cx="12" cy="12" r="2.2"/><path d="M12 9.8V7M14.1 11.3l2.4-.8M13.3 13.8l1.5 2.1M10.7 13.8l-1.5 2.1M9.9 11.3l-2.4-.8"/>`,
    lock: `<rect ${F} x="5" y="11" width="14" height="10" rx="2.5"/><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>`,
    film: `<rect ${F} x="3" y="10" width="18" height="10" rx="1.5"/><rect x="3" y="10" width="18" height="10" rx="1.5"/><path d="M3.5 10l-.8-3.6 16.6-3.6.8 3.6zM7.4 5.6l2.2 3M12.3 4.6l2.2 3"/>`,
    books: `<path ${F} d="M10 4h4v16h-4z"/><path d="M4 4h4v16H4zM10 4h4v16h-4zM16.2 5.2l3.6-1 3 15.4-3.6 1z"/>`,
    rainbow: `<path d="M3 18a9 9 0 0 1 18 0M6.5 18a5.5 5.5 0 0 1 11 0"/><path ${F} d="M6.5 18a5.5 5.5 0 0 1 11 0h-2.5a3 3 0 0 0-6 0z"/>`,
    bubbles: `<circle ${F} cx="9" cy="14" r="5.5"/><circle cx="9" cy="14" r="5.5"/><circle cx="17" cy="7" r="3.2"/><circle cx="18.5" cy="15.5" r="1.8"/><path d="M6.8 12a2.6 2.6 0 0 1 2.2-1.4"/>`,
    phone: `<rect ${F} x="6.5" y="2.5" width="11" height="19" rx="2.6"/><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.8 18.5h2.4"/>`,
    screen: `<rect ${F} x="3" y="4" width="18" height="12" rx="2"/><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>`,
    drum: `<ellipse ${F} cx="12" cy="9" rx="8" ry="3"/><ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9M8 11.6l-1.5 7M16 11.6l1.5 7M15 3l-3 6M9 3l3 6"/>`,
    guitar: `<path ${F} d="M10.5 11.2c-2-1.6-5.4-.9-6.4 1.6-1 2.6.6 4.4 2.1 5 .6 1.5 2.4 3.1 5 2.1 2.5-1 3.2-4.4 1.6-6.4z"/><path d="M10.5 11.2c-2-1.6-5.4-.9-6.4 1.6-1 2.6.6 4.4 2.1 5 .6 1.5 2.4 3.1 5 2.1 2.5-1 3.2-4.4 1.6-6.4zM11 13l8.5-8.5M18 3l3 3M8.8 15.2l1.4 1.4"/>`,
    keys: `<rect ${F} x="3" y="5" width="18" height="14" rx="2"/><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7.5 19v-5M12 19v-5M16.5 19v-5M6 5v9h3V5M10.5 5v9h3V5M15 5v9h3V5"/>`,
    sax: `<path ${F} d="M14 3h4M16 3v10.5a6 6 0 0 1-12 0v-1h4v1a2 2 0 0 0 4 0z"/><path d="M14 3h4M16 3v10.5a6 6 0 0 1-12 0v-1h4v1a2 2 0 0 0 4 0V3"/>`,
    fireworks: `<circle ${F} cx="12" cy="10" r="2.2"/><path d="M12 3v3.5M12 13.5V21M5 10h3.5M15.5 10H19M7 5l2.4 2.4M14.6 12.6L17 15M17 5l-2.4 2.4M9.4 12.6L7 15"/>`,
    cake: `<rect ${F} x="4" y="12" width="16" height="8" rx="1.5"/><rect x="4" y="12" width="16" height="8" rx="1.5"/><path d="M4 15.5c2 1.2 4 1.2 5.3 0s4-1.2 5.4 0 4 1.2 5.3 0M8 12V9M12 12V9M16 12V9M8 5.5v1M12 5.5v1M16 5.5v1"/>`,
    repeat: `<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>`,
    trophy: `<path ${F} d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8 21h8M9 21l1-3.5h4l1 3.5"/>`,
    snow: `<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 6.8l2.5-2.3M9.5 19.5L12 17.2l2.5 2.3"/>`,
    bell: `<path ${F} d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/>`,
    belloff: `<path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 10.5V16l1.5 2h-15M10 21h4M3 3l18 18"/>`,
    search: `<circle ${F} cx="10.5" cy="10.5" r="6.5"/><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>`,
    trash: `<path ${F} d="M6 7h12l-1 13H7z"/><path d="M4 7h16M6 7l1 13h10l1-13M9.5 7V4h5v3M10 11v6M14 11v6"/>`,
    wrench: `<path ${F} d="M14.5 3.5a5 5 0 0 0-4.6 6.9L3.5 16.8a2.1 2.1 0 0 0 3 3l6.4-6.4a5 5 0 0 0 6.9-4.6l-3 3-2.8-.8-.8-2.8z"/><path d="M14.5 3.5a5 5 0 0 0-4.6 6.9L3.5 16.8a2.1 2.1 0 0 0 3 3l6.4-6.4a5 5 0 0 0 6.9-4.6l-3 3-2.8-.8-.8-2.8z"/>`,
    sun: `<circle ${F} cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>`,
    leaf: `<path ${F} d="M5 19C5 10 10 4 20 4c0 10-6 15-15 15z"/><path d="M5 19C5 10 10 4 20 4c0 10-6 15-15 15zM5 19l8-8"/>`,
    wave: `<path d="M2.5 9c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.6-1.8 4.8-1M2.5 15c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.6-1.8 4.8-1"/>`,
    pause: `<rect ${F} x="6" y="4.5" width="4" height="15" rx="1.2"/><rect ${F} x="14" y="4.5" width="4" height="15" rx="1.2"/><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/>`,
    play: `<path ${F} d="M7 4.5v15l12-7.5z"/><path d="M7 4.5v15l12-7.5z"/>`,
    loop: `<path d="M4.5 12a7.5 7.5 0 0 1 13-5.1L20 9.5M20 4.5v5h-5M19.5 12a7.5 7.5 0 0 1-13 5.1L4 14.5M4 19.5v-5h5"/>`,
    quote: `<path ${F} d="M4 18v-5c0-4 2-7 6-8v3c-2 .7-3 2.3-3 4h3v6zM14 18v-5c0-4 2-7 6-8v3c-2 .7-3 2.3-3 4h3v6z"/>`,
    studio: `<rect ${F} x="3" y="6" width="18" height="12" rx="2"/><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="8.5" cy="12" r="3"/><circle cx="8.5" cy="12" r=".8"/><path d="M14 9.5h4M14 12h4M14 14.5h2.5"/>`,
    hourglass: `<path ${F} d="M8 20h8c0-3.5-4-5-4-8 0 3-4 4.5-4 8z"/><path d="M6 3h12M6 21h12M7.5 3c0 4.5 4.5 6 4.5 9s-4.5 4.5-4.5 9M16.5 3c0 4.5-4.5 6-4.5 9s4.5 4.5 4.5 9"/>`,
    globe: `<circle ${F} cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>`,
    chart: `<path d="M4 4v16h16"/><path ${F} d="M7 16l4-5 3 3 5-7v9H7z"/><path d="M7 16l4-5 3 3 5-7"/>`,
    star: `<path ${F} d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/>`,
  };
  const EMOJI = {
    '🎉': 'party', '🎊': 'party', '🎧': 'headphones', '🎁': 'gift', '✨': 'sparkle', '🌟': 'sparkle', '⭐': 'star', '💿': 'disc', '🔥': 'flame',
    '🎙': 'mic', '🎤': 'mic', '🌙': 'moon', '⏾': 'moon', '🎶': 'notes', '🎵': 'notes', '⚡': 'bolt', '🗺': 'map', '🧭': 'compass', '🔗': 'link',
    '💞': 'heart', '💜': 'heart', '♥': 'heart', '🤝': 'people', '👥': 'people', '👯': 'people', '📍': 'pin', '🎨': 'palette', '🎄': 'tree',
    '📅': 'calendar', '📆': 'calendar', '🕰': 'clock', '⏱': 'clock', '🕐': 'clock', '⏳': 'hourglass', '🖼': 'image', '🎞': 'film', '📷': 'camera',
    '🔊': 'speaker', '🔇': 'mute', '🎯': 'target', '🛍': 'bag', '🛒': 'bag', '🎚': 'sliders', '📶': 'signal', '📴': 'offline', '🌸': 'blossom',
    '🌼': 'blossom', '🔒': 'lock', '🎬': 'film', '📚': 'books', '🌈': 'rainbow', '🫧': 'bubbles', '📱': 'phone', '🖥': 'screen', '🥁': 'drum',
    '🎸': 'guitar', '🎹': 'keys', '🎷': 'sax', '🎆': 'fireworks', '🎂': 'cake', '🔁': 'repeat', '🏆': 'trophy', '❄': 'snow', '🔔': 'bell',
    '🔕': 'belloff', '🔎': 'search', '🗑': 'trash', '🛠': 'wrench', '☀': 'sun', '🍂': 'leaf', '🌊': 'wave', '⏸': 'pause', '📈': 'chart',
  };
  const svg = (name, cls = '') => (P[name] ? `<svg class="ic ic-${name}${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>` : '');

  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `
    .ic{display:inline-block;width:1.2em;height:1.2em;vertical-align:-0.24em;fill:none;stroke:var(--accent,#1ed760);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none;overflow:visible}
    .ic .f,.ic path.f,.ic rect.f,.ic circle.f,.ic ellipse.f,.ic g.f>*{fill:var(--accent,#1ed760);fill-opacity:.28;stroke:none}
    .ic.on{stroke:currentColor}
    .ic.on .f,.ic.on g.f>*{fill:currentColor;fill-opacity:.22}
    .btn-primary .ic,.chip-btn[aria-pressed='true'] .ic,.legal-nav a.active .ic{stroke:currentColor}
    .ic-wrap{display:inline-flex;align-items:center;justify-content:center}
    .ic-wrap+.ic-sp{margin-left:.32em}` }));

  // ---------------------------------------------------------------- Emojis in der Oberfläche ersetzen
  const keys = Object.keys(EMOJI).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const LEAD = new RegExp(`^(\\s*)(${keys.join('|')})\\uFE0F?(\\s*)`);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'SELECT', 'TITLE', 'CANVAS', 'svg', 'SVG', 'CODE', 'PRE']);
  // Steht das Icon auf einer Fläche in Akzentfarbe (Knopf, aktiver Chip …), nimmt es die Schriftfarbe an
  let probe = null;
  const accentColors = () => {
    probe ||= Object.assign(document.createElement('i'), { style: 'position:absolute;visibility:hidden;color:var(--on-accent);background:var(--accent)' });
    if (!probe.isConnected) document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    return { on: cs.color, bg: cs.backgroundColor };
  };
  function onAccent(el) {
    const a = accentColors();
    for (let e = el, i = 0; e && e.nodeType === 1 && i < 4; e = e.parentElement, i++) {
      const cs = getComputedStyle(e);
      if (cs.backgroundColor === a.bg || cs.color === a.on && a.on !== getComputedStyle(document.body).color) return true;
      if (/gradient/.test(cs.backgroundImage) && cs.color === a.on) return true;
    }
    return false;
  }
  function fix(node) {
    const m = LEAD.exec(node.nodeValue);
    if (!m) return;
    const parent = node.parentNode;
    if (!parent || SKIP.has(parent.nodeName) || parent.closest?.('[contenteditable],.no-ic,svg')) return;
    const span = document.createElement('span');
    span.className = 'ic-wrap';
    span.innerHTML = svg(EMOJI[m[2]], onAccent(parent) ? 'on' : '');
    const rest = node.nodeValue.slice(m[0].length);
    parent.insertBefore(document.createTextNode(m[1]), node);
    parent.insertBefore(span, node);
    node.nodeValue = rest ? ` ${rest}` : '';
    if (rest) fix(node);
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) { fix(root); return; }
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const list = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (LEAD.test(n.nodeValue)) list.push(n);
    list.forEach(fix);
  }
  // Synchron im Observer (läuft vor dem nächsten Zeichnen) → kein kurzes Aufblitzen der Emojis
  function start() {
    scan(document.body);
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') fix(m.target);
        else m.addedNodes.forEach(scan);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  window.SpotlfyIcons = { svg, names: Object.keys(P) };
})();
