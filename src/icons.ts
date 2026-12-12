export type IconName =
  | "sun"
  | "moon"
  | "calendar"
  | "users"
  | "sparkles"
  | "mapPin"
  | "ticket"
  | "network"
  | "brain"
  | "shield"
  | "workflow"
  | "sliders"
  | "arrowUpRight"
  | "arrowUp"
  | "arrowLeft"
  | "arrowRight"
  | "menu"
  | "close"
  | "plus"
  | "minus"
  | "check"
  | "download"
  | "search"
  | "zap"
  | "layers"
  | "compass"
  | "clock"
  | "shuffle"
  | "caretUp"
  | "caretDown"
  | "info"
  | "image"
  | "fileText"
  | "cpu"
  | "orbit"
  | "activity"
  | "play"
  | "pause"
  | "maximize"
  | "globe"
  | "terminal";

export function brandMarkSvg(size = 28): string {
  return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <rect x="1" y="1" width="26" height="26" rx="6" fill="#0C1629" stroke="#3B82F6" stroke-opacity="0.45" stroke-width="1.5"/>
    <path d="M8 9.5L14 14L8 18.5" stroke="#60A5FA" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M20 9.5L14 14L20 18.5" stroke="#FF5C1A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="8" cy="9.5" r="2.1" fill="#F1F5FB"/>
    <circle cx="8" cy="18.5" r="2.1" fill="#3B82F6"/>
    <circle cx="20" cy="9.5" r="2.1" fill="#FF5C1A"/>
    <circle cx="20" cy="18.5" r="2.1" fill="#22D3EE"/>
    <circle cx="14" cy="14" r="2.8" fill="#FF5C1A" stroke="#0C1629" stroke-width="1.2"/>
  </svg>`;
}

const PATHS: Record<IconName, string> = {
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>`,
  moon: `<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>`,
  calendar: `<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>`,
  users: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>`,
  sparkles: `<path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>`,
  mapPin: `<path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>`,
  ticket: `<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a1.5 1.5 0 0 0 0 3V16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a1.5 1.5 0 0 0 0-3V8z"/><path d="M14 6v12" stroke-dasharray="2 2"/>`,
  network: `<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M10.7 7.2L6.3 15.8M13.3 7.2l4.4 8.6M7.5 18h9"/>`,
  brain: `<path d="M9.5 4a3.5 3.5 0 0 0-3.5 3.5c0 .4.1.8.2 1.2A3.5 3.5 0 0 0 4 12a3.5 3.5 0 0 0 2.2 3.2A3.5 3.5 0 0 0 9.5 20H11V4H9.5z"/><path d="M14.5 4A3.5 3.5 0 0 1 18 7.5c0 .4-.1.8-.2 1.2A3.5 3.5 0 0 1 20 12a3.5 3.5 0 0 1-2.2 3.2A3.5 3.5 0 0 1 14.5 20H13V4h1.5z"/>`,
  shield: `<path d="M12 3l7 3v5c0 4.8-3 8.8-7 10-4-1.2-7-5.2-7-10V6l7-3z"/><path d="M9.5 12l2 2 3.5-3.5"/>`,
  workflow: `<rect x="3" y="4" width="6" height="6" rx="1.5"/><rect x="15" y="4" width="6" height="6" rx="1.5"/><rect x="9" y="14" width="6" height="6" rx="1.5"/><path d="M9 7h6M6 10v2a2 2 0 0 0 2 2h1M18 10v2a2 2 0 0 1-2 2h-1"/>`,
  sliders: `<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>`,
  arrowUpRight: `<path d="M7 17L17 7M9 7h8v8"/>`,
  arrowUp: `<path d="M12 19V5M6 11l6-6 6 6"/>`,
  arrowLeft: `<path d="M19 12H5M11 18l-6-6 6-6"/>`,
  arrowRight: `<path d="M5 12h14M13 6l6 6-6 6"/>`,
  menu: `<path d="M4 7h16M4 12h16M4 17h16"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  minus: `<path d="M5 12h14"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  download: `<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>`,
  zap: `<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>`,
  layers: `<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>`,
  compass: `<circle cx="12" cy="12" r="9"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5"/>`,
  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>`,
  shuffle: `<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>`,
  caretUp: `<path d="M6 15l6-6 6 6"/>`,
  caretDown: `<path d="M6 9l6 6 6-6"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>`,
  image: `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15l-5-5L5 20"/>`,
  fileText: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/>`,
  cpu: `<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.8"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>`,
  orbit: `<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-32 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(32 12 12)"/>`,
  activity: `<polyline points="22 12 18 12 15 20 9 4 6 12 2 12"/>`,
  play: `<polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="none"/>`,
  pause: `<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>`,
  maximize: `<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>`,
  terminal: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l4 3-4 3M13 15h4"/>`
};

export function iconSvg(name: IconName, size = 16): string {
  const path = PATHS[name] || PATHS.info;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
