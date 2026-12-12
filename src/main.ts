import { DATA, type DayInfo, type Room, type Session, type Speaker, type Track } from "./data";
import { GALLERY_LIST, MEDIA_ASSETS, type MediaAsset, type MediaCategory } from "./assets";
import { brandMarkSvg, iconSvg, type IconName } from "./icons";
import { renderMarkdownToUi } from "./markdown";
import aboutMarkdownSource from "../about.md?raw";

type ThemeMode = "dark" | "light";

interface PassConfig {
  motif: Track["id"];
  density: number;
  symmetric: boolean;
  paletteIdx: number;
  name: string;
  role: string;
}

interface AppState {
  theme: ThemeMode;
  motionOn: boolean;
  agenda: string[];
  filters: {
    day: DayInfo["id"];
    tracks: Track["id"][];
    agendaOnly: boolean;
    view: "timeline" | "table";
  };
  speakersFilter: {
    tracks: Track["id"][];
    sort: "az" | "day";
  };
  talksFilter: {
    query: string;
    types: Session["type"][];
    tracks: Track["id"][];
    sortCol: "id" | "title" | "day";
    sortDir: "asc" | "desc";
    openId: string | null;
  };
  selectedRoom: string;
  ticketQty: Record<string, number>;
  ticketDay: string;
  ticketError: boolean;
  pass: PassConfig;
  routeCleanup: Array<() => void>;
  scrollAfterRoute: string | null;
}

interface RouteMatch {
  view: "home" | "schedule" | "speakers" | "speaker" | "talks" | "venue" | "tickets" | "badge" | "404";
  param?: string;
  key: string;
}

const PASS_PALETTES = [
  { id: "orange", name: "Neon Orange", accent: "#FF5C1A", secondary: "#3B82F6" },
  { id: "cobalt", name: "Cobalt Blue", accent: "#3B82F6", secondary: "#22D3EE" },
  { id: "cyan", name: "Electric Cyan", accent: "#22D3EE", secondary: "#FF5C1A" },
  { id: "amber", name: "Amber Gold", accent: "#F59E0B", secondary: "#FF5C1A" },
  { id: "emerald", name: "Signal Emerald", accent: "#10B981", secondary: "#3B82F6" }
];

const DEFAULT_PASS: PassConfig = {
  motif: "collab",
  density: 16,
  symmetric: true,
  paletteIdx: 0,
  name: "Alex Rivera",
  role: "ML Systems Engineer"
};

function esc(str: unknown): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normText(str: string): string {
  return String(str)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function fmtTime(hhmm: string): string {
  return String(hhmm).replace(":", ".");
}

function timeToMin(hhmm: string): number {
  const parts = hhmm.split(":");
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
}

function storageGet<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function storageSet(key: string, val: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage errors
  }
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const trackById = (id: string): Track => DATA.tracks.find(t => t.id === id) || DATA.tracks[0];
const roomById = (id: string): Room => DATA.rooms.find(r => r.id === id) || DATA.rooms[0];
const dayById = (id: string): DayInfo => DATA.days.find(d => d.id === id) || DATA.days[0];
const speakerById = (id: string): Speaker => DATA.speakers.find(s => s.id === id) || DATA.speakers[0];
const sessionById = (id: string): Session | undefined => DATA.sessions.find(s => s.id === id);
const sessionsByTrack = (id: Track["id"]): Session[] => DATA.sessions.filter(s => s.track === id);
const sessionsByDay = (id: DayInfo["id"]): Session[] => DATA.sessions.filter(s => s.day === id);
const sessionsBySpeaker = (id: string): Session[] => DATA.sessions.filter(s => s.speakers.includes(id));

const APP = (() => {
  const prefersReduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const savedMotion = storageGet<boolean | null>("cia_aai.motion", null);
  const initialMotion = savedMotion === null ? !prefersReduce : Boolean(savedMotion);

  const savedThemeAttr = document.documentElement.getAttribute("data-theme");
  const initialTheme: ThemeMode = savedThemeAttr === "light" ? "light" : "dark";

  const savedFilters = storageGet<Partial<AppState["filters"]>>("cia_aai.filters", {});
  const validTrackIds = new Set<Track["id"]>(["models", "collab", "agents", "safety"]);

  const state: AppState = {
    theme: initialTheme,
    motionOn: initialMotion,
    agenda: storageGet<string[]>("cia_aai.agenda", []),
    filters: {
      day: savedFilters.day && ["d1", "d2", "d3"].includes(savedFilters.day) ? savedFilters.day : "d1",
      tracks: Array.isArray(savedFilters.tracks)
        ? savedFilters.tracks.filter((t): t is Track["id"] => validTrackIds.has(t as Track["id"]))
        : [],
      agendaOnly: Boolean(savedFilters.agendaOnly),
      view: savedFilters.view === "table" ? "table" : "timeline"
    },
    speakersFilter: { tracks: [], sort: "az" },
    talksFilter: { query: "", types: [], tracks: [], sortCol: "id", sortDir: "asc", openId: null },
    selectedRoom: "hall-a",
    ticketQty: { "three-day": 0, day: 0, community: 0 },
    ticketDay: "",
    ticketError: false,
    pass: Object.assign({}, DEFAULT_PASS, storageGet<Partial<PassConfig>>("cia_aai.pass", {})),
    routeCleanup: [],
    scrollAfterRoute: null
  };

  if (!Array.isArray(state.agenda)) state.agenda = [];
  if (!validTrackIds.has(state.pass.motif)) state.pass.motif = "collab";
  if (typeof state.pass.density !== "number" || state.pass.density < 8 || state.pass.density > 24) {
    state.pass.density = 16;
  }
  if (typeof state.pass.paletteIdx !== "number" || state.pass.paletteIdx < 0 || state.pass.paletteIdx >= PASS_PALETTES.length) {
    state.pass.paletteIdx = 0;
  }

  function themeColors() {
    const isDark = state.theme === "dark";
    return {
      isDark,
      canvas: isDark ? "#070D19" : "#F5F7FB",
      surface: isDark ? "#0C1629" : "#FFFFFF",
      elevated: isDark ? "#12203B" : "#EAF0F9",
      ink: isDark ? "#F1F5FB" : "#0B162C",
      muted: isDark ? "#9EB2D0" : "#425470",
      border: isDark ? "#233659" : "#CBD5E1",
      accent: "#FF5C1A",
      accentText: isDark ? "#FF7840" : "#C83D04"
    };
  }

  function setTheme(theme: ThemeMode): void {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem("cia_aai.theme", theme);
    } catch {
      // Ignore storage error
    }

    const icon = theme === "dark" ? iconSvg("sun", 18) : iconSvg("moon", 18);
    const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    document.querySelectorAll<HTMLElement>(".theme-toggle-btn").forEach(btn => {
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      const wrap = btn.querySelector(".theme-icon-wrap");
      if (wrap) wrap.innerHTML = icon;
    });

    const footerThemeBtn = document.getElementById("footer-theme-btn");
    if (footerThemeBtn) {
      footerThemeBtn.innerHTML = `${theme === "dark" ? iconSvg("sun", 15) : iconSvg("moon", 15)}<span>${theme === "dark" ? "Light mode" : "Dark mode"}</span>`;
    }

    window.dispatchEvent(new CustomEvent("cia:themechange", { detail: { theme } }));
  }

  function setMotionState(on: boolean): void {
    state.motionOn = Boolean(on);
    storageSet("cia_aai.motion", state.motionOn);
    document.documentElement.classList.toggle("motion-on", state.motionOn);
    const text = state.motionOn ? "Motion: On" : "Motion: Off";
    const markup = `${iconSvg("zap", 14)}<span>${text}</span>`;

    ["motion-toggle-hero", "motion-toggle-mobile", "motion-toggle-footer"].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.innerHTML = markup;
        btn.setAttribute("aria-pressed", state.motionOn ? "true" : "false");
      }
    });

    window.dispatchEvent(new CustomEvent("cia:motionchange", { detail: { on: state.motionOn } }));
  }

  function toggleAgenda(sessionId: string): void {
    const idx = state.agenda.indexOf(sessionId);
    if (idx === -1) state.agenda.push(sessionId);
    else state.agenda.splice(idx, 1);
    storageSet("cia_aai.agenda", state.agenda);
  }

  function hasClash(session: Session): boolean {
    if (!state.agenda.includes(session.id)) return false;
    const sStart = timeToMin(session.start);
    const sEnd = timeToMin(session.end);
    return state.agenda.some(otherId => {
      if (otherId === session.id) return false;
      const o = sessionById(otherId);
      if (!o || o.day !== session.day) return false;
      const oStart = timeToMin(o.start);
      const oEnd = timeToMin(o.end);
      return sStart < oEnd && oStart < sEnd;
    });
  }

  const motion = (() => {
    const subs = new Set<(now: number) => void>();
    let rafId = 0;

    function tick(now: number): void {
      rafId = 0;
      if (document.visibilityState === "hidden" || subs.size === 0) return;
      for (const fn of Array.from(subs)) {
        try {
          fn(now);
        } catch {
          subs.delete(fn);
        }
      }
      if (subs.size > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function ensure(): void {
      if (!rafId && subs.size > 0 && document.visibilityState !== "hidden") {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        ensure();
      }
    });

    return {
      add(fn: (now: number) => void) {
        subs.add(fn);
        ensure();
      },
      remove(fn: (now: number) => void) {
        subs.delete(fn);
        if (subs.size === 0 && rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }
    };
  })();

  function svgStrike(): string {
    return `<svg class="btn-strike" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="100" x2="100" y2="0" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`;
  }

  // Tooltip controller
  const tipEl = document.getElementById("tip") as HTMLElement;
  let tipTimer = 0;

  function positionTip(rect: DOMRect): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    tipEl.classList.add("is-visible");
    const tw = tipEl.offsetWidth;
    const th = tipEl.offsetHeight;
    let left = rect.right + 8;
    let top = rect.top - th - 8;
    if (left + tw > vw - 8) left = Math.max(8, rect.left - tw - 8);
    if (top < 8) top = Math.min(vh - th - 8, rect.bottom + 8);
    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  }

  function showTip(rect: DOMRect, text: string, immediate: boolean): void {
    window.clearTimeout(tipTimer);
    if (!text) return;
    const run = () => {
      tipEl.textContent = text;
      positionTip(rect);
    };
    if (immediate) run();
    else tipTimer = window.setTimeout(run, 120);
  }

  function hideTip(): void {
    window.clearTimeout(tipTimer);
    tipEl.classList.remove("is-visible");
  }

  function initChrome(): void {
    const logoLink = document.getElementById("header-logo-link");
    if (logoLink) {
      logoLink.innerHTML = `${brandMarkSvg(28)}<span>${esc(DATA.meta.name)}</span>`;
    }

    const menuLogoLink = document.getElementById("menu-logo-link");
    if (menuLogoLink) {
      menuLogoLink.innerHTML = `${brandMarkSvg(26)}<span>${esc(DATA.meta.name)}</span>`;
    }

    const headerCtaSlot = document.querySelector("#header-cta .btn-icon-slot");
    if (headerCtaSlot) headerCtaSlot.innerHTML = iconSvg("ticket", 15);
    const menuCtaSlot = document.querySelector("#menu-tickets-btn .btn-icon-slot");
    if (menuCtaSlot) menuCtaSlot.innerHTML = iconSvg("ticket", 15);
    document.querySelectorAll(".about-btn-icon").forEach(slot => {
      slot.innerHTML = iconSvg("fileText", 15);
    });

    const openIconWrap = document.querySelector("#menu-open-btn .menu-icon-wrap");
    if (openIconWrap) openIconWrap.innerHTML = iconSvg("menu", 18);
    const closeIconWrap = document.querySelector("#menu-close-btn .close-icon-wrap");
    if (closeIconWrap) closeIconWrap.innerHTML = iconSvg("close", 18);

    const topBtnIcon = document.querySelector("#top-btn .top-btn-icon");
    if (topBtnIcon) topBtnIcon.innerHTML = iconSvg("arrowUp", 14);

    const headerNav = document.getElementById("header-nav");
    if (headerNav) {
      headerNav.innerHTML = DATA.nav
        .map(n => `<a class="nav-link" href="${esc(n.href)}">${esc(n.label)}</a>`)
        .join("");
    }

    const navIcons: Record<string, IconName> = {
      "#/schedule": "calendar",
      "#/speakers": "users",
      "#/talks": "sparkles",
      "#/venue": "mapPin",
      "#/badge": "sliders"
    };

    const menuNav = document.getElementById("menu-nav");
    if (menuNav) {
      menuNav.innerHTML = DATA.nav
        .map(
          n => `<a href="${esc(n.href)}">
            <span>${esc(n.label)}</span>
            ${iconSvg(navIcons[n.href] || "arrowRight", 20)}
          </a>`
        )
        .join("");
    }

    const footer = document.getElementById("site-footer");
    if (footer) {
      footer.innerHTML = `
        <div class="container">
          <div class="footer-top">
            <div>
              <a class="logo-link" href="#/" style="color:#F1F5FB;">
                ${brandMarkSvg(28)}
                <span>${esc(DATA.meta.name)}</span>
              </a>
              <p class="footer-brand-desc">
                Three days on Collaborative Intelligence Architecture (CIA), also known as AAI—machine learning systems, alignment, and human-AI collaboration.
              </p>
            </div>
            <div class="footer-controls">
              <button type="button" class="btn-secondary btn-sm" id="about-doc-btn-footer" aria-haspopup="dialog" aria-controls="about-doc-dialog" style="background:#0C1629;color:#F1F5FB;border-color:rgba(148,179,224,0.28);">
                ${iconSvg("fileText", 14)}<span>About App</span>
              </button>
              <button type="button" class="btn-secondary btn-sm" id="footer-theme-btn" style="background:#0C1629;color:#F1F5FB;border-color:rgba(148,179,224,0.28);"></button>
              <button type="button" class="btn-secondary btn-sm" id="motion-toggle-footer" aria-pressed="true" style="background:#0C1629;color:#F1F5FB;border-color:rgba(148,179,224,0.28);"></button>
            </div>
          </div>

          <div class="footer-cols">
            <div>
              <p class="footer-block-head">${iconSvg("mapPin", 14)}<span>Venue</span></p>
              <p class="t-small" style="color:#CBD5E1;">
                ${esc(DATA.meta.venue.name)}<br>
                ${esc(DATA.meta.venue.street)}<br>
                ${esc(DATA.meta.venue.city)}, ${esc(DATA.meta.venue.country)}
              </p>
            </div>
            <div>
              <p class="footer-block-head">${iconSvg("calendar", 14)}<span>Schedule</span></p>
              <p class="t-small" style="color:#CBD5E1;">
                15–17 September 2027<br>
                Doors 09.00 · Talks 10.00–16.30 ICT<br>
                Two halls · 640 seats total
              </p>
            </div>
            <div>
              <p class="footer-block-head">${iconSvg("compass", 14)}<span>Navigation</span></p>
              <ul class="footer-nav-list">
                ${DATA.nav
                  .map(
                    n => `<li><a class="footer-link" href="${esc(n.href)}">${iconSvg(navIcons[n.href] || "arrowRight", 14)}<span>${esc(n.label)}</span></a></li>`
                  )
                  .join("")}
                <li><a class="footer-link" href="#/tickets">${iconSvg("ticket", 14)}<span>Passes</span></a></li>
              </ul>
            </div>
            <div>
              <p class="footer-block-head">${iconSvg("sparkles", 14)}<span>Colophon</span></p>
              <p class="t-small" style="color:#CBD5E1;">${esc(DATA.copy.colophon)}</p>
            </div>
          </div>

          <div class="footer-bottom t-micro">
            <p>${esc(DATA.copy.honesty)}</p>
            <p>${esc(DATA.copy.version)}</p>
          </div>
        </div>
        <div class="footer-accent-bar" aria-hidden="true"></div>
      `;
    }

    // Wire Theme toggles
    document.querySelectorAll(".theme-toggle-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        setTheme(state.theme === "dark" ? "light" : "dark");
      });
    });
    const footerThemeBtn = document.getElementById("footer-theme-btn");
    if (footerThemeBtn) {
      footerThemeBtn.addEventListener("click", () => {
        setTheme(state.theme === "dark" ? "light" : "dark");
      });
    }
    setTheme(state.theme);

    // Wire Motion toggles
    ["motion-toggle-mobile", "motion-toggle-footer"].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", () => setMotionState(!state.motionOn));
    });
    setMotionState(state.motionOn);

    // Mobile menu
    const menuEl = document.getElementById("menu") as HTMLElement;
    const openBtn = document.getElementById("menu-open-btn") as HTMLElement;
    const closeBtn = document.getElementById("menu-close-btn") as HTMLElement;

    function closeMenu(returnFocus: boolean): void {
      menuEl.classList.remove("is-open");
      document.documentElement.classList.remove("menu-open");
      openBtn.setAttribute("aria-expanded", "false");
      if (returnFocus) openBtn.focus();
    }

    function openMenu(): void {
      menuEl.classList.add("is-open");
      document.documentElement.classList.add("menu-open");
      openBtn.setAttribute("aria-expanded", "true");
      closeBtn.focus();
    }

    openBtn.addEventListener("click", openMenu);
    closeBtn.addEventListener("click", () => closeMenu(true));
    menuEl.addEventListener("click", e => {
      if ((e.target as HTMLElement).closest("a")) closeMenu(false);
    });
    menuEl.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
      }
    });

    const topBtn = document.getElementById("top-btn") as HTMLElement;
    topBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: state.motionOn ? "smooth" : "auto" });
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") hideTip();
    });

    // About.md Documentation Reader Modal
    const aboutDlg = document.getElementById("about-doc-dialog") as HTMLDialogElement | null;
    const parsedAbout = renderMarkdownToUi(aboutMarkdownSource);
    let aboutMode: "rendered" | "raw" = "rendered";
    let aboutReturnEl: HTMLElement | null = null;

    function renderAboutDialogBody(): void {
      if (!aboutDlg) return;
      const tocMarkup =
        aboutMode === "rendered" && parsedAbout.sections.length > 0
          ? `<nav class="about-doc-toc" aria-label="Document sections">
              ${parsedAbout.sections
                .map(
                  sec => `<button type="button" class="about-toc-btn" data-about-jump="${esc(sec.id)}">${esc(sec.title)}</button>`
                )
                .join("")}
            </nav>`
          : "";

      aboutDlg.innerHTML = `
        <div class="about-doc-head">
          <div class="about-doc-title-group">
            <span class="about-doc-badge">${iconSvg("fileText", 14)}<span>about.md</span></span>
            <h2 class="t-small fw-600" id="about-doc-title">Application Overview & Tech Stack</h2>
          </div>
          <div class="about-doc-head-actions">
            <div class="seg-group" role="group" aria-label="Document view mode">
              <button type="button" class="chip-toggle" data-about-mode="rendered" aria-pressed="${aboutMode === "rendered" ? "true" : "false"}">Formatted</button>
              <button type="button" class="chip-toggle" data-about-mode="raw" aria-pressed="${aboutMode === "raw" ? "true" : "false"}">Markdown</button>
            </div>
            <button type="button" class="btn-secondary btn-sm" id="about-doc-dl-btn">
              ${iconSvg("download", 14)}<span>Download</span>
            </button>
            <button type="button" class="icon-btn" id="about-doc-close-btn" aria-label="Close about dialog">
              ${iconSvg("close", 16)}
            </button>
          </div>
        </div>
        ${tocMarkup}
        <div class="about-doc-scroll" id="about-doc-scroll">
          ${
            aboutMode === "rendered"
              ? `<article class="md-body">${parsedAbout.html}</article>`
              : `<pre class="md-raw-pre"><code>${esc(aboutMarkdownSource)}</code></pre>`
          }
        </div>
        <div class="about-doc-foot t-micro t-muted">
          <span>CIA · AAI · Source: /about.md · ${parsedAbout.sections.length} sections</span>
          <button type="button" class="btn-text t-micro" id="about-doc-close-foot">Close reader</button>
        </div>
      `;

      const scrollWrap = document.getElementById("about-doc-scroll");
      aboutDlg.querySelectorAll<HTMLElement>("[data-about-jump]").forEach(btn => {
        btn.addEventListener("click", () => {
          const target = document.getElementById(btn.dataset.aboutJump || "");
          if (target && scrollWrap) {
            target.scrollIntoView({ behavior: state.motionOn ? "smooth" : "auto", block: "start" });
          }
        });
      });

      aboutDlg.querySelectorAll<HTMLElement>("[data-about-mode]").forEach(btn => {
        btn.addEventListener("click", () => {
          aboutMode = btn.dataset.aboutMode === "raw" ? "raw" : "rendered";
          renderAboutDialogBody();
        });
      });

      document.getElementById("about-doc-dl-btn")?.addEventListener("click", () => {
        const blob = new Blob([aboutMarkdownSource], { type: "text/markdown;charset=utf-8" });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = "about.md";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      });

      const closeAbout = () => {
        if (typeof aboutDlg.close === "function") aboutDlg.close();
        else aboutDlg.removeAttribute("open");
        aboutReturnEl?.focus();
      };

      document.getElementById("about-doc-close-btn")?.addEventListener("click", closeAbout);
      document.getElementById("about-doc-close-foot")?.addEventListener("click", closeAbout);
    }

    function openAboutDialog(trigger?: HTMLElement | null): void {
      if (!aboutDlg) return;
      aboutReturnEl = trigger || null;
      if (menuEl.classList.contains("is-open")) closeMenu(false);
      renderAboutDialogBody();
      if (typeof aboutDlg.showModal === "function") aboutDlg.showModal();
      else aboutDlg.setAttribute("open", "");
      document.getElementById("about-doc-close-btn")?.focus();
    }

    aboutDlg?.addEventListener("click", e => {
      if (e.target === aboutDlg) {
        if (typeof aboutDlg.close === "function") aboutDlg.close();
        else aboutDlg.removeAttribute("open");
        aboutReturnEl?.focus();
      }
    });

    ["about-doc-btn-header", "about-doc-btn-mobile", "about-doc-btn-footer"].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener("click", () => openAboutDialog(btn));
    });
    window.addEventListener("cia:openabout", e => {
      const detail = (e as CustomEvent<{ trigger?: HTMLElement }>).detail;
      openAboutDialog(detail?.trigger || null);
    });
  }

  let revealIO: IntersectionObserver | null = null;

  function setupObservers(): void {
    if (revealIO) revealIO.disconnect();
    const topBtn = document.getElementById("top-btn");

    const syncTopBtn = () => {
      if (topBtn) topBtn.classList.toggle("is-visible", window.scrollY >= window.innerHeight * 0.7);
    };
    window.addEventListener("scroll", syncTopBtn, { passive: true });
    state.routeCleanup.push(() => window.removeEventListener("scroll", syncTopBtn));
    syncTopBtn();

    const revealEls = Array.from(document.querySelectorAll(".reveal-text, .reveal-block"));
    if (!state.motionOn) {
      revealEls.forEach(el => {
        el.classList.remove("is-pending");
        el.classList.add("is-shown");
      });
    } else {
      revealEls.forEach(el => el.classList.add("is-pending"));
      revealIO = new IntersectionObserver(
        entries => {
          let batch = 0;
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const el = entry.target;
              const delay = Math.min(batch, 6) * 30;
              batch++;
              window.setTimeout(() => {
                el.classList.remove("is-pending");
                el.classList.add("is-shown");
              }, delay);
              revealIO?.unobserve(el);
            }
          }
        },
        { threshold: 0.1 }
      );
      revealEls.forEach(el => revealIO?.observe(el));
    }
  }

  // Generative Neural Topology Portrait Renderer (Crisp Vector Canvas)
  function initPortraitCanvas(
    canvas: HTMLCanvasElement,
    speaker: Speaker,
    opts?: { attentionHeads?: number }
  ) {
    let headCount = opts?.attentionHeads ?? 16;
    let hoverProg = 0;
    let targetHover = 0;
    let animRunning = false;
    let lastSize = 0;

    const rng = makeRng(speaker.visual.seed * 7919);
    const maxNodes = 32;
    const baseNodes: Array<{ angle: number; radius: number; size: number; speed: number; group: number }> = [];
    for (let i = 0; i < maxNodes; i++) {
      const ring = i % 3;
      const baseR = ring === 0 ? 0.22 : ring === 1 ? 0.34 : 0.43;
      baseNodes.push({
        angle: (i / maxNodes) * Math.PI * 2 + rng() * 0.35,
        radius: baseR + (rng() - 0.5) * 0.04,
        size: 2.2 + rng() * 2.4,
        speed: (rng() > 0.5 ? 1 : -1) * (0.12 + rng() * 0.22),
        group: i % 2
      });
    }

    function sizeCanvas(): boolean {
      const rect = canvas.getBoundingClientRect();
      const cssSize = Math.round(rect.width);
      if (cssSize <= 0 || cssSize === lastSize) return cssSize > 0;
      lastSize = cssSize;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssSize * dpr);
      canvas.height = Math.round(cssSize * dpr);
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    }

    function drawFrame(now: number): void {
      const ctx = canvas.getContext("2d");
      if (!ctx || lastSize <= 0) return;
      const s = lastSize;
      const cx = s * 0.5;
      const cy = s * 0.5;
      const tSec = state.motionOn ? now * 0.001 : 0;

      // Navy card backdrop with radial depth
      const grad = ctx.createRadialGradient(cx, cy, s * 0.06, cx, cy, s * 0.65);
      grad.addColorStop(0, "#12203B");
      grad.addColorStop(1, "#070D19");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      // Subtle concentric manifold rings
      [0.22, 0.33, 0.43].forEach((rFrac, rIdx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, s * rFrac + hoverProg * (rIdx + 1) * 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = rIdx === 1 ? "rgba(59, 130, 246, 0.22)" : "rgba(148, 179, 224, 0.14)";
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Compute active node positions up to headCount
      const activeCount = Math.max(4, Math.min(maxNodes, headCount));
      const pts: Array<{ x: number; y: number; size: number; group: number }> = [];
      for (let i = 0; i < activeCount; i++) {
        const n = baseNodes[i];
        const a = n.angle + tSec * n.speed * (0.25 + hoverProg * 0.75);
        const r = s * n.radius * (1 + hoverProg * 0.05);
        pts.push({
          x: cx + Math.cos(a) * r,
          y: cy + Math.sin(a) * r,
          size: n.size * (s / 240),
          group: n.group
        });
      }

      // Draw attention connections between neighboring heads & central core
      for (let i = 0; i < pts.length; i++) {
        const p1 = pts[i];
        const p2 = pts[(i + 1) % pts.length];
        const p3 = pts[(i + 3) % pts.length];

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = p1.group === 0 ? speaker.visual.accent : speaker.visual.secondary;
        ctx.globalAlpha = 0.22 + hoverProg * 0.28;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(cx, cy, p3.x, p3.y);
        ctx.strokeStyle = speaker.visual.secondary;
        ctx.globalAlpha = 0.12 + hoverProg * 0.18;
        ctx.lineWidth = 0.9;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = "rgba(241, 245, 251, 0.22)";
        ctx.globalAlpha = 0.2 + hoverProg * 0.2;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Draw orbital attention nodes
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, p.size), 0, Math.PI * 2);
        ctx.fillStyle = p.group === 0 ? speaker.visual.accent : speaker.visual.secondary;
        ctx.fill();
      }

      // Central human-AI dual emblem + speaker initials
      const coreR = s * 0.145;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR + 3 + hoverProg * 3, 0, Math.PI * 2);
      ctx.fillStyle = "#070D19";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = speaker.visual.accent;
      ctx.stroke();

      ctx.fillStyle = "#F1F5FB";
      ctx.font = `700 ${Math.round(s * 0.11)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(speaker.initials, cx, cy + 1);

      // Corner layer readout
      ctx.fillStyle = "rgba(158, 178, 208, 0.78)";
      ctx.font = `500 ${Math.max(10, Math.round(s * 0.048))}px "JetBrains Mono", monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`H${String(activeCount).padStart(2, "0")}`, Math.round(s * 0.06), Math.round(s * 0.06));
    }

    function tick(now: number): void {
      if (Math.abs(hoverProg - targetHover) > 0.01) {
        hoverProg += (targetHover - hoverProg) * 0.18;
      } else {
        hoverProg = targetHover;
      }
      drawFrame(now);
      if (!state.motionOn && Math.abs(hoverProg - targetHover) <= 0.01) {
        animRunning = false;
        motion.remove(tick);
      } else if (targetHover === 0 && hoverProg === 0) {
        animRunning = false;
        motion.remove(tick);
      }
    }

    function startAnim(): void {
      if (!animRunning) {
        animRunning = true;
        motion.add(tick);
      }
    }

    function renderImmediate(): void {
      if (sizeCanvas()) drawFrame(performance.now());
    }

    let rTimer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(rTimer);
      rTimer = window.setTimeout(() => {
        const prev = lastSize;
        sizeCanvas();
        if (lastSize !== prev) drawFrame(performance.now());
      }, 120);
    });
    ro.observe(canvas);

    const hoverTarget = canvas.closest("a") || canvas;
    if (window.matchMedia && window.matchMedia("(hover: hover)").matches) {
      const setHover = (on: boolean) => {
        targetHover = on ? 1 : 0;
        if (!state.motionOn) {
          hoverProg = targetHover;
          renderImmediate();
        } else {
          startAnim();
        }
      };
      hoverTarget.addEventListener("mouseenter", () => setHover(true));
      hoverTarget.addEventListener("mouseleave", () => setHover(false));
      hoverTarget.addEventListener("focusin", () => setHover(true));
      hoverTarget.addEventListener("focusout", () => setHover(false));
    }

    const onMotionChange = () => {
      if (!state.motionOn) {
        animRunning = false;
        motion.remove(tick);
        renderImmediate();
      }
    };
    window.addEventListener("cia:motionchange", onMotionChange);

    state.routeCleanup.push(() => {
      ro.disconnect();
      window.clearTimeout(rTimer);
      motion.remove(tick);
      window.removeEventListener("cia:motionchange", onMotionChange);
    });

    window.requestAnimationFrame(renderImmediate);

    return {
      setAttentionHeads(heads: number) {
        headCount = heads;
        renderImmediate();
      }
    };
  }

  // Capacity Matrix Component
  function buildCapacityGrid(container: HTMLElement, opts: { withSelection?: boolean; instant?: boolean }) {
    const o = opts || {};
    const three = DATA.tickets[0];
    const day = DATA.tickets[1];
    const comm = DATA.tickets[2];
    const total = DATA.meta.capacity;
    const isMobile = window.innerWidth < 768;
    const cols = isMobile ? 20 : 40;
    const rows = Math.ceil(total / cols);
    const gap = window.innerWidth >= 1024 ? 2 : 1.5;
    const cell = 10;
    const step = cell + gap;
    const vbW = cols * step - gap;
    const vbH = rows * step - gap;

    const cellsMeta: Array<{ idx: number; tier: string; color: string; label: string }> = [];
    for (let i = 0; i < total; i++) {
      let tier = "open";
      let color = "transparent";
      let label = `Seat ${i + 1} of ${total} · open`;
      if (i < three.sold) {
        tier = "three-day";
        color = three.color;
        label = `Seat ${i + 1} of ${total} · three-day pass, allocated`;
      } else if (i < three.sold + day.sold) {
        tier = "day";
        color = day.color;
        label = `Seat ${i + 1} of ${total} · day pass, allocated`;
      } else if (i < three.sold + day.sold + comm.sold) {
        tier = "community";
        color = comm.color;
        label = `Seat ${i + 1} of ${total} · community pass, allocated`;
      }
      cellsMeta.push({ idx: i, tier, color, label });
    }

    const soldTotal = three.sold + day.sold + comm.sold;
    const openTotal = total - soldTotal;

    const tc = themeColors();
    let rects = "";
    for (let i = 0; i < total; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = c * step;
      const y = r * step;
      rects += `<rect data-ci="${i}" x="${x + 0.5}" y="${y + 0.5}" width="${cell - 1}" height="${cell - 1}" rx="2" fill="${tc.elevated}" stroke="${tc.border}" stroke-width="0.7"/>`;
    }

    container.innerHTML = `
      <figure class="capacity-fig">
        <div class="capacity-svg-wrap" tabindex="0" role="img" aria-label="Seat allocation chart: ${soldTotal} of ${total} passes allocated, ${openTotal} open. Use arrow keys to inspect seats.">
          <svg class="capacity-svg" viewBox="0 0 ${vbW} ${vbH}" aria-hidden="true">${rects}<rect id="cap-focus-ring" x="0" y="0" width="${cell}" height="${cell}" rx="2" fill="none" stroke="${tc.accent}" stroke-width="2" visibility="hidden"/></svg>
        </div>
        <figcaption class="t-micro t-muted" style="margin-top:10px;">Fig. 1 — Chaktomuk Hall capacity: ${total} total seats across Hall A and Studio B.</figcaption>
        <ul class="capacity-legend t-micro">
          <li class="legend-item"><span class="legend-swatch" style="background:${three.color}"></span>Three-day pass, ${three.sold} allocated</li>
          <li class="legend-item"><span class="legend-swatch" style="background:${day.color}"></span>Day pass, ${day.sold} allocated</li>
          <li class="legend-item"><span class="legend-swatch" style="background:${comm.color}"></span>Community pass, ${comm.sold} allocated</li>
          <li class="legend-item"><span class="legend-swatch" style="background:${tc.elevated}"></span>Available, ${openTotal}</li>
          ${o.withSelection ? `<li class="legend-item"><span class="legend-swatch" style="background:${tc.ink}"></span>Selected</li>` : ""}
        </ul>
      </figure>
    `;

    const svg = container.querySelector(".capacity-svg") as SVGSVGElement;
    const wrap = container.querySelector(".capacity-svg-wrap") as HTMLElement;
    const focusRing = svg.querySelector("#cap-focus-ring") as SVGRectElement;
    const rectEls = Array.from(svg.querySelectorAll("rect[data-ci]"));
    let filledCount = 0;
    let selectedOverlay = 0;

    function paintCell(i: number, isSelected: boolean): void {
      const m = cellsMeta[i];
      const el = rectEls[i];
      if (!el) return;
      const cur = themeColors();
      if (isSelected) {
        el.setAttribute("fill", cur.ink);
        el.removeAttribute("stroke");
      } else if (m.tier === "open" || i >= filledCount) {
        el.setAttribute("fill", cur.elevated);
        el.setAttribute("stroke", cur.border);
        el.setAttribute("stroke-width", "0.7");
      } else {
        el.setAttribute("fill", m.color);
        el.removeAttribute("stroke");
      }
    }

    function fillImmediate(): void {
      filledCount = soldTotal;
      for (let i = 0; i < soldTotal; i++) paintCell(i, false);
      for (let i = soldTotal; i < total; i++) paintCell(i, i - soldTotal < selectedOverlay);
    }

    let fillAnimRunning = false;
    function tickFill(): void {
      const nextEnd = Math.min(soldTotal, filledCount + 14);
      for (let i = filledCount; i < nextEnd; i++) {
        filledCount = i + 1;
        paintCell(i, false);
      }
      if (filledCount >= soldTotal) {
        fillAnimRunning = false;
        motion.remove(tickFill);
      }
    }

    if (!state.motionOn || o.instant) {
      fillImmediate();
    } else {
      const io = new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              io.disconnect();
              if (!state.motionOn) {
                fillImmediate();
              } else if (!fillAnimRunning) {
                fillAnimRunning = true;
                motion.add(tickFill);
              }
            }
          }
        },
        { threshold: 0.25 }
      );
      io.observe(svg);
      state.routeCleanup.push(() => {
        io.disconnect();
        motion.remove(tickFill);
      });
    }

    const onTheme = () => fillImmediate();
    window.addEventListener("cia:themechange", onTheme);
    state.routeCleanup.push(() => window.removeEventListener("cia:themechange", onTheme));

    svg.addEventListener("pointermove", e => {
      const rectEl = (e.target as HTMLElement).closest("rect[data-ci]") as SVGRectElement | null;
      if (!rectEl) {
        hideTip();
        return;
      }
      const idx = Number(rectEl.dataset.ci);
      const isSel = idx >= soldTotal && idx - soldTotal < selectedOverlay;
      const msg = isSel ? `Seat ${idx + 1} of ${total} · selected` : cellsMeta[idx].label;
      showTip(rectEl.getBoundingClientRect(), msg, false);
    });
    svg.addEventListener("pointerleave", hideTip);

    let keyIdx = 0;
    const showKeyCell = () => {
      const c = keyIdx % cols;
      const r = Math.floor(keyIdx / cols);
      focusRing.setAttribute("x", String(c * step - 1));
      focusRing.setAttribute("y", String(r * step - 1));
      focusRing.setAttribute("width", String(cell + 2));
      focusRing.setAttribute("height", String(cell + 2));
      focusRing.setAttribute("visibility", "visible");
      const isSel = keyIdx >= soldTotal && keyIdx - soldTotal < selectedOverlay;
      const msg = isSel ? `Seat ${keyIdx + 1} of ${total} · selected` : cellsMeta[keyIdx].label;
      showTip(rectEls[keyIdx].getBoundingClientRect(), msg, true);
    };

    wrap.addEventListener("focus", showKeyCell);
    wrap.addEventListener("blur", () => {
      focusRing.setAttribute("visibility", "hidden");
      hideTip();
    });
    wrap.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") keyIdx = Math.min(total - 1, keyIdx + 1);
      else if (e.key === "ArrowLeft") keyIdx = Math.max(0, keyIdx - 1);
      else if (e.key === "ArrowDown") keyIdx = Math.min(total - 1, keyIdx + cols);
      else if (e.key === "ArrowUp") keyIdx = Math.max(0, keyIdx - cols);
      else return;
      e.preventDefault();
      showKeyCell();
    });

    let selTimer = 0;
    return {
      setSelected(count: number) {
        window.clearInterval(selTimer);
        if (!state.motionOn) {
          selectedOverlay = count;
          for (let i = soldTotal; i < total; i++) {
            paintCell(i, i - soldTotal < selectedOverlay);
          }
          return;
        }
        if (count === selectedOverlay) return;
        selTimer = window.setInterval(() => {
          if (selectedOverlay < count) {
            selectedOverlay++;
            paintCell(soldTotal + selectedOverlay - 1, true);
          } else if (selectedOverlay > count) {
            paintCell(soldTotal + selectedOverlay - 1, false);
            selectedOverlay--;
          }
          if (selectedOverlay === count) window.clearInterval(selTimer);
        }, 25);
      }
    };
  }

  // Landing Page (#/)
  function renderHome(main: HTMLElement): void {
    document.title = DATA.copy.homeTitle;
    const c = DATA.copy;
    const totalSold = DATA.tickets.reduce((a, t) => a + t.sold, 0);
    const totalLeft = DATA.tickets.reduce((a, t) => a + t.left, 0);

    const trackIconFor = (id: Track["id"]): IconName => {
      if (id === "models") return "cpu";
      if (id === "collab") return "orbit";
      if (id === "agents") return "workflow";
      return "shield";
    };

    const initialAsset = GALLERY_LIST[0];
    const headlineHtml = esc(c.heroH1).replace(
      "(CIA / AAI)",
      `<span class="hero-headline-accent">(CIA / AAI)</span>`
    );

    main.innerHTML = `
      <section class="hero-sec" id="hero" data-surface="primary">
        <div class="container">
          <div class="hero-top-grid">
            <div class="hero-copy-col">
              <div>
                <div class="hero-status-bar">
                  <div class="hero-meta-line">
                    ${iconSvg("calendar", 14)}
                    <span>15–17 Sep 2027</span>
                    <span aria-hidden="true">·</span>
                    ${iconSvg("mapPin", 14)}
                    <span>Chaktomuk Hall, Phnom Penh</span>
                  </div>
                  <div class="hero-live-cd tnum" id="hero-live-cd" aria-label="Live countdown to Phnom Penh opening in Indochina Time">
                    <span class="hero-live-dot" aria-hidden="true"></span>
                    ${iconSvg("activity", 13)}
                    <span id="hero-live-cd-text">Loading ICT…</span>
                  </div>
                </div>

                <h1 class="hero-headline reveal-text">${headlineHtml}</h1>
                <p class="hero-subcopy reveal-text">${esc(c.heroSub)}</p>

                <div class="hero-cta-row">
                  <a class="btn-primary" href="#/tickets">
                    <span class="btn-inner">${iconSvg("ticket", 16)}<span>Get Passes</span></span>
                  </a>
                  <a class="btn-secondary" href="#/schedule">
                    ${iconSvg("calendar", 16)}<span>Explore Schedule</span>
                  </a>
                  <button type="button" class="btn-secondary" id="hero-about-doc-btn" aria-haspopup="dialog" aria-controls="about-doc-dialog">
                    ${iconSvg("fileText", 16)}<span>About App</span>
                  </button>
                </div>
              </div>

              <div class="hero-metrics-strip reveal-block" aria-label="Summit key facts">
                <div class="hero-metric-tile">
                  <div class="hero-fact-head">${iconSvg("mapPin", 13)}<span class="hero-fact-label">Venue</span></div>
                  <div class="hero-fact-val">Chaktomuk Hall</div>
                </div>
                <div class="hero-metric-tile">
                  <div class="hero-fact-head">${iconSvg("users", 13)}<span class="hero-fact-label">Capacity</span></div>
                  <div class="hero-fact-val tnum">640 · 2 Halls</div>
                </div>
                <div class="hero-metric-tile">
                  <div class="hero-fact-head">${iconSvg("terminal", 13)}<span class="hero-fact-label">Format</span></div>
                  <div class="hero-fact-val tnum">18 Talks & Labs</div>
                </div>
                <div class="hero-metric-tile">
                  <div class="hero-fact-head">${iconSvg("ticket", 13)}<span class="hero-fact-label">Passes</span></div>
                  <div class="hero-fact-val tnum t-accent">${totalLeft} Left</div>
                </div>
              </div>
            </div>

            <aside class="hero-spotlight-card reveal-block" aria-label="Interactive Phnom Penh and AI research visual spotlight">
              <div class="hero-spotlight-bar">
                <div class="hero-spotlight-status">
                  <span id="hero-spot-cat-icon">${iconSvg(initialAsset.category === "urban" ? "globe" : "cpu", 14)}</span>
                  <span class="tnum" id="hero-spot-counter">01 / ${String(GALLERY_LIST.length).padStart(2, "0")}</span>
                  <span aria-hidden="true">·</span>
                  <span class="hero-spotlight-cat" id="hero-spot-cat">${esc(initialAsset.categoryLabel)}</span>
                </div>
                <div class="hero-spotlight-ctrl-group">
                  <button type="button" class="hero-icon-btn" id="hero-spot-prev" aria-label="Previous featured visual">
                    ${iconSvg("arrowLeft", 14)}
                  </button>
                  <button type="button" class="hero-icon-btn" id="hero-spot-play" aria-pressed="true" aria-label="Pause visual cycle">
                    ${iconSvg("pause", 13)}
                  </button>
                  <button type="button" class="hero-icon-btn" id="hero-spot-next" aria-label="Next featured visual">
                    ${iconSvg("arrowRight", 14)}
                  </button>
                  <button type="button" class="hero-icon-btn" id="hero-spot-inspect" aria-label="Inspect full-screen photograph">
                    ${iconSvg("maximize", 13)}<span>Inspect</span>
                  </button>
                </div>
              </div>

              <div class="hero-spotlight-stage">
                <button type="button" class="hero-spotlight-media-btn" id="hero-spot-stage-btn" aria-label="Enlarge ${esc(initialAsset.title)}">
                  <img class="hero-spotlight-img" id="hero-spot-img" src="${esc(initialAsset.src)}" alt="${esc(initialAsset.alt)}" referrerpolicy="no-referrer" />
                </button>
                <div class="hero-spotlight-scrim">
                  <div class="hero-spotlight-kicker">
                    <span id="hero-spot-loc">${esc(initialAsset.locationOrDomain)}</span>
                    <span>Phnom Penh · ICT</span>
                  </div>
                  <p class="hero-spotlight-title" id="hero-spot-title">${esc(initialAsset.title)}</p>
                  <p class="hero-spotlight-desc" id="hero-spot-desc">${esc(initialAsset.caption)}</p>
                </div>
              </div>

              <div class="hero-spotlight-actions-row">
                <a class="hero-spotlight-session-link" id="hero-spot-session-link" href="#/talks" hidden>
                  ${iconSvg("sparkles", 13)}
                  <span id="hero-spot-session-label">Inspect related session</span>
                  ${iconSvg("arrowUpRight", 13)}
                </a>
                <button type="button" class="hero-spotlight-session-link" id="hero-spot-gallery-jump">
                  ${iconSvg("image", 13)}
                  <span>Browse all ${GALLERY_LIST.length} scenes</span>
                  ${iconSvg("arrowUpRight", 13)}
                </button>
                <span class="t-micro t-subtle">Click frame to enlarge</span>
              </div>

              <div class="hero-spotlight-thumbs" role="tablist" aria-label="Select featured Phnom Penh or AI visual">
                ${GALLERY_LIST.map(
                  (m, idx) => `
                  <button
                    type="button"
                    class="hero-thumb-btn"
                    role="tab"
                    data-hero-thumb="${idx}"
                    aria-selected="${idx === 0 ? "true" : "false"}"
                    aria-label="${esc(m.title)} (${esc(m.categoryLabel)})"
                    title="${esc(m.title)}"
                  >
                    <img src="${esc(m.src)}" alt="" referrerpolicy="no-referrer" />
                    <span class="hero-thumb-tag" aria-hidden="true">${iconSvg(m.category === "urban" ? "globe" : "cpu", 10)}</span>
                  </button>
                `
                ).join("")}
              </div>
            </aside>
          </div>

          <div class="hero-pillar-dock" aria-label="Interactive CIA and AAI Track Explorer">
            <div class="hero-pillar-tabs" role="tablist" aria-label="Explore CIA / AAI research tracks" id="hero-pillar-tabs">
              ${DATA.tracks
                .map((tr, idx) => {
                  const count = sessionsByTrack(tr.id).length;
                  return `
                  <button
                    type="button"
                    class="hero-pillar-btn"
                    role="tab"
                    data-hero-track="${esc(tr.id)}"
                    aria-selected="${idx === 0 ? "true" : "false"}"
                  >
                    <div class="hero-pillar-icon-row">
                      <span class="hero-pillar-icon">${iconSvg(trackIconFor(tr.id), 16)}</span>
                      <span class="hero-pillar-count tnum">${count} sessions</span>
                    </div>
                    <span class="hero-pillar-name">${esc(tr.label)}</span>
                    <span class="hero-pillar-motif">${esc(tr.motif)}</span>
                  </button>
                `;
                })
                .join("")}
            </div>

            <div class="hero-pillar-preview" id="hero-pillar-preview" aria-live="polite">
              <div class="hero-pillar-preview-head">
                <span class="hero-pillar-preview-meta" id="hero-pillar-meta">
                  ${iconSvg("cpu", 14)}
                  <span>Track 01 · Foundation Models</span>
                </span>
                <button type="button" class="btn-secondary btn-sm" id="hero-pillar-schedule-btn">
                  <span>Filter Schedule</span>
                  ${iconSvg("arrowRight", 14)}
                </button>
              </div>
              <p class="hero-pillar-preview-desc" id="hero-pillar-desc">${esc(DATA.tracks[0].desc)}</p>
              <div class="hero-pillar-preview-foot">
                <span class="hero-pillar-session-chip" id="hero-pillar-session">Featured: Reasoning beyond next-token prediction</span>
                <a class="hero-spotlight-session-link" id="hero-pillar-session-link" href="#/talks/s01">
                  <span>Open Talk</span>
                  ${iconSvg("arrowUpRight", 13)}
                </a>
              </div>
            </div>
          </div>

          <figure class="hero-matrix-frame">
            <div class="hero-matrix-bar">
              <div class="t-micro" style="display:inline-flex;align-items:center;gap:8px;">
                ${iconSvg("brain", 14)}
                <span>Interactive Model Field · Move cursor to inspect attention links</span>
              </div>
              <div class="hero-matrix-controls">
                <div class="hero-mode-tabs" role="tablist" aria-label="AI visualization mode" id="hero-mode-tabs">
                  ${c.heroCycle
                    .map(
                      (m, idx) => `
                    <button type="button" class="hero-mode-tab" role="tab" aria-selected="${idx === 0 ? "true" : "false"}" data-mode-idx="${idx}">${esc(m.title)}</button>
                  `
                    )
                    .join("")}
                </div>
                <button type="button" class="hero-motion-btn" id="motion-toggle-hero" aria-pressed="true"></button>
              </div>
            </div>
            <canvas class="hero-canvas" id="hero-canvas" aria-hidden="true"></canvas>
            <figcaption class="hero-matrix-foot t-micro">
              <span id="hero-cycle-caption">${esc(c.heroCycle[0].caption)}</span>
              <span>Human-AI Systems Simulation</span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section class="sec" id="about" data-surface="secondary">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("info", 15)}<span>01 · Overview</span></div>
            <h2 class="t-h2 reveal-text">${esc(c.aboutLead)}</h2>
          </div>
          <div class="about-grid">
            <div class="about-card reveal-block">
              <div class="media-img-wrap ratio-16-9">
                <img class="media-img" src="${esc(MEDIA_ASSETS.spatialInterface.src)}" alt="${esc(MEDIA_ASSETS.spatialInterface.alt)}" loading="lazy" referrerpolicy="no-referrer" />
              </div>
              <div class="about-card-body">
                <div class="about-card-head">${iconSvg("layers", 18)}<span>Research & Practice</span></div>
                <p class="t-body">${esc(c.aboutP1)}</p>
              </div>
            </div>
            <div class="about-card reveal-block">
              <div class="media-img-wrap ratio-16-9">
                <img class="media-img" src="${esc(MEDIA_ASSETS.phnomPenhModernist.src)}" alt="${esc(MEDIA_ASSETS.phnomPenhModernist.alt)}" loading="lazy" referrerpolicy="no-referrer" />
              </div>
              <div class="about-card-body">
                <div class="about-card-head">${iconSvg("users", 18)}<span>Human-Centered Forum</span></div>
                <p class="t-body">${esc(c.aboutP2)}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="sec" id="gallery" data-surface="primary">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("image", 15)}<span>02 · Phnom Penh & Tech</span></div>
            <h2 class="t-h2 reveal-text">Classic urban Phnom Penh alongside modern AI engineering spaces.</h2>
          </div>

          <div class="gallery-toolbar">
            <div class="seg-group" role="group" aria-label="Filter visual gallery" id="gallery-filter-group">
              <button type="button" class="chip-toggle" data-gcat="all" aria-pressed="true">All (${GALLERY_LIST.length})</button>
              <button type="button" class="chip-toggle" data-gcat="urban" aria-pressed="false">Phnom Penh Urban (${GALLERY_LIST.filter(g => g.category === "urban").length})</button>
              <button type="button" class="chip-toggle" data-gcat="tech" aria-pressed="false">AI & Tech (${GALLERY_LIST.filter(g => g.category === "tech").length})</button>
            </div>
            <p class="t-micro t-muted" id="gallery-count" aria-live="polite">Showing ${GALLERY_LIST.length} curated photographs · Click any frame to enlarge</p>
          </div>

          <div class="gallery-bento" id="gallery-bento"></div>
        </div>
      </section>

      <dialog class="lightbox-dialog" id="gallery-lightbox" aria-labelledby="lightbox-title">
        <img class="lightbox-img" id="lightbox-img" src="" alt="" referrerpolicy="no-referrer" />
        <div class="lightbox-body">
          <div style="flex:1;min-width:220px;">
            <p class="t-micro t-accent" id="lightbox-meta"></p>
            <h3 class="t-lead" id="lightbox-title" style="margin-top:4px;"></h3>
            <p class="t-body" id="lightbox-desc" style="margin-top:8px;"></p>
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
            <a class="btn-secondary btn-sm" id="lightbox-session-link" href="#/talks" hidden>
              <span>Inspect Session</span>
              ${iconSvg("arrowUpRight", 14)}
            </a>
            <button type="button" class="btn-primary btn-sm" id="lightbox-close-btn">
              <span class="btn-inner">${iconSvg("close", 14)}<span>Close</span></span>
            </button>
          </div>
        </div>
      </dialog>

      <section class="sec" id="numbers" data-surface="navy-deep">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("clock", 15)}<span>03 · Conference Scope</span></div>
            <h2 class="t-h2 reveal-text" style="color:#F1F5FB;">Three focused days across models, workflows, and alignment.</h2>
          </div>
          <div class="stats-items" id="stats-items"></div>
          <p class="visually-hidden">${DATA.days.length} days, ${DATA.meta.rooms} halls, ${DATA.tracks.length} tracks, ${DATA.speakers.length} speakers, ${DATA.sessions.length} sessions</p>
          <div class="countdown-block">
            <p class="t-micro" style="color:#FF7840;">Doors open in Phnom Penh</p>
            <div id="countdown-wrap"></div>
            <p class="visually-hidden" id="countdown-sr" aria-live="off"></p>
          </div>
        </div>
      </section>

      <section class="sec" id="tracks" data-surface="navy-deep">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("network", 15)}<span>04 · Four Tracks</span></div>
            <h2 class="t-h2 reveal-text" style="color:#F1F5FB;">${esc(c.tracksLead)}</h2>
          </div>
          <div class="tracks-grid" id="tracks-grid"></div>
        </div>
      </section>

      <section class="sec" id="days" data-surface="secondary">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("calendar", 15)}<span>05 · Three-Day Programme</span></div>
            <h2 class="t-h2 reveal-text">${esc(c.daysLead)}</h2>
          </div>
          <div class="days-cols" id="days-cols"></div>
        </div>
      </section>

      <section class="sec" id="speakers-preview" data-surface="primary">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("users", 15)}<span>06 · Speakers</span></div>
            <h2 class="t-h2 reveal-text">${esc(c.speakersLead)}</h2>
          </div>
          <div class="speakers-preview-grid" id="speakers-preview-grid"></div>
          <div class="speakers-footer-link">
            <a class="btn-secondary" href="#/speakers">
              <span>All speakers and their talks</span>
              ${iconSvg("arrowRight", 16)}
            </a>
          </div>
        </div>
      </section>

      <section class="sec" id="collab-showcase" data-surface="secondary">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("workflow", 15)}<span>07 · Collaborative Intelligence Architecture</span></div>
            <h2 class="t-h2 reveal-text">Inside the CIA / AAI Co-Adaptation Loop.</h2>
          </div>
          <figure>
            <div class="collab-showcase-grid" id="collab-showcase-grid"></div>
            <figcaption class="showcase-caption t-micro">Explore each stage of shared human-AI decision making or inspect model inference topologies. Related talk: <a class="u-anim t-accent" href="#/talks/s13">s13 — Mixed-initiative interfaces that earn trust</a>, Friday 10.00.</figcaption>
          </figure>
        </div>
      </section>

      <section class="sec" id="passes" data-surface="primary">
        <div class="container">
          <div class="sec-head">
            <div class="sec-kicker">${iconSvg("ticket", 15)}<span>08 · Passes & Capacity</span></div>
            <h2 class="t-h2 reveal-text">${totalSold} of ${DATA.meta.capacity} passes allocated.</h2>
          </div>
          <div id="home-capacity-wrap"></div>
          <p class="visually-hidden">${totalSold} of ${DATA.meta.capacity} passes allocated. ${totalLeft} available.</p>
          <div class="passes-cta-row">
            <a class="btn-primary" href="#/tickets">
              <span class="btn-inner">${iconSvg("ticket", 16)}<span>Select Passes</span></span>
            </a>
            <button type="button" class="btn-secondary" id="home-read-faq">
              ${iconSvg("info", 16)}<span>Read FAQ</span>
            </button>
          </div>
        </div>
      </section>
    `;

    const heroMotionBtn = document.getElementById("motion-toggle-hero");
    if (heroMotionBtn) {
      heroMotionBtn.addEventListener("click", () => setMotionState(!state.motionOn));
    }
    setMotionState(state.motionOn);

    document.getElementById("home-read-faq")?.addEventListener("click", () => {
      state.scrollAfterRoute = "faq";
      window.location.hash = "#/tickets";
    });

    const heroAboutBtn = document.getElementById("hero-about-doc-btn");
    heroAboutBtn?.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("cia:openabout", { detail: { trigger: heroAboutBtn } }));
    });

    initHomeGallery();
    initHeroSpotlight();
    initHeroDynamicFeatures();
    initHeroCanvas();
    initStatsAndCountdown();
    initTrackPanels();
    initDaysSection();
    initSpeakersPreview();
    initCollabShowcase();
    buildCapacityGrid(document.getElementById("home-capacity-wrap") as HTMLElement, {});
  }

  // Interactive Hero Visual Spotlight Carousel (Phnom Penh + AI Research)
  function initHeroSpotlight(): void {
    const imgEl = document.getElementById("hero-spot-img") as HTMLImageElement | null;
    const catIconEl = document.getElementById("hero-spot-cat-icon");
    const counterEl = document.getElementById("hero-spot-counter");
    const catEl = document.getElementById("hero-spot-cat");
    const locEl = document.getElementById("hero-spot-loc");
    const titleEl = document.getElementById("hero-spot-title");
    const descEl = document.getElementById("hero-spot-desc");
    const stageBtn = document.getElementById("hero-spot-stage-btn") as HTMLButtonElement | null;
    const inspectBtn = document.getElementById("hero-spot-inspect") as HTMLButtonElement | null;
    const prevBtn = document.getElementById("hero-spot-prev") as HTMLButtonElement | null;
    const nextBtn = document.getElementById("hero-spot-next") as HTMLButtonElement | null;
    const playBtn = document.getElementById("hero-spot-play") as HTMLButtonElement | null;
    const sessionLink = document.getElementById("hero-spot-session-link") as HTMLAnchorElement | null;
    const sessionLabel = document.getElementById("hero-spot-session-label");
    const galleryJumpBtn = document.getElementById("hero-spot-gallery-jump") as HTMLButtonElement | null;
    const thumbBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-hero-thumb]"));

    if (!imgEl || !titleEl || !descEl || !stageBtn) return;

    let activeIdx = 0;
    let autoPlay = state.motionOn;
    let cycleTimer = 0;

    function syncPlayBtn(): void {
      if (!playBtn) return;
      const isActive = autoPlay && state.motionOn;
      playBtn.setAttribute("aria-pressed", isActive ? "true" : "false");
      playBtn.setAttribute("aria-label", isActive ? "Pause visual cycle" : "Resume visual cycle");
      playBtn.innerHTML = iconSvg(isActive ? "pause" : "play", 13);
    }

    function renderFrame(idx: number): void {
      activeIdx = (idx + GALLERY_LIST.length) % GALLERY_LIST.length;
      const asset = GALLERY_LIST[activeIdx];

      imgEl!.src = asset.src;
      imgEl!.alt = asset.alt;
      stageBtn!.setAttribute("aria-label", `Enlarge ${asset.title}`);

      if (counterEl) {
        counterEl.textContent = `${String(activeIdx + 1).padStart(2, "0")} / ${String(GALLERY_LIST.length).padStart(2, "0")}`;
      }
      if (catEl) catEl.textContent = asset.categoryLabel;
      if (catIconEl) catIconEl.innerHTML = iconSvg(asset.category === "urban" ? "globe" : "cpu", 14);
      if (locEl) locEl.textContent = asset.locationOrDomain;
      if (titleEl) titleEl.textContent = asset.title;
      if (descEl) descEl.textContent = asset.caption;

      if (sessionLink && sessionLabel) {
        if (asset.linkedSessionId) {
          const linked = sessionById(asset.linkedSessionId);
          sessionLink.hidden = false;
          sessionLink.href = `#/talks/${asset.linkedSessionId}`;
          sessionLabel.textContent = linked ? `${linked.id.toUpperCase()} · ${linked.title}` : "Inspect related session";
        } else {
          sessionLink.hidden = true;
        }
      }

      thumbBtns.forEach((btn, tIdx) => {
        btn.setAttribute("aria-selected", tIdx === activeIdx ? "true" : "false");
      });
    }

    function stopAuto(): void {
      if (cycleTimer) {
        window.clearInterval(cycleTimer);
        cycleTimer = 0;
      }
    }

    function startAuto(): void {
      stopAuto();
      if (autoPlay && state.motionOn) {
        cycleTimer = window.setInterval(() => {
          renderFrame(activeIdx + 1);
        }, 5200);
      }
      syncPlayBtn();
    }

    prevBtn?.addEventListener("click", () => {
      renderFrame(activeIdx - 1);
      startAuto();
    });

    nextBtn?.addEventListener("click", () => {
      renderFrame(activeIdx + 1);
      startAuto();
    });

    playBtn?.addEventListener("click", () => {
      if (!state.motionOn) {
        autoPlay = true;
        setMotionState(true);
      } else {
        autoPlay = !autoPlay;
      }
      startAuto();
    });

    thumbBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.heroThumb || 0);
        renderFrame(idx);
        startAuto();
      });
    });

    const openCurrentLightbox = (trigger: HTMLElement) => {
      const asset = GALLERY_LIST[activeIdx];
      if (!asset) return;
      window.dispatchEvent(new CustomEvent("cia:openlightbox", { detail: { id: asset.id, trigger } }));
    };

    stageBtn.addEventListener("click", () => openCurrentLightbox(stageBtn));
    inspectBtn?.addEventListener("click", () => openCurrentLightbox(inspectBtn));

    galleryJumpBtn?.addEventListener("click", () => {
      document.getElementById("gallery")?.scrollIntoView({ behavior: state.motionOn ? "smooth" : "auto" });
    });

    const onMotionChange = () => {
      if (!state.motionOn) stopAuto();
      else if (autoPlay) startAuto();
      syncPlayBtn();
    };
    window.addEventListener("cia:motionchange", onMotionChange);

    renderFrame(0);
    startAuto();

    state.routeCleanup.push(() => {
      stopAuto();
      window.removeEventListener("cia:motionchange", onMotionChange);
    });
  }

  // Hero Live ICT Countdown Telemetry + Interactive CIA / AAI Track Explorer
  function initHeroDynamicFeatures(): void {
    const cdTextEl = document.getElementById("hero-live-cd-text");
    const targetMs = Date.parse(DATA.meta.firstTalkUTC);
    let cdTimer = 0;

    function updateMiniCountdown(): void {
      if (!cdTextEl) return;
      const diff = Math.max(0, targetMs - Date.now());
      if (diff === 0) {
        cdTextEl.textContent = "Live in Phnom Penh · ICT";
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const d = Math.floor(totalSec / 86400);
      const h = Math.floor((totalSec % 86400) / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      cdTextEl.textContent = `${String(d).padStart(3, "0")}d · ${String(h).padStart(2, "0")}h · ${String(m).padStart(2, "0")}m · ${String(s).padStart(2, "0")}s ICT`;
      const msToNext = 1000 - (Date.now() % 1000) + 15;
      cdTimer = window.setTimeout(updateMiniCountdown, msToNext);
    }

    if (cdTextEl) {
      updateMiniCountdown();
      state.routeCleanup.push(() => window.clearTimeout(cdTimer));
    }

    const pillarBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("#hero-pillar-tabs [data-hero-track]"));
    const metaEl = document.getElementById("hero-pillar-meta");
    const descEl = document.getElementById("hero-pillar-desc");
    const sessionEl = document.getElementById("hero-pillar-session");
    const sessionLinkEl = document.getElementById("hero-pillar-session-link") as HTMLAnchorElement | null;
    const scheduleBtn = document.getElementById("hero-pillar-schedule-btn") as HTMLButtonElement | null;

    let selectedTrackId: Track["id"] = "models";

    const trackIconMap: Record<Track["id"], IconName> = {
      models: "cpu",
      collab: "orbit",
      agents: "workflow",
      safety: "shield"
    };

    const trackToCanvasMode: Record<Track["id"], number> = {
      models: 0,
      collab: 2,
      agents: 1,
      safety: 0
    };

    function selectTrack(trackId: Track["id"], syncCanvas: boolean): void {
      selectedTrackId = trackId;
      const trackIdx = Math.max(0, DATA.tracks.findIndex(t => t.id === trackId));
      const tr = DATA.tracks[trackIdx];
      const trSessions = sessionsByTrack(tr.id);
      const featured = trSessions.find(s => s.type === "Keynote") || trSessions[0];

      pillarBtns.forEach(btn => {
        btn.setAttribute("aria-selected", btn.dataset.heroTrack === tr.id ? "true" : "false");
      });

      if (metaEl) {
        metaEl.innerHTML = `${iconSvg(trackIconMap[tr.id], 14)}<span>Track ${String(trackIdx + 1).padStart(2, "0")} · ${esc(tr.label)}</span>`;
      }
      if (descEl) descEl.textContent = tr.desc;

      if (featured && sessionEl && sessionLinkEl) {
        const day = dayById(featured.day);
        sessionEl.textContent = `Featured (${day.shortLabel}, ${fmtTime(featured.start)}): ${featured.title}`;
        sessionLinkEl.href = `#/talks/${featured.id}`;
      }

      if (syncCanvas) {
        window.dispatchEvent(new CustomEvent("cia:heromode", { detail: { modeIdx: trackToCanvasMode[tr.id] } }));
      }
    }

    pillarBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const tid = (btn.dataset.heroTrack as Track["id"]) || "models";
        selectTrack(tid, true);
      });
    });

    scheduleBtn?.addEventListener("click", () => {
      state.filters.tracks = [selectedTrackId];
      state.filters.agendaOnly = false;
      storageSet("cia_aai.filters", state.filters);
      window.location.hash = "#/schedule";
    });

    selectTrack("models", false);
  }

  // Interactive Urban Phnom Penh & Tech Gallery + Lightbox
  function initHomeGallery(): void {
    const grid = document.getElementById("gallery-bento");
    const countEl = document.getElementById("gallery-count");
    const filterBtns = Array.from(document.querySelectorAll<HTMLElement>("#gallery-filter-group [data-gcat]"));
    const lightbox = document.getElementById("gallery-lightbox") as HTMLDialogElement | null;
    const lbImg = document.getElementById("lightbox-img") as HTMLImageElement | null;
    const lbMeta = document.getElementById("lightbox-meta");
    const lbTitle = document.getElementById("lightbox-title");
    const lbDesc = document.getElementById("lightbox-desc");
    const lbSessionLink = document.getElementById("lightbox-session-link") as HTMLAnchorElement | null;
    const lbCloseBtn = document.getElementById("lightbox-close-btn") as HTMLButtonElement | null;

    let activeCat: "all" | MediaCategory = "all";
    let lastTrigger: HTMLElement | null = null;

    function openLightbox(assetId: string, triggerEl?: HTMLElement): void {
      const asset: MediaAsset | undefined = GALLERY_LIST.find(item => item.id === assetId);
      if (!asset || !lightbox || !lbImg || !lbMeta || !lbTitle || !lbDesc) return;
      lastTrigger = triggerEl || null;
      lbImg.src = asset.src;
      lbImg.alt = asset.alt;
      lbMeta.textContent = `${asset.categoryLabel} · ${asset.locationOrDomain}`;
      lbTitle.textContent = asset.title;
      lbDesc.textContent = asset.caption;

      if (lbSessionLink) {
        if (asset.linkedSessionId) {
          lbSessionLink.hidden = false;
          lbSessionLink.href = `#/talks/${asset.linkedSessionId}`;
        } else {
          lbSessionLink.hidden = true;
        }
      }

      if (typeof lightbox.showModal === "function") lightbox.showModal();
      else lightbox.setAttribute("open", "");
      lbCloseBtn?.focus();
    }

    function closeLightbox(): void {
      if (!lightbox) return;
      if (typeof lightbox.close === "function") lightbox.close();
      else lightbox.removeAttribute("open");
      lastTrigger?.focus();
    }

    function renderGrid(): void {
      if (!grid) return;
      const items = activeCat === "all" ? GALLERY_LIST : GALLERY_LIST.filter(m => m.category === activeCat);
      if (countEl) {
        countEl.textContent = `Showing ${items.length} curated photographs · Click any frame to enlarge`;
      }

      grid.innerHTML = items
        .map(
          m => `
        <figure class="media-frame-card">
          <button type="button" class="gallery-trigger" data-lightbox-id="${esc(m.id)}" aria-label="Enlarge ${esc(m.title)}">
            <div class="media-img-wrap ratio-4-3">
              <img class="media-img" src="${esc(m.src)}" alt="${esc(m.alt)}" loading="lazy" referrerpolicy="no-referrer" />
              <span class="gallery-zoom-badge">${iconSvg("image", 12)}<span>${esc(m.categoryLabel)}</span></span>
            </div>
            <figcaption class="media-card-cap">
              <div class="media-card-meta">
                <span>${esc(m.locationOrDomain)}</span>
                ${iconSvg("arrowUpRight", 13)}
              </div>
              <p class="media-card-title">${esc(m.title)}</p>
              <p class="media-card-desc">${esc(m.caption)}</p>
            </figcaption>
          </button>
        </figure>
      `
        )
        .join("");

      grid.querySelectorAll<HTMLElement>("[data-lightbox-id]").forEach(btn => {
        btn.addEventListener("click", () => openLightbox(btn.dataset.lightboxId || "", btn));
      });
    }

    filterBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const nextCat = (btn.dataset.gcat as "all" | MediaCategory) || "all";
        activeCat = nextCat;
        filterBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.gcat === activeCat ? "true" : "false"));
        renderGrid();
      });
    });

    const onOpenLightboxEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id?: string; trigger?: HTMLElement }>).detail;
      if (detail?.id) openLightbox(detail.id, detail.trigger);
    };
    window.addEventListener("cia:openlightbox", onOpenLightboxEvent);

    lbCloseBtn?.addEventListener("click", closeLightbox);
    lbSessionLink?.addEventListener("click", () => {
      if (lightbox && typeof lightbox.close === "function" && lightbox.open) lightbox.close();
    });
    lightbox?.addEventListener("click", e => {
      if (e.target === lightbox) closeLightbox();
    });

    state.routeCleanup.push(() => {
      window.removeEventListener("cia:openlightbox", onOpenLightboxEvent);
    });

    renderGrid();
  }

  // Hero Interactive Neural Attention & Collaboration Canvas
  function initHeroCanvas(): void {
    const canvas = document.getElementById("hero-canvas") as HTMLCanvasElement | null;
    const captionEl = document.getElementById("hero-cycle-caption");
    const modeTabs = Array.from(document.querySelectorAll<HTMLElement>("#hero-mode-tabs .hero-mode-tab"));
    if (!canvas || !captionEl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    let modeIdx = 0;
    let inView = true;
    let running = false;
    let pointerX = -9999;
    let pointerY = -9999;
    let morphProgress = 1;
    let morphStart = 0;

    interface HeroNode {
      x: number;
      y: number;
      sx: number;
      sy: number;
      tx: number;
      ty: number;
      r: number;
      color: string;
      phase: number;
      group: number;
    }

    const NODE_COUNT = 34;
    const rng = makeRng(20270915);
    const nodes: HeroNode[] = [];

    function computeTargets(mode: number): Array<{ tx: number; ty: number; color: string; r: number; group: number }> {
      const out: Array<{ tx: number; ty: number; color: string; r: number; group: number }> = [];
      const colors = [DATA.tokens.neonOrange, DATA.tokens.cobalt, DATA.tokens.cyan, DATA.tokens.amber];

      for (let i = 0; i < NODE_COUNT; i++) {
        let tx = 0.5;
        let ty = 0.5;
        let group = i % 4;
        let r = 4.5;
        let color = colors[group];

        if (mode === 0) {
          // Multi-Head Attention Graph: 4 structured Transformer columns
          const col = i < 9 ? 0 : i < 18 ? 1 : i < 26 ? 2 : 3;
          const colCount = col === 0 ? 9 : col === 1 ? 9 : col === 2 ? 8 : 8;
          const idxInCol = col === 0 ? i : col === 1 ? i - 9 : col === 2 ? i - 18 : i - 26;
          tx = 0.12 + col * 0.255;
          ty = 0.14 + ((idxInCol + 0.5) / colCount) * 0.72;
          group = col;
          color = col === 1 || col === 2 ? (i % 3 === 0 ? DATA.tokens.neonOrange : DATA.tokens.cobalt) : col === 3 ? DATA.tokens.cyan : "#F1F5FB";
          r = col === 1 || col === 2 ? 5.2 : 4.2;
        } else if (mode === 1) {
          // Latent Manifold: 3 semantic clusters
          const cluster = i % 3;
          const cx = cluster === 0 ? 0.24 : cluster === 1 ? 0.52 : 0.78;
          const cy = cluster === 0 ? 0.42 : cluster === 1 ? 0.58 : 0.40;
          const localRng = makeRng(900 + i * 37);
          const ang = (i / 11) * Math.PI * 2 + localRng() * 0.7;
          const dist = 0.06 + localRng() * 0.14;
          tx = Math.min(0.92, Math.max(0.08, cx + Math.cos(ang) * dist));
          ty = Math.min(0.86, Math.max(0.14, cy + Math.sin(ang) * dist * 1.45));
          group = cluster;
          color = cluster === 0 ? DATA.tokens.cobalt : cluster === 1 ? DATA.tokens.neonOrange : DATA.tokens.cyan;
          r = i % 5 === 0 ? 6 : 4.3;
        } else {
          // Human-AI Co-Adaptive Loop: dual interlocking rings
          const isHuman = i < NODE_COUNT / 2;
          const localIdx = isHuman ? i : i - NODE_COUNT / 2;
          const half = NODE_COUNT / 2;
          const ang = (localIdx / half) * Math.PI * 2;
          const cx = isHuman ? 0.36 : 0.64;
          const cy = 0.5;
          const rx = 0.19;
          const ry = 0.32;
          tx = cx + Math.cos(ang) * rx;
          ty = cy + Math.sin(ang) * ry;
          group = isHuman ? 0 : 1;
          color = isHuman ? DATA.tokens.cobalt : DATA.tokens.neonOrange;
          r = localIdx % 4 === 0 ? 5.8 : 4.2;
        }
        out.push({ tx, ty, color, r, group });
      }
      return out;
    }

    const initialTargets = computeTargets(0);
    for (let i = 0; i < NODE_COUNT; i++) {
      const t = initialTargets[i];
      nodes.push({
        x: t.tx,
        y: t.ty,
        sx: t.tx,
        sy: t.ty,
        tx: t.tx,
        ty: t.ty,
        r: t.r,
        color: t.color,
        phase: rng() * Math.PI * 2,
        group: t.group
      });
    }

    function setMode(idx: number): void {
      modeIdx = idx % DATA.copy.heroCycle.length;
      const targets = computeTargets(modeIdx);
      for (let i = 0; i < NODE_COUNT; i++) {
        nodes[i].sx = nodes[i].x;
        nodes[i].sy = nodes[i].y;
        nodes[i].tx = targets[i].tx;
        nodes[i].ty = targets[i].ty;
        nodes[i].color = targets[i].color;
        nodes[i].r = targets[i].r;
        nodes[i].group = targets[i].group;
      }
      morphProgress = state.motionOn ? 0 : 1;
      morphStart = performance.now();
      captionEl!.textContent = DATA.copy.heroCycle[modeIdx].caption;
      modeTabs.forEach((tab, tIdx) => {
        tab.setAttribute("aria-selected", tIdx === modeIdx ? "true" : "false");
      });
      if (!state.motionOn) {
        for (let i = 0; i < NODE_COUNT; i++) {
          nodes[i].x = nodes[i].tx;
          nodes[i].y = nodes[i].ty;
        }
        drawFrame(performance.now());
      }
    }

    function sizeCanvas(): void {
      const rect = canvas!.getBoundingClientRect();
      cssW = rect.width;
      cssH = rect.height;
      if (cssW <= 0 || cssH <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(cssW * dpr);
      canvas!.height = Math.round(cssH * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawFrame(now: number): void {
      if (cssW <= 0 || cssH <= 0) return;
      const tSec = state.motionOn ? now * 0.001 : 0;

      if (morphProgress < 1 && state.motionOn) {
        const raw = Math.min(1, (now - morphStart) / 520);
        morphProgress = 1 - Math.pow(1 - raw, 3);
      } else {
        morphProgress = 1;
      }

      // Deep navy canvas background
      ctx!.fillStyle = "#050A14";
      ctx!.fillRect(0, 0, cssW, cssH);

      // Subtle architectural coordinate grid
      ctx!.strokeStyle = "rgba(148, 179, 224, 0.06)";
      ctx!.lineWidth = 1;
      const gridStep = cssW >= 768 ? 48 : 36;
      ctx!.beginPath();
      for (let gx = gridStep; gx < cssW; gx += gridStep) {
        ctx!.moveTo(gx, 0);
        ctx!.lineTo(gx, cssH);
      }
      for (let gy = gridStep; gy < cssH; gy += gridStep) {
        ctx!.moveTo(0, gy);
        ctx!.lineTo(cssW, gy);
      }
      ctx!.stroke();

      // Update node coordinates
      const pxCoords: Array<{ x: number; y: number; distCursor: number }> = [];
      for (let i = 0; i < NODE_COUNT; i++) {
        const n = nodes[i];
        n.x = n.sx + (n.tx - n.sx) * morphProgress;
        n.y = n.sy + (n.ty - n.sy) * morphProgress;
        const driftX = state.motionOn ? Math.sin(tSec * 0.9 + n.phase) * 0.006 : 0;
        const driftY = state.motionOn ? Math.cos(tSec * 0.8 + n.phase) * 0.012 : 0;
        const nx = (n.x + driftX) * cssW;
        const ny = (n.y + driftY) * cssH;
        const dc = pointerX > -5000 ? Math.hypot(nx - pointerX, ny - pointerY) : 9999;
        pxCoords.push({ x: nx, y: ny, distCursor: dc });
      }

      // Draw weighted edges
      for (let i = 0; i < NODE_COUNT; i++) {
        const a = pxCoords[i];
        const na = nodes[i];
        for (let j = i + 1; j < NODE_COUNT; j++) {
          const b = pxCoords[j];
          const nb = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          const maxEdge = modeIdx === 0 ? cssW * 0.34 : cssW * 0.23;
          const validPair =
            modeIdx === 0 ? Math.abs(na.group - nb.group) === 1 && dist < maxEdge : dist < maxEdge;
          if (!validPair) continue;

          const nearPointer = a.distCursor < 130 || b.distCursor < 130;
          const weight = Math.max(0.08, 1 - dist / maxEdge);
          ctx!.beginPath();
          ctx!.moveTo(a.x, a.y);
          ctx!.lineTo(b.x, b.y);
          if (nearPointer) {
            ctx!.strokeStyle = "rgba(255, 92, 26, 0.72)";
            ctx!.lineWidth = 1.6;
          } else {
            ctx!.strokeStyle = na.group === nb.group ? "rgba(59, 130, 246, 0.24)" : "rgba(148, 179, 224, 0.16)";
            ctx!.lineWidth = 0.8 + weight * 0.8;
          }
          ctx!.stroke();

          // Signal packet pulse when motion is on
          if (state.motionOn && (i + j) % 7 === 0) {
            const pulseT = (tSec * 0.55 + (i * 0.17 + j * 0.09)) % 1;
            const px = a.x + (b.x - a.x) * pulseT;
            const py = a.y + (b.y - a.y) * pulseT;
            ctx!.beginPath();
            ctx!.arc(px, py, nearPointer ? 2.4 : 1.7, 0, Math.PI * 2);
            ctx!.fillStyle = nearPointer ? "#FF7840" : "#22D3EE";
            ctx!.fill();
          }
        }
      }

      // Cursor attention halo
      if (pointerX > -5000) {
        const halo = ctx!.createRadialGradient(pointerX, pointerY, 4, pointerX, pointerY, 120);
        halo.addColorStop(0, "rgba(255, 92, 26, 0.16)");
        halo.addColorStop(1, "rgba(255, 92, 26, 0)");
        ctx!.fillStyle = halo;
        ctx!.beginPath();
        ctx!.arc(pointerX, pointerY, 120, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Draw nodes
      for (let i = 0; i < NODE_COUNT; i++) {
        const p = pxCoords[i];
        const n = nodes[i];
        const active = p.distCursor < 110;
        const rad = active ? n.r * 1.45 : n.r;

        if (active || n.color === DATA.tokens.neonOrange) {
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, rad + 4, 0, Math.PI * 2);
          ctx!.fillStyle = active ? "rgba(255, 92, 26, 0.25)" : "rgba(255, 92, 26, 0.12)";
          ctx!.fill();
        }

        ctx!.beginPath();
        ctx!.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx!.fillStyle = active ? "#FF7840" : n.color;
        ctx!.fill();
      }

      // Subtle architectural labels inside canvas corners
      ctx!.fillStyle = "rgba(158, 178, 208, 0.72)";
      ctx!.font = '500 11px "JetBrains Mono", monospace';
      ctx!.textAlign = "left";
      ctx!.fillText(
        modeIdx === 0 ? "QUERY · KEY · VALUE · OUTPUT" : modeIdx === 1 ? "EMBEDDING CLUSTERS · COSINE SIMILARITY" : "HUMAN INTENT ↔ MODEL INFERENCE",
        16,
        cssH - 14
      );
    }

    function step(now: number): void {
      if (!state.motionOn) {
        running = false;
        motion.remove(step);
        drawFrame(now);
        return;
      }
      if (cssW <= 0) sizeCanvas();
      drawFrame(now);
    }

    function startLoop(): void {
      if (!state.motionOn) {
        drawFrame(performance.now());
        return;
      }
      if (!running) {
        running = true;
        motion.add(step);
      }
    }

    function stopLoop(): void {
      if (running) {
        running = false;
        motion.remove(step);
      }
    }

    sizeCanvas();
    if (state.motionOn) startLoop();
    else drawFrame(performance.now());

    modeTabs.forEach(tab => {
      tab.addEventListener("click", () => {
        const idx = Number(tab.dataset.modeIdx || 0);
        setMode(idx);
      });
    });

    canvas.addEventListener("click", () => {
      setMode((modeIdx + 1) % DATA.copy.heroCycle.length);
    });

    if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
      canvas.addEventListener(
        "pointermove",
        e => {
          const r = canvas.getBoundingClientRect();
          pointerX = e.clientX - r.left;
          pointerY = e.clientY - r.top;
          if (!state.motionOn) drawFrame(performance.now());
        },
        { passive: true }
      );
      canvas.addEventListener("pointerleave", () => {
        pointerX = -9999;
        pointerY = -9999;
        if (!state.motionOn) drawFrame(performance.now());
      });
    }

    const io = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          inView = entry.intersectionRatio >= 0.1;
          if (inView && state.motionOn) startLoop();
          else stopLoop();
        }
      },
      { threshold: [0, 0.1] }
    );
    io.observe(canvas);

    let rTimer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(rTimer);
      rTimer = window.setTimeout(() => {
        sizeCanvas();
        drawFrame(performance.now());
      }, 120);
    });
    ro.observe(canvas);

    const onMotionChange = () => {
      if (state.motionOn) startLoop();
      else {
        stopLoop();
        drawFrame(performance.now());
      }
    };
    window.addEventListener("cia:motionchange", onMotionChange);

    const onHeroModeEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ modeIdx?: number }>).detail;
      if (typeof detail?.modeIdx === "number") setMode(detail.modeIdx);
    };
    window.addEventListener("cia:heromode", onHeroModeEvent);

    state.routeCleanup.push(() => {
      stopLoop();
      io.disconnect();
      ro.disconnect();
      window.clearTimeout(rTimer);
      window.removeEventListener("cia:motionchange", onMotionChange);
      window.removeEventListener("cia:heromode", onHeroModeEvent);
    });
  }

  // Stats & Countdown (Modern Tabular Typography)
  function initStatsAndCountdown(): void {
    const statsWrap = document.getElementById("stats-items");
    const cdWrap = document.getElementById("countdown-wrap");
    const srEl = document.getElementById("countdown-sr");
    if (!statsWrap || !cdWrap || !srEl) return;

    const statsData = [
      { val: DATA.days.length, label: "Days" },
      { val: DATA.meta.rooms, label: "Halls" },
      { val: DATA.tracks.length, label: "Tracks" },
      { val: DATA.speakers.length, label: "Speakers" },
      { val: DATA.sessions.length, label: "Sessions" }
    ];

    statsWrap.innerHTML = statsData
      .map(
        (s, idx) => `
      <div class="stat-item" data-sidx="${idx}">
        <div class="stat-val" data-stat-num>${String(s.val).padStart(2, "0")}</div>
        <p class="stat-label">${esc(s.label)}</p>
      </div>
    `
      )
      .join("");

    if (state.motionOn) {
      const io = new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              io.disconnect();
              statsData.forEach((s, idx) => {
                const box = statsWrap.querySelector(`[data-sidx="${idx}"] [data-stat-num]`);
                if (!box) return;
                window.setTimeout(() => {
                  let step = 0;
                  const timer = window.setInterval(() => {
                    step++;
                    const cur = step >= 8 ? s.val : Math.max(1, Math.round((s.val * step) / 8));
                    box.textContent = String(cur).padStart(2, "0");
                    if (step >= 8) window.clearInterval(timer);
                  }, 55);
                }, idx * 55);
              });
            }
          }
        },
        { threshold: 0.35 }
      );
      io.observe(statsWrap);
      state.routeCleanup.push(() => io.disconnect());
    }

    const targetMs = Date.parse(DATA.meta.firstTalkUTC);
    let cdTimer = 0;
    let lastMinuteText = "";

    function renderCountdown(): void {
      const diff = Math.max(0, targetMs - Date.now());
      const totalSec = Math.floor(diff / 1000);
      const d = Math.floor(totalSec / 86400);
      const h = Math.floor((totalSec % 86400) / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;

      const parts = [
        { val: String(d).padStart(3, "0"), label: "Days", live: false },
        { val: String(h).padStart(2, "0"), label: "Hours", live: false },
        { val: String(m).padStart(2, "0"), label: "Minutes", live: false },
        { val: String(s).padStart(2, "0"), label: "Seconds", live: true }
      ];

      cdWrap!.innerHTML = `
        <div class="countdown-row">
          ${parts
            .map(
              pt => `
            <div class="cd-card${pt.live ? " is-live" : ""}">
              <span class="cd-digits">${pt.val}</span>
              <span class="t-micro cd-group-label">${pt.label}</span>
            </div>
          `
            )
            .join("")}
        </div>
        ${diff === 0 ? `<p class="t-small t-accent" style="margin-top:16px;">${esc(DATA.copy.countdownOver)}</p>` : ""}
      `;

      const minText = `${d} days, ${h} hours, ${m} minutes until doors open`;
      if (minText !== lastMinuteText) {
        lastMinuteText = minText;
        srEl!.textContent = minText;
      }

      const msToNext = 1000 - (Date.now() % 1000) + 10;
      cdTimer = window.setTimeout(renderCountdown, msToNext);
    }

    renderCountdown();
    state.routeCleanup.push(() => window.clearTimeout(cdTimer));
  }

  // Four AI/ML Track Panels with Vector Neural & System SVGs
  function trackGraphicSvg(trackId: Track["id"], accent: string): string {
    if (trackId === "models") {
      return `<svg class="track-panel-svg" viewBox="0 0 240 120" aria-hidden="true">
        <rect width="240" height="120" fill="#070D19"/>
        <g stroke="#3B82F6" stroke-opacity="0.32" stroke-width="1.2">
          <line x1="48" y1="30" x2="120" y2="26"/><line x1="48" y1="30" x2="120" y2="60"/><line x1="48" y1="30" x2="120" y2="94"/>
          <line x1="48" y1="60" x2="120" y2="26"/><line x1="48" y1="60" x2="120" y2="60"/><line x1="48" y1="60" x2="120" y2="94"/>
          <line x1="48" y1="90" x2="120" y2="26"/><line x1="48" y1="90" x2="120" y2="60"/><line x1="48" y1="90" x2="120" y2="94"/>
          <line x1="120" y1="26" x2="192" y2="42"/><line x1="120" y1="60" x2="192" y2="42"/><line x1="120" y1="60" x2="192" y2="78"/>
          <line x1="120" y1="94" x2="192" y2="78"/>
        </g>
        <path d="M48 60 Q120 12 192 42" fill="none" stroke="${accent}" stroke-width="2"/>
        <circle cx="48" cy="30" r="5" fill="#F1F5FB"/><circle cx="48" cy="60" r="5.5" fill="${accent}"/><circle cx="48" cy="90" r="5" fill="#F1F5FB"/>
        <circle cx="120" cy="26" r="5.5" fill="#3B82F6"/><circle cx="120" cy="60" r="6.5" fill="${accent}"/><circle cx="120" cy="94" r="5.5" fill="#3B82F6"/>
        <circle cx="192" cy="42" r="6" fill="${accent}"/><circle cx="192" cy="78" r="5.5" fill="#22D3EE"/>
      </svg>`;
    }
    if (trackId === "collab") {
      return `<svg class="track-panel-svg" viewBox="0 0 240 120" aria-hidden="true">
        <rect width="240" height="120" fill="#070D19"/>
        <circle cx="94" cy="60" r="34" fill="none" stroke="#3B82F6" stroke-width="2"/>
        <circle cx="146" cy="60" r="34" fill="none" stroke="#FF5C1A" stroke-width="2"/>
        <circle cx="120" cy="60" r="10" fill="${accent}"/>
        <circle cx="60" cy="60" r="5" fill="#F1F5FB"/>
        <circle cx="180" cy="60" r="5" fill="#FF7840"/>
        <path d="M94 26 A34 34 0 0 1 120 38" fill="none" stroke="#22D3EE" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M146 94 A34 34 0 0 1 120 82" fill="none" stroke="#F1F5FB" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
    }
    if (trackId === "agents") {
      return `<svg class="track-panel-svg" viewBox="0 0 240 120" aria-hidden="true">
        <rect width="240" height="120" fill="#070D19"/>
        <path d="M52 60 H94 M94 60 L124 34 H154 M94 60 L124 86 H154 M154 34 L188 60 M154 86 L188 60" fill="none" stroke="rgba(148,179,224,0.4)" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="34" y="48" width="24" height="24" rx="5" fill="#12203B" stroke="#3B82F6" stroke-width="1.6"/>
        <rect x="116" y="22" width="38" height="24" rx="5" fill="#12203B" stroke="${accent}" stroke-width="1.8"/>
        <rect x="116" y="74" width="38" height="24" rx="5" fill="#12203B" stroke="#FF5C1A" stroke-width="1.8"/>
        <circle cx="192" cy="60" r="12" fill="${accent}"/>
        <circle cx="46" cy="60" r="4" fill="#F1F5FB"/>
      </svg>`;
    }
    return `<svg class="track-panel-svg" viewBox="0 0 240 120" aria-hidden="true">
      <rect width="240" height="120" fill="#070D19"/>
      <polygon points="120,16 164,34 156,82 120,104 84,82 76,34" fill="#12203B" stroke="${accent}" stroke-width="2"/>
      <polygon points="120,30 148,43 142,74 120,90 98,74 92,43" fill="none" stroke="#3B82F6" stroke-width="1.5" stroke-dasharray="4 3"/>
      <path d="M108 60 L116 68 L134 50" fill="none" stroke="#10B981" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="44" cy="60" r="4" fill="#F59E0B"/><circle cx="196" cy="60" r="4" fill="#22D3EE"/>
    </svg>`;
  }

  function initTrackPanels(): void {
    const grid = document.getElementById("tracks-grid");
    if (!grid) return;

    grid.innerHTML = DATA.tracks
      .map(t => {
        const count = sessionsByTrack(t.id).length;
        const aria = `${t.label} track: ${count} sessions. Open schedule filtered by ${t.label}.`;
        return `
        <button type="button" class="track-panel-btn" data-track="${esc(t.id)}" aria-label="${esc(aria)}">
          ${trackGraphicSvg(t.id, t.fg)}
          <div class="track-card-body">
            <div>
              <p class="track-card-title">${esc(t.label)}</p>
              <p class="track-card-desc">${esc(t.desc)}</p>
            </div>
            <div class="track-card-foot">
              <span class="t-micro">${count} sessions</span>
              <span class="track-card-arrow">${iconSvg("arrowUpRight", 16)}</span>
            </div>
          </div>
        </button>
      `;
      })
      .join("");

    DATA.tracks.forEach(t => {
      const btn = grid.querySelector(`.track-panel-btn[data-track="${t.id}"]`) as HTMLButtonElement | null;
      if (!btn) return;
      btn.addEventListener("click", () => {
        state.filters.tracks = [t.id];
        state.filters.agendaOnly = false;
        storageSet("cia_aai.filters", state.filters);
        window.location.hash = "#/schedule";
      });
    });
  }

  function initDaysSection(): void {
    const wrap = document.getElementById("days-cols");
    if (!wrap) return;

    const renderDays = () => {
      wrap.innerHTML = DATA.days
        .map(day => {
          const daySessions = sessionsByDay(day.id).sort((a, b) => timeToMin(a.start) - timeToMin(b.start));
          return `
          <div class="day-col">
            <div class="day-col-head">
              <div>
                <h3 class="t-lead">${esc(day.label.split(" ")[0])} — ${esc(day.theme)}</h3>
                <p class="t-micro day-doors">Doors ${esc(day.doors)} ICT</p>
              </div>
              <span class="day-num-badge" aria-hidden="true">${esc(day.num)}</span>
            </div>
            <div class="day-session-list">
              ${daySessions
                .map(s => {
                  const tr = trackById(s.track);
                  const spkNames = s.speakers.map(id => speakerById(id).name).join(", ");
                  return `
                  <a class="day-session-row" href="#/talks/${esc(s.id)}">
                    <div class="t-micro tnum t-accent">${fmtTime(s.start)}–${fmtTime(s.end)}</div>
                    <div class="t-small day-session-title">${esc(s.title)}</div>
                    <div class="t-micro day-session-meta">
                      <span>${esc(spkNames)}</span>
                      <span aria-hidden="true">·</span>
                      <span class="track-label"><span class="track-swatch-sq track-swatch-${esc(s.track)}"></span>${esc(tr.label)}</span>
                    </div>
                  </a>
                `;
                })
                .join("")}
            </div>
            <div class="day-col-footer">
              <button type="button" class="btn-text t-small u-anim" data-fullday="${esc(day.id)}">
                <span>View full day</span>
                ${iconSvg("arrowRight", 14)}
              </button>
            </div>
          </div>
        `;
        })
        .join("");

      wrap.querySelectorAll<HTMLElement>("[data-fullday]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.filters.day = (btn.dataset.fullday as DayInfo["id"]) || "d1";
          state.filters.tracks = [];
          storageSet("cia_aai.filters", state.filters);
          window.location.hash = "#/schedule";
        });
      });
    };

    renderDays();
    window.addEventListener("cia:themechange", renderDays);
    state.routeCleanup.push(() => window.removeEventListener("cia:themechange", renderDays));
  }

  function initSpeakersPreview(): void {
    const grid = document.getElementById("speakers-preview-grid");
    if (!grid) return;

    grid.innerHTML = DATA.speakers
      .map(sp => {
        const firstSess = sessionsBySpeaker(sp.id)[0];
        return `
        <figure class="speaker-card">
          <a class="speaker-card-link" href="#/speakers/${esc(sp.id)}">
            <canvas class="portrait-canvas" data-spid="${esc(sp.id)}" role="img" aria-label="Neural topology emblem for ${esc(sp.name)}"></canvas>
            <figcaption class="speaker-card-figcap">
              <h3 class="speaker-card-name">${esc(sp.name)}</h3>
              <p class="t-micro speaker-card-role">${esc(sp.role)}</p>
              <p class="t-micro speaker-card-talk">${esc(firstSess ? firstSess.title : "")}</p>
            </figcaption>
          </a>
        </figure>
      `;
      })
      .join("");

    DATA.speakers.forEach(sp => {
      const canvas = grid.querySelector(`canvas[data-spid="${sp.id}"]`) as HTMLCanvasElement | null;
      if (canvas) initPortraitCanvas(canvas, sp, {});
    });
  }

  // Section 06: Interactive Human-AI Co-Adaptation Loop & Model Architecture Explorer
  function initCollabShowcase(): void {
    const container = document.getElementById("collab-showcase-grid");
    if (!container) return;

    const STAGES = [
      {
        id: "intent",
        num: "01",
        label: "Human Intent",
        title: "01. Explicit Intent & Constraints",
        desc: "Instead of vague single-line prompts, collaborators express goals, boundaries, and domain rules directly on a shared workspace.",
        signal: "Context Window · Structured Goals",
        angle: -90
      },
      {
        id: "context",
        num: "02",
        label: "Grounding",
        title: "02. Semantic Context Grounding",
        desc: "Retrieval encoders surface relevant documents, past decisions, and live workspace state so the model reasons over verified evidence.",
        signal: "Embeddings · Hybrid Retrieval",
        angle: -18
      },
      {
        id: "synthesis",
        num: "03",
        label: "Synthesis",
        title: "03. Multi-Step Model Inference",
        desc: "Specialized reasoning models generate candidate paths, diffs, and uncertainty estimates rather than asserting a single opaque answer.",
        signal: "Chain Verification · Streaming Diffs",
        angle: 54
      },
      {
        id: "critique",
        num: "04",
        label: "Critique",
        title: "04. Mutual Critique & Calibration",
        desc: "Humans inspect confidence bands and assumptions while the model flags edge cases—turning friction into higher reliability.",
        signal: "Calibrated Confidence · Citations",
        angle: 126
      },
      {
        id: "decision",
        num: "05",
        label: "Judgment",
        title: "05. Human Judgment & Sign-Off",
        desc: "Final ownership stays anchored with the practitioner. Accepted edits feed back into team memory for stronger future collaboration.",
        signal: "Shared Agency · Audit Trail",
        angle: 198
      }
    ];

    const ARCHS = [
      {
        id: "attention",
        name: "Multi-Head Reasoning",
        badge: "Models · Session s01",
        summary: "Dynamic context weighting across long-horizon reasoning steps with explicit verification probes.",
        metricA: "Verification",
        valA: "Stepwise assertions",
        metricB: "Human Role",
        valB: "Constraint steering"
      },
      {
        id: "rag",
        name: "Grounded Memory Graph",
        badge: "Agents · Session s07",
        summary: "Combines semantic vector retrieval with tool-use checkpoints so agents cite evidence before acting.",
        metricA: "Recovery",
        valA: "Bounded retry loop",
        metricB: "Human Role",
        valB: "Approval gate"
      },
      {
        id: "rlhf",
        name: "Co-Adaptive Alignment",
        badge: "Safety · Session s18",
        summary: "Representation steering and calibrated uncertainty preserve operator trust under ambiguous real-world inputs.",
        metricA: "Calibration",
        valA: "Explicit confidence",
        metricB: "Human Role",
        valB: "Co-pilot authority"
      }
    ];

    let activeStageIdx = 0;
    let activeArchIdx = 0;

    function renderLoopSvg(): string {
      const cx = 180;
      const cy = 135;
      const rad = 86;

      const edges = STAGES.map((st, idx) => {
        const next = STAGES[(idx + 1) % STAGES.length];
        const a1 = (st.angle * Math.PI) / 180;
        const a2 = (next.angle * Math.PI) / 180;
        const x1 = cx + Math.cos(a1) * rad;
        const y1 = cy + Math.sin(a1) * rad;
        const x2 = cx + Math.cos(a2) * rad;
        const y2 = cy + Math.sin(a2) * rad;
        const isHot = idx === activeStageIdx;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isHot ? "#FF5C1A" : "rgba(59,130,246,0.45)"}" stroke-width="${isHot ? "2.6" : "1.6"}"/>`;
      }).join("");

      const spokes = STAGES.map((st, idx) => {
        const a = (st.angle * Math.PI) / 180;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        const isActive = idx === activeStageIdx;
        return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${isActive ? "#FF7840" : "rgba(148,179,224,0.16)"}" stroke-width="${isActive ? "1.8" : "1"}" stroke-dasharray="${isActive ? "none" : "3 3"}"/>`;
      }).join("");

      const nodes = STAGES.map((st, idx) => {
        const a = (st.angle * Math.PI) / 180;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        const isActive = idx === activeStageIdx;
        const labelR = rad + 28;
        const lx = cx + Math.cos(a) * labelR;
        const ly = cy + Math.sin(a) * labelR;
        const anchor = Math.cos(a) > 0.25 ? "start" : Math.cos(a) < -0.25 ? "end" : "middle";
        return `
          <g class="loop-node-g" data-stage-idx="${idx}" tabindex="0" role="button" aria-label="Inspect stage ${esc(st.label)}" style="cursor:pointer;">
            ${isActive ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="19" fill="rgba(255,92,26,0.22)"/>` : ""}
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="${isActive ? "#FF5C1A" : "#0C1629"}" stroke="${isActive ? "#FF7840" : "#3B82F6"}" stroke-width="1.8"/>
            <text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="${isActive ? "#070D19" : "#F1F5FB"}">${st.num}</text>
            <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" font-family="DM Sans, sans-serif" font-size="10.5" font-weight="${isActive ? "700" : "500"}" fill="${isActive ? "#FF7840" : "#9EB2D0"}">${esc(st.label)}</text>
          </g>
        `;
      }).join("");

      return `
        <svg class="arch-svg" viewBox="0 0 360 270" role="img" aria-label="Interactive five-stage Human-AI co-adaptation loop">
          <circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="rgba(148,179,224,0.12)" stroke-width="1"/>
          ${spokes}
          ${edges}
          <circle cx="${cx}" cy="${cy}" r="28" fill="#0C1629" stroke="#FF5C1A" stroke-width="1.6"/>
          <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9.5" font-weight="700" fill="#F1F5FB">SHARED</text>
          <text x="${cx}" y="${cy + 9}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="600" fill="#FF7840">STATE</text>
          ${nodes}
        </svg>
      `;
    }

    function renderArchSvg(): string {
      const arch = ARCHS[activeArchIdx];
      if (arch.id === "attention") {
        return `<svg class="arch-svg" viewBox="0 0 320 190" aria-hidden="true">
          <rect x="24" y="24" width="60" height="142" rx="6" fill="#0C1629" stroke="#3B82F6" stroke-width="1.4"/>
          <rect x="130" y="24" width="60" height="142" rx="6" fill="#0C1629" stroke="#FF5C1A" stroke-width="1.6"/>
          <rect x="236" y="24" width="60" height="142" rx="6" fill="#0C1629" stroke="#22D3EE" stroke-width="1.4"/>
          <path d="M84 52 C107 52 107 136 130 136 M84 95 H130 M84 136 C107 136 107 52 130 52" fill="none" stroke="#FF5C1A" stroke-width="1.6" stroke-opacity="0.7"/>
          <path d="M190 52 L236 95 M190 95 L236 95 M190 136 L236 95" fill="none" stroke="#22D3EE" stroke-width="1.6" stroke-opacity="0.75"/>
          <text x="54" y="99" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#F1F5FB">CONTEXT</text>
          <text x="160" y="99" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#FF7840">REASON</text>
          <text x="266" y="99" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#22D3EE">VERIFY</text>
        </svg>`;
      }
      if (arch.id === "rag") {
        return `<svg class="arch-svg" viewBox="0 0 320 190" aria-hidden="true">
          <circle cx="76" cy="95" r="42" fill="#0C1629" stroke="#22D3EE" stroke-width="1.5"/>
          <circle cx="174" cy="60" r="28" fill="#0C1629" stroke="#3B82F6" stroke-width="1.5"/>
          <circle cx="174" cy="130" r="28" fill="#0C1629" stroke="#F59E0B" stroke-width="1.5"/>
          <rect x="234" y="69" width="64" height="52" rx="8" fill="#0C1629" stroke="#FF5C1A" stroke-width="1.8"/>
          <path d="M118 85 L146 65 M118 105 L146 125 M202 65 L234 86 M202 125 L234 104" stroke="#9EB2D0" stroke-width="1.5" fill="none"/>
          <text x="76" y="98" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#22D3EE">CORPUS</text>
          <text x="174" y="63" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="#F1F5FB">TOOL</text>
          <text x="174" y="133" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="#F59E0B">GATE</text>
          <text x="266" y="98" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" fill="#FF7840">ACTION</text>
        </svg>`;
      }
      return `<svg class="arch-svg" viewBox="0 0 320 190" aria-hidden="true">
        <path d="M32 140 Q100 30 160 95 T288 50" fill="none" stroke="#3B82F6" stroke-width="2.2"/>
        <path d="M32 140 Q100 65 160 110 T288 76" fill="none" stroke="#FF5C1A" stroke-width="2.2"/>
        <circle cx="160" cy="95" r="7" fill="#3B82F6"/>
        <circle cx="160" cy="110" r="7" fill="#FF5C1A"/>
        <circle cx="288" cy="50" r="6" fill="#22D3EE"/>
        <circle cx="288" cy="76" r="6" fill="#FF7840"/>
        <text x="32" y="34" font-family="JetBrains Mono, monospace" font-size="10" fill="#9EB2D0">CONCEPT STEERING BOUNDARY</text>
      </svg>`;
    }

    function renderShowcase(): void {
      const st = STAGES[activeStageIdx];
      const arch = ARCHS[activeArchIdx];

      container!.innerHTML = `
        <div class="arch-panel">
          <div class="arch-panel-head">
            <span class="t-micro" style="color:#FF7840;">Co-Adaptation Workflow</span>
            <div class="loop-stages-row">
              ${STAGES.map(
                (item, idx) => `
                <button type="button" class="loop-stage-btn" data-stage-btn="${idx}" aria-pressed="${idx === activeStageIdx ? "true" : "false"}">${item.num} ${esc(item.label)}</button>
              `
              ).join("")}
            </div>
          </div>
          <div id="loop-svg-slot">${renderLoopSvg()}</div>
          <div class="arch-stage-detail" aria-live="polite">
            <p class="t-micro" style="color:#60A5FA;">${esc(st.signal)}</p>
            <h3 class="t-lead" style="color:#F1F5FB;margin-top:4px;">${esc(st.title)}</h3>
            <p class="t-small" style="color:#CBD5E1;margin-top:6px;">${esc(st.desc)}</p>
          </div>
        </div>

        <div class="arch-panel">
          <div class="arch-panel-head">
            <span class="t-micro" style="color:#60A5FA;">${esc(arch.badge)}</span>
            <button type="button" class="loop-stage-btn" id="arch-cycle-btn">
              ${iconSvg("shuffle", 13)}
              <span>Switch Pattern</span>
            </button>
          </div>
          <div>${renderArchSvg()}</div>
          <div class="arch-stage-detail">
            <h3 class="t-lead" style="color:#F1F5FB;">${esc(arch.name)}</h3>
            <p class="t-small" style="color:#CBD5E1;margin-top:6px;">${esc(arch.summary)}</p>
          </div>
          <div class="arch-metrics-grid">
            <div class="arch-metric-box">
              <p class="t-micro" style="color:#9EB2D0;">${esc(arch.metricA)}</p>
              <p class="t-small fw-600" style="color:#FF7840;margin-top:4px;">${esc(arch.valA)}</p>
            </div>
            <div class="arch-metric-box">
              <p class="t-micro" style="color:#9EB2D0;">${esc(arch.metricB)}</p>
              <p class="t-small fw-600" style="color:#F1F5FB;margin-top:4px;">${esc(arch.valB)}</p>
            </div>
          </div>
        </div>
      `;

      container!.querySelectorAll<HTMLElement>("[data-stage-btn], .loop-node-g").forEach(el => {
        const idx = Number(el.dataset.stageBtn ?? el.dataset.stageIdx ?? 0);
        el.addEventListener("click", () => {
          activeStageIdx = idx;
          renderShowcase();
        });
        el.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            activeStageIdx = idx;
            renderShowcase();
          }
        });
      });

      document.getElementById("arch-cycle-btn")?.addEventListener("click", () => {
        activeArchIdx = (activeArchIdx + 1) % ARCHS.length;
        renderShowcase();
      });
    }

    renderShowcase();
  }

  // Schedule Route
  function renderSchedule(main: HTMLElement): void {
    document.title = "Schedule" + DATA.copy.siteTitleSuffix;
    main.innerHTML = `
      <section class="sub-sec" data-surface="primary">
        <div class="container">
          <div class="sec-head" style="margin-bottom:0;">
            <div class="sec-kicker">${iconSvg("calendar", 15)}<span>Schedule</span></div>
            <div>
              <h1 class="t-h1" tabindex="-1">${esc(DATA.copy.scheduleTitle)}</h1>
              <p class="t-body" style="margin-top:14px;">${esc(DATA.copy.scheduleLead)}</p>
            </div>
          </div>
        </div>

        <div class="schedule-controls" id="sched-controls">
          <div class="container">
            <div class="schedule-controls-inner">
              <div class="day-tabs" role="tablist" aria-label="Conference days" id="sched-day-tabs">
                ${DATA.days
                  .map(
                    d => `
                  <button type="button" class="day-tab" role="tab" id="tab-${esc(d.id)}" aria-selected="${state.filters.day === d.id ? "true" : "false"}" tabindex="${state.filters.day === d.id ? "0" : "-1"}" data-day="${esc(d.id)}">${esc(d.shortLabel)}</button>
                `
                  )
                  .join("")}
              </div>
              <div class="track-toggles-wrap" id="sched-track-toggles">
                ${DATA.tracks
                  .map(t => {
                    const pressed = state.filters.tracks.includes(t.id);
                    return `<button type="button" class="chip-toggle" data-track="${esc(t.id)}" aria-pressed="${pressed ? "true" : "false"}">
                      <span class="track-swatch-sq track-swatch-${esc(t.id)}"></span>
                      <span>${esc(t.label)}</span>
                    </button>`;
                  })
                  .join("")}
              </div>
              <button type="button" class="chip-toggle" id="sched-agenda-btn" aria-pressed="${state.filters.agendaOnly ? "true" : "false"}">
                ${iconSvg("check", 14)}<span>My agenda (${state.agenda.length})</span>
              </button>
              <div class="seg-group" role="group" aria-label="Schedule view">
                <button type="button" class="chip-toggle" id="view-timeline-btn" aria-pressed="${state.filters.view === "timeline" ? "true" : "false"}">Timeline</button>
                <button type="button" class="chip-toggle" id="view-table-btn" aria-pressed="${state.filters.view === "table" ? "true" : "false"}">Table</button>
              </div>
              <button type="button" class="btn-secondary btn-sm" id="sched-ics-btn">
                ${iconSvg("download", 14)}<span>Export .ics</span>
              </button>
            </div>
          </div>
        </div>

        <div class="container">
          <p class="t-micro schedule-live-count" id="sched-count" aria-live="polite"></p>
          <div id="sched-body"></div>
        </div>
      </section>
    `;

    const dayTabs = Array.from(document.querySelectorAll<HTMLElement>("#sched-day-tabs .day-tab"));
    const trackBtns = Array.from(document.querySelectorAll<HTMLElement>("#sched-track-toggles .chip-toggle"));
    const agendaBtn = document.getElementById("sched-agenda-btn") as HTMLButtonElement;
    const tlBtn = document.getElementById("view-timeline-btn") as HTMLButtonElement;
    const tblBtn = document.getElementById("view-table-btn") as HTMLButtonElement;
    const icsBtn = document.getElementById("sched-ics-btn") as HTMLButtonElement;
    const countEl = document.getElementById("sched-count") as HTMLElement;
    const bodyEl = document.getElementById("sched-body") as HTMLElement;

    function updateAgendaBtnCount(): void {
      agendaBtn.innerHTML = `${iconSvg("check", 14)}<span>My agenda (${state.agenda.length})</span>`;
    }

    function getFilteredSessions() {
      const dayAll = sessionsByDay(state.filters.day);
      const filtered = dayAll.filter(s => {
        if (state.filters.tracks.length > 0 && !state.filters.tracks.includes(s.track)) return false;
        if (state.filters.agendaOnly && !state.agenda.includes(s.id)) return false;
        return true;
      });
      return { dayAll, filtered: filtered.sort((a, b) => timeToMin(a.start) - timeToMin(b.start)) };
    }

    function renderScheduleBody(): void {
      const dayObj = dayById(state.filters.day);
      const { dayAll, filtered } = getFilteredSessions();
      const breaks = DATA.breaks.filter(b => b.day === state.filters.day);
      countEl.textContent = `${filtered.length} of ${dayAll.length} sessions shown · ${dayObj.fullLabel}`;

      if (filtered.length === 0) {
        const msg =
          state.filters.agendaOnly && state.agenda.length === 0
            ? "Your personal agenda is empty. Press + on any session to add it."
            : "No sessions match the selected track filters on this day.";
        bodyEl.innerHTML = `
          <div class="schedule-empty">
            <p class="t-lead">${esc(msg)}</p>
            <button type="button" class="btn-secondary btn-sm" id="sched-clear-btn">Clear filters</button>
          </div>
        `;
        document.getElementById("sched-clear-btn")?.addEventListener("click", () => {
          state.filters.tracks = [];
          state.filters.agendaOnly = false;
          storageSet("cia_aai.filters", state.filters);
          trackBtns.forEach(b => b.setAttribute("aria-pressed", "false"));
          agendaBtn.setAttribute("aria-pressed", "false");
          renderScheduleBody();
        });
        return;
      }

      if (state.filters.view === "table") {
        const items: Array<{ kind: "session" | "break"; start: string; rec: Session | (typeof DATA.breaks)[number] }> = [];
        filtered.forEach(s => items.push({ kind: "session", start: s.start, rec: s }));
        breaks.forEach(b => items.push({ kind: "break", start: b.start, rec: b }));
        items.sort((a, b) => timeToMin(a.start) - timeToMin(b.start));

        bodyEl.innerHTML = `
          <table class="data-table responsive-table">
            <caption class="t-micro">${esc(dayObj.fullLabel)}, ${items.length} items</caption>
            <thead>
              <tr>
                <th class="t-micro">Time</th>
                <th class="t-micro">Room</th>
                <th class="t-micro">Type</th>
                <th class="t-micro">Title</th>
                <th class="t-micro">Speakers</th>
                <th class="t-micro">Track</th>
                <th class="t-micro">Agenda</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(it => {
                  if (it.kind === "break") {
                    const b = it.rec as (typeof DATA.breaks)[number];
                    const r = roomById(b.room);
                    return `<tr>
                      <td data-label="Time" class="t-small tnum">${fmtTime(b.start)}–${fmtTime(b.end)}</td>
                      <td data-label="Room" class="t-small">${esc(r.name)}</td>
                      <td data-label="Type" class="t-small">Break</td>
                      <td data-label="Title" class="t-small">${esc(b.title)}</td>
                      <td data-label="Speakers" class="t-small">—</td>
                      <td data-label="Track" class="t-small">—</td>
                      <td data-label="Agenda" class="t-small">—</td>
                    </tr>`;
                  }
                  const s = it.rec as Session;
                  const r = roomById(s.room);
                  const tr = trackById(s.track);
                  const added = state.agenda.includes(s.id);
                  const clash = hasClash(s);
                  const spks = s.speakers
                    .map(id => `<a class="u-anim" href="#/speakers/${esc(id)}">${esc(speakerById(id).name)}</a>`)
                    .join(", ");
                  return `<tr>
                    <td data-label="Time" class="t-small tnum">${fmtTime(s.start)}–${fmtTime(s.end)}</td>
                    <td data-label="Room" class="t-small">${esc(r.name)}</td>
                    <td data-label="Type" class="t-small">${esc(s.type)}</td>
                    <td data-label="Title" class="t-small fw-600"><a class="u-anim" href="#/talks/${esc(s.id)}">${esc(s.title)}</a>${clash ? ` <span class="clash-label">· Clash</span>` : ""}</td>
                    <td data-label="Speakers" class="t-small">${spks}</td>
                    <td data-label="Track" class="t-small"><span class="track-label"><span class="track-swatch-sq track-swatch-${esc(s.track)}"></span>${esc(tr.label)}</span></td>
                    <td data-label="Agenda" class="t-small">
                      <button type="button" class="tl-agenda-btn" data-ag="${esc(s.id)}" aria-pressed="${added ? "true" : "false"}" aria-label="${added ? "Remove" : "Add"} ${esc(s.title)}">${iconSvg(added ? "check" : "plus", 15)}</button>
                    </td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        `;
      } else if (window.innerWidth < 768) {
        const items: Array<{ kind: "session" | "break"; start: string; rec: Session | (typeof DATA.breaks)[number] }> = [];
        filtered.forEach(s => items.push({ kind: "session", start: s.start, rec: s }));
        breaks.forEach(b => items.push({ kind: "break", start: b.start, rec: b }));
        items.sort((a, b) => timeToMin(a.start) - timeToMin(b.start));

        bodyEl.innerHTML = `<div class="schedule-mobile-list">
          ${items
            .map(it => {
              if (it.kind === "break") {
                const b = it.rec as (typeof DATA.breaks)[number];
                const r = roomById(b.room);
                return `<div class="tl-break t-micro"><span>${fmtTime(b.start)}–${fmtTime(b.end)} · ${esc(b.title)}</span><span>${esc(r.name)}</span></div>`;
              }
              const s = it.rec as Session;
              const r = roomById(s.room);
              const added = state.agenda.includes(s.id);
              const clash = hasClash(s);
              const spks = s.speakers.map(id => speakerById(id).name).join(", ");
              return `<article class="tl-session${added ? " is-added" : ""}${clash ? " is-clash" : ""}" data-track="${esc(s.track)}" data-sid="${esc(s.id)}">
                <div class="tl-session-top">
                  <div>
                    <div class="t-micro tnum">${fmtTime(s.start)}–${fmtTime(s.end)} · ${esc(s.type)} · ${esc(r.name)}</div>
                    <h2 class="t-small fw-600" style="margin-top:4px;">${esc(s.title)}</h2>
                    <div class="t-micro" style="margin-top:4px;">${esc(spks)}</div>
                    ${clash ? `<div class="clash-label" style="margin-top:6px;">Schedule clash</div>` : ""}
                  </div>
                  <button type="button" class="tl-agenda-btn" data-ag="${esc(s.id)}" aria-pressed="${added ? "true" : "false"}" aria-label="${added ? "Remove" : "Add"} ${esc(s.title)}">${iconSvg(added ? "check" : "plus", 15)}</button>
                </div>
              </article>`;
            })
            .join("")}
        </div>`;
      } else {
        let hourMarks = "";
        for (let h = 9; h <= 21; h++) {
          const row = (h - 9) * 4 + 2;
          hourMarks += `<div class="tl-hour-line" style="grid-row:${row};"></div>`;
          hourMarks += `<div class="tl-hour-label t-micro tnum" style="grid-row:${row} / ${row + 2};">${String(h).padStart(2, "0")}.00</div>`;
        }
        const breakBlocks = breaks
          .map(b => {
            const rStart = Math.round((timeToMin(b.start) - 540) / 15) + 2;
            const rEnd = Math.round((timeToMin(b.end) - 540) / 15) + 2;
            const rm = roomById(b.room);
            return `<div class="tl-break t-micro" style="grid-row:${rStart} / ${rEnd};">
              <span>${fmtTime(b.start)}–${fmtTime(b.end)} · ${esc(b.title)}</span>
              <span>${esc(rm.name)}</span>
            </div>`;
          })
          .join("");

        const sessBlocks = filtered
          .map(s => {
            const rStart = Math.round((timeToMin(s.start) - 540) / 15) + 2;
            const rEnd = Math.round((timeToMin(s.end) - 540) / 15) + 2;
            const col = s.room === "hall-a" ? 2 : 3;
            const added = state.agenda.includes(s.id);
            const clash = hasClash(s);
            const spks = s.speakers.map(id => speakerById(id).name).join(", ");
            return `<article class="tl-session${added ? " is-added" : ""}${clash ? " is-clash" : ""}" data-track="${esc(s.track)}" data-sid="${esc(s.id)}" style="grid-column:${col};grid-row:${rStart} / ${rEnd};">
              <div class="tl-session-top">
                <div>
                  <div class="t-micro tnum">${fmtTime(s.start)}–${fmtTime(s.end)} · ${esc(s.type)}</div>
                  <h2 class="t-small fw-600" style="margin-top:2px;">${esc(s.title)}</h2>
                  <div class="t-micro" style="margin-top:2px;">${esc(spks)}</div>
                </div>
                <button type="button" class="tl-agenda-btn" data-ag="${esc(s.id)}" aria-pressed="${added ? "true" : "false"}" aria-label="${added ? "Remove" : "Add"} ${esc(s.title)}">${iconSvg(added ? "check" : "plus", 15)}</button>
              </div>
              ${clash ? `<div class="clash-label">Schedule clash</div>` : ""}
            </article>`;
          })
          .join("");

        bodyEl.innerHTML = `
          <div class="timeline-grid">
            <div class="tl-room-head t-micro" style="grid-column:1;">Time</div>
            <div class="tl-room-head t-micro" style="grid-column:2;">Hall A — Main Auditorium</div>
            <div class="tl-room-head t-micro" style="grid-column:3;">Studio B — Collaboration Lab</div>
            ${hourMarks}
            ${breakBlocks}
            ${sessBlocks}
          </div>
        `;
      }

      bodyEl.querySelectorAll<HTMLElement>("[data-ag]").forEach(btn => {
        btn.addEventListener("click", e => {
          e.stopPropagation();
          toggleAgenda(btn.dataset.ag || "");
          updateAgendaBtnCount();
          renderScheduleBody();
        });
      });

      bodyEl.querySelectorAll<HTMLElement>(".tl-session[data-sid]").forEach(card => {
        card.addEventListener("click", e => {
          if ((e.target as HTMLElement).closest("[data-ag]")) return;
          window.location.hash = `#/talks/${card.dataset.sid}`;
        });
      });
    }

    function selectDay(dayId: DayInfo["id"], moveFocus: boolean): void {
      state.filters.day = dayId;
      storageSet("cia_aai.filters", state.filters);
      dayTabs.forEach(t => {
        const active = t.dataset.day === dayId;
        t.setAttribute("aria-selected", active ? "true" : "false");
        t.setAttribute("tabindex", active ? "0" : "-1");
        if (active && moveFocus) t.focus();
      });
      renderScheduleBody();
    }

    dayTabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => selectDay(tab.dataset.day as DayInfo["id"], false));
      tab.addEventListener("keydown", e => {
        let nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % dayTabs.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + dayTabs.length) % dayTabs.length;
        if (nextIdx >= 0) {
          e.preventDefault();
          selectDay(dayTabs[nextIdx].dataset.day as DayInfo["id"], true);
        }
      });
    });

    trackBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.track as Track["id"];
        const i = state.filters.tracks.indexOf(tid);
        if (i === -1) state.filters.tracks.push(tid);
        else state.filters.tracks.splice(i, 1);
        btn.setAttribute("aria-pressed", i === -1 ? "true" : "false");
        storageSet("cia_aai.filters", state.filters);
        renderScheduleBody();
      });
    });

    agendaBtn.addEventListener("click", () => {
      state.filters.agendaOnly = !state.filters.agendaOnly;
      agendaBtn.setAttribute("aria-pressed", state.filters.agendaOnly ? "true" : "false");
      storageSet("cia_aai.filters", state.filters);
      renderScheduleBody();
    });

    const setView = (v: "timeline" | "table") => {
      state.filters.view = v;
      tlBtn.setAttribute("aria-pressed", v === "timeline" ? "true" : "false");
      tblBtn.setAttribute("aria-pressed", v === "table" ? "true" : "false");
      storageSet("cia_aai.filters", state.filters);
      renderScheduleBody();
    };
    tlBtn.addEventListener("click", () => setView("timeline"));
    tblBtn.addEventListener("click", () => setView("table"));

    icsBtn.addEventListener("click", () => {
      const exportSessions =
        state.agenda.length > 0
          ? state.agenda.map(id => sessionById(id)).filter((s): s is Session => Boolean(s))
          : getFilteredSessions().filtered;
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Collaborative Intelligence Architecture Forum//CIA-AAI//EN"];
      exportSessions.forEach(s => {
        const d = dayById(s.day);
        const rm = roomById(s.room);
        const ymd = d.date.replace(/-/g, "");
        const toUtc = (hhmm: string) => {
          const [hh, mm] = hhmm.split(":").map(Number);
          return String(hh - 7).padStart(2, "0") + String(mm).padStart(2, "0") + "00Z";
        };
        lines.push("BEGIN:VEVENT");
        lines.push(`UID:${s.id}@cia_aai.example`);
        lines.push("DTSTAMP:20270101T000000Z");
        lines.push(`DTSTART:${ymd}T${toUtc(s.start)}`);
        lines.push(`DTEND:${ymd}T${toUtc(s.end)}`);
        lines.push(`SUMMARY:${s.title}`);
        lines.push(`LOCATION:${rm.name}, ${DATA.meta.venue.name}, ${DATA.meta.venue.city}`);
        lines.push(`DESCRIPTION:${s.abstract}`);
        lines.push("END:VEVENT");
      });
      lines.push("END:VCALENDAR");
      const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = "cia-aai-schedule.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    });

    const onResize = () => renderScheduleBody();
    window.addEventListener("resize", onResize, { passive: true });
    state.routeCleanup.push(() => window.removeEventListener("resize", onResize));
    renderScheduleBody();
  }

  // Speakers Index
  function renderSpeakers(main: HTMLElement): void {
    document.title = "Speakers" + DATA.copy.siteTitleSuffix;
    main.innerHTML = `
      <section class="sub-sec" data-surface="primary">
        <div class="container">
          <div class="sec-head" style="margin-bottom:24px;">
            <div class="sec-kicker">${iconSvg("users", 15)}<span>Speakers</span></div>
            <div>
              <h1 class="t-h1" tabindex="-1">${esc(DATA.copy.speakersTitle)}</h1>
              <p class="t-body" style="margin-top:14px;">${esc(DATA.copy.speakersLeadPage)}</p>
              <div style="margin-top:24px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;">
                <div class="track-toggles-wrap" id="spk-track-toggles">
                  ${DATA.tracks
                    .map(t => {
                      const pressed = state.speakersFilter.tracks.includes(t.id);
                      return `<button type="button" class="chip-toggle" data-track="${esc(t.id)}" aria-pressed="${pressed ? "true" : "false"}">
                        <span class="track-swatch-sq track-swatch-${esc(t.id)}"></span>
                        <span>${esc(t.label)}</span>
                      </button>`;
                    })
                    .join("")}
                </div>
                <div class="seg-group" role="group" aria-label="Sort speakers">
                  <button type="button" class="chip-toggle" id="spk-sort-az" aria-pressed="${state.speakersFilter.sort === "az" ? "true" : "false"}">A–Z</button>
                  <button type="button" class="chip-toggle" id="spk-sort-day" aria-pressed="${state.speakersFilter.sort === "day" ? "true" : "false"}">By day</button>
                </div>
              </div>
            </div>
          </div>
          <div id="spk-grid-wrap"></div>
        </div>
      </section>
    `;

    const gridWrap = document.getElementById("spk-grid-wrap") as HTMLElement;
    const trackBtns = Array.from(document.querySelectorAll<HTMLElement>("#spk-track-toggles .chip-toggle"));
    const azBtn = document.getElementById("spk-sort-az") as HTMLButtonElement;
    const dayBtn = document.getElementById("spk-sort-day") as HTMLButtonElement;

    function firstSessionOrder(sp: Speaker): number {
      const list = sessionsBySpeaker(sp.id)
        .slice()
        .sort((a, b) => (a.day !== b.day ? a.day.localeCompare(b.day) : timeToMin(a.start) - timeToMin(b.start)));
      const first = list[0];
      if (!first) return 999999;
      return Number(first.day[1]) * 10000 + timeToMin(first.start);
    }

    function drawList(): void {
      let list = DATA.speakers.filter(
        sp => state.speakersFilter.tracks.length === 0 || state.speakersFilter.tracks.includes(sp.track)
      );
      if (state.speakersFilter.sort === "az") {
        list = list.slice().sort((a, b) => a.name.localeCompare(b.name));
      } else {
        list = list.slice().sort((a, b) => firstSessionOrder(a) - firstSessionOrder(b));
      }

      if (list.length === 0) {
        gridWrap.innerHTML = `<p class="t-lead" style="margin-top:32px;">No speakers match that track filter.</p>`;
        return;
      }

      gridWrap.innerHTML = `<div class="speakers-index-grid">
        ${list
          .map(sp => {
            const tr = trackById(sp.track);
            const sess = sessionsBySpeaker(sp.id);
            return `<figure class="speaker-card" data-spcard="${esc(sp.id)}">
              <a class="speaker-card-link" href="#/speakers/${esc(sp.id)}">
                <canvas class="portrait-canvas" data-spid="${esc(sp.id)}" role="img" aria-label="Neural topology emblem for ${esc(sp.name)}"></canvas>
              </a>
              <figcaption class="speaker-card-figcap">
                <h2 class="speaker-card-name"><a class="u-anim" href="#/speakers/${esc(sp.id)}">${esc(sp.name)}</a></h2>
                <p class="t-small speaker-card-role">${esc(sp.role)}, ${esc(sp.org)}</p>
                <p class="t-micro t-muted" style="margin-top:6px;">${esc(sp.city)} · <span class="track-label"><span class="track-swatch-sq track-swatch-${esc(sp.track)}"></span>${esc(tr.label)}</span></p>
                <ul style="margin-top:10px;display:flex;flex-direction:column;gap:4px;">
                  ${sess.map(s => `<li class="t-micro"><a class="u-anim t-accent" href="#/talks/${esc(s.id)}">${esc(s.title)}</a></li>`).join("")}
                </ul>
              </figcaption>
            </figure>`;
          })
          .join("")}
      </div>`;

      list.forEach(sp => {
        const canvas = gridWrap.querySelector(`canvas[data-spid="${sp.id}"]`) as HTMLCanvasElement | null;
        if (canvas) initPortraitCanvas(canvas, sp, {});
      });
    }

    trackBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.track as Track["id"];
        const i = state.speakersFilter.tracks.indexOf(tid);
        if (i === -1) state.speakersFilter.tracks.push(tid);
        else state.speakersFilter.tracks.splice(i, 1);
        btn.setAttribute("aria-pressed", i === -1 ? "true" : "false");
        drawList();
      });
    });

    azBtn.addEventListener("click", () => {
      state.speakersFilter.sort = "az";
      azBtn.setAttribute("aria-pressed", "true");
      dayBtn.setAttribute("aria-pressed", "false");
      drawList();
    });
    dayBtn.addEventListener("click", () => {
      state.speakersFilter.sort = "day";
      azBtn.setAttribute("aria-pressed", "false");
      dayBtn.setAttribute("aria-pressed", "true");
      drawList();
    });

    drawList();
  }

  // Speaker Detail
  function renderSpeakerDetail(main: HTMLElement, id: string): void {
    const idx = DATA.speakers.findIndex(s => s.id === id);
    if (idx === -1) {
      renderNotFound(main);
      return;
    }
    const sp = DATA.speakers[idx];
    const prevSp = DATA.speakers[(idx - 1 + DATA.speakers.length) % DATA.speakers.length];
    const nextSp = DATA.speakers[(idx + 1) % DATA.speakers.length];
    const tr = trackById(sp.track);
    const spSessions = sessionsBySpeaker(sp.id);

    document.title = sp.name + DATA.copy.siteTitleSuffix;
    main.innerHTML = `
      <section class="sub-sec" data-surface="primary">
        <div class="container">
          <div class="detail-split">
            <figure>
              <canvas class="portrait-canvas" id="detail-portrait" role="img" aria-label="Neural topology emblem for ${esc(sp.name)}"></canvas>
              <div class="scrubber-wrap">
                <div class="scrubber-head">
                  <label class="t-micro" for="heads-scrubber">Attention Heads</label>
                  <output class="t-micro tnum t-accent" id="heads-output" for="heads-scrubber">16 heads</output>
                </div>
                <input class="scrubber-input" type="range" id="heads-scrubber" min="4" max="32" step="4" value="16" aria-valuetext="16 attention heads">
              </div>
              <figcaption class="t-micro t-muted" style="margin-top:8px;">Research focus: ${esc(sp.visual.focusTopic)} · Interactive attention topology.</figcaption>
            </figure>

            <div>
              <p class="t-micro t-accent">Speaker ${String(idx + 1).padStart(2, "0")} / ${String(DATA.speakers.length).padStart(2, "0")}</p>
              <h1 class="t-h1" tabindex="-1" style="margin-top:8px;">${esc(sp.name)}</h1>
              <p class="t-lead" style="margin-top:12px;">${esc(sp.role)}</p>
              <p class="t-small t-muted" style="margin-top:8px;">${esc(sp.org)}, ${esc(sp.city)} · <span class="track-label"><span class="track-swatch-sq track-swatch-${esc(sp.track)}"></span>${esc(tr.label)}</span></p>
              <p class="t-body" style="margin-top:20px;">${esc(sp.bio)}</p>

              <h2 class="t-micro t-accent" style="margin-top:40px;">Sessions</h2>
              <div class="speaker-sessions-list" id="sp-sessions-list">
                ${spSessions
                  .map(s => {
                    const d = dayById(s.day);
                    const r = roomById(s.room);
                    const added = state.agenda.includes(s.id);
                    return `<div class="speaker-session-item">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
                        <div>
                          <p class="t-micro tnum t-muted">${esc(d.label)} · ${fmtTime(s.start)}–${fmtTime(s.end)} · ${esc(r.name)} · ${esc(s.type)}</p>
                          <h3 class="t-lead" style="margin-top:4px;"><a class="u-anim" href="#/talks/${esc(s.id)}">${esc(s.title)}</a></h3>
                        </div>
                        <button type="button" class="chip-toggle" data-ag="${esc(s.id)}" aria-pressed="${added ? "true" : "false"}">${added ? "In agenda" : "Add to agenda"}</button>
                      </div>
                      <p class="t-body">${esc(s.abstract)}</p>
                    </div>`;
                  })
                  .join("")}
              </div>

              <div class="speaker-prev-next">
                <a class="btn-secondary btn-sm" href="#/speakers/${esc(prevSp.id)}">${iconSvg("arrowLeft", 15)}<span>${esc(prevSp.name)}</span></a>
                <a class="btn-secondary btn-sm" href="#/speakers/${esc(nextSp.id)}"><span>${esc(nextSp.name)}</span>${iconSvg("arrowRight", 15)}</a>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    const ctrl = initPortraitCanvas(document.getElementById("detail-portrait") as HTMLCanvasElement, sp, {
      attentionHeads: 16
    });
    const scrubber = document.getElementById("heads-scrubber") as HTMLInputElement;
    const out = document.getElementById("heads-output") as HTMLElement;
    scrubber.addEventListener("input", () => {
      const v = Number(scrubber.value);
      out.textContent = `${v} heads`;
      scrubber.setAttribute("aria-valuetext", `${v} attention heads`);
      ctrl.setAttentionHeads(v);
    });

    document.getElementById("sp-sessions-list")?.addEventListener("click", e => {
      const btn = (e.target as HTMLElement).closest("[data-ag]") as HTMLButtonElement | null;
      if (!btn) return;
      toggleAgenda(btn.dataset.ag || "");
      const added = state.agenda.includes(btn.dataset.ag || "");
      btn.setAttribute("aria-pressed", added ? "true" : "false");
      btn.textContent = added ? "In agenda" : "Add to agenda";
    });
  }

  // Talks Index
  function renderTalks(main: HTMLElement, sessionId?: string): void {
    document.title = "Talks" + DATA.copy.siteTitleSuffix;
    if (sessionId && sessionById(sessionId)) {
      state.talksFilter.openId = sessionId;
    }

    main.innerHTML = `
      <section class="sub-sec" data-surface="primary">
        <div class="container">
          <div class="sec-head" style="margin-bottom:24px;">
            <div class="sec-kicker">${iconSvg("sparkles", 15)}<span>Talks</span></div>
            <div>
              <h1 class="t-h1" tabindex="-1">${esc(DATA.copy.talksTitle)}</h1>
              <p class="t-body" style="margin-top:14px;">${esc(DATA.copy.talksLead)}</p>
            </div>
          </div>

          <div class="venue-photo-grid" style="margin-bottom:28px;" aria-label="Featured AI systems and engineering labs">
            ${[MEDIA_ASSETS.aiCollabLab, MEDIA_ASSETS.computeCluster, MEDIA_ASSETS.spatialInterface]
              .map(
                m => `
              <figure class="media-frame-card">
                <a href="#/talks/${esc(m.linkedSessionId || "s01")}">
                  <div class="media-img-wrap ratio-4-3">
                    <img class="media-img" src="${esc(m.src)}" alt="${esc(m.alt)}" loading="lazy" referrerpolicy="no-referrer" />
                  </div>
                  <figcaption class="media-card-cap">
                    <div class="media-card-meta">
                      <span>${esc(m.locationOrDomain)}</span>
                      ${iconSvg("arrowUpRight", 13)}
                    </div>
                    <p class="media-card-title">${esc(m.title)}</p>
                  </figcaption>
                </a>
              </figure>
            `
              )
              .join("")}
          </div>

          <div class="talks-controls">
            <div class="talks-search-row">
              <div class="field-group">
                <label class="t-micro" for="talks-search">Search sessions</label>
                <input class="text-input" type="search" id="talks-search" placeholder="Try: reasoning" value="${esc(state.talksFilter.query)}">
              </div>
              <div class="track-toggles-wrap" id="talks-type-toggles">
                ${(["Talk", "Keynote", "Workshop", "Panel"] as Session["type"][])
                  .map(tp => {
                    const pressed = state.talksFilter.types.includes(tp);
                    return `<button type="button" class="chip-toggle" data-type="${tp}" aria-pressed="${pressed ? "true" : "false"}">${tp}</button>`;
                  })
                  .join("")}
              </div>
              <div class="track-toggles-wrap" id="talks-track-toggles">
                ${DATA.tracks
                  .map(t => {
                    const pressed = state.talksFilter.tracks.includes(t.id);
                    return `<button type="button" class="chip-toggle" data-track="${esc(t.id)}" aria-pressed="${pressed ? "true" : "false"}">
                      <span class="track-swatch-sq track-swatch-${esc(t.id)}"></span>
                      <span>${esc(t.label)}</span>
                    </button>`;
                  })
                  .join("")}
              </div>
            </div>
            <p class="t-micro t-muted" id="talks-count" aria-live="polite"></p>
          </div>
          <div id="talks-table-wrap"></div>
        </div>
      </section>
    `;

    const searchInput = document.getElementById("talks-search") as HTMLInputElement;
    const typeBtns = Array.from(document.querySelectorAll<HTMLElement>("#talks-type-toggles .chip-toggle"));
    const trackBtns = Array.from(document.querySelectorAll<HTMLElement>("#talks-track-toggles .chip-toggle"));
    const countEl = document.getElementById("talks-count") as HTMLElement;
    const wrapEl = document.getElementById("talks-table-wrap") as HTMLElement;

    function highlightText(text: string, query: string): string {
      if (!query) return esc(text);
      const normQ = normText(query.trim());
      if (!normQ) return esc(text);
      const rawChars = Array.from(text);
      const normChars = rawChars.map(c => normText(c));
      const flatNorm = normChars.join("");
      let idx = flatNorm.indexOf(normQ);
      if (idx === -1) return esc(text);
      const mapStart: number[] = [];
      for (let i = 0; i < rawChars.length; i++) {
        for (let k = 0; k < normChars[i].length; k++) mapStart.push(i);
      }
      mapStart.push(rawChars.length);
      let out = "";
      let pos = 0;
      while (idx !== -1) {
        const rawS = mapStart[idx];
        const rawE = mapStart[idx + normQ.length];
        out += esc(rawChars.slice(pos, rawS).join(""));
        out += `<mark>${esc(rawChars.slice(rawS, rawE).join(""))}</mark>`;
        pos = rawE;
        idx = flatNorm.indexOf(normQ, idx + normQ.length);
      }
      out += esc(rawChars.slice(pos).join(""));
      return out;
    }

    function renderTable(): void {
      const q = normText(state.talksFilter.query.trim());
      const list = DATA.sessions.filter(s => {
        if (state.talksFilter.types.length > 0 && !state.talksFilter.types.includes(s.type)) return false;
        if (state.talksFilter.tracks.length > 0 && !state.talksFilter.tracks.includes(s.track)) return false;
        if (q) {
          const spkNames = s.speakers.map(id => speakerById(id).name).join(" ");
          const hay = normText(`${s.title} ${s.abstract} ${spkNames}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const dir = state.talksFilter.sortDir === "asc" ? 1 : -1;
      const col = state.talksFilter.sortCol;
      list.sort((a, b) => {
        if (col === "id") return a.id.localeCompare(b.id) * dir;
        if (col === "title") return a.title.localeCompare(b.title) * dir;
        const da = Number(a.day[1]) * 10000 + timeToMin(a.start);
        const db = Number(b.day[1]) * 10000 + timeToMin(b.start);
        return (da - db) * dir;
      });

      countEl.textContent = `${list.length} of ${DATA.sessions.length} sessions`;

      if (list.length === 0) {
        wrapEl.innerHTML = `
          <div class="schedule-empty">
            <p class="t-lead">No session matches “${esc(state.talksFilter.query)}”.</p>
            <button type="button" class="btn-secondary btn-sm" id="talks-clear-btn">Clear search</button>
          </div>
        `;
        document.getElementById("talks-clear-btn")?.addEventListener("click", () => {
          state.talksFilter.query = "";
          state.talksFilter.types = [];
          state.talksFilter.tracks = [];
          searchInput.value = "";
          typeBtns.forEach(b => b.setAttribute("aria-pressed", "false"));
          trackBtns.forEach(b => b.setAttribute("aria-pressed", "false"));
          renderTable();
        });
        return;
      }

      const triSvg = (activeCol: string) => {
        if (state.talksFilter.sortCol !== activeCol) return "";
        return state.talksFilter.sortDir === "asc" ? iconSvg("caretUp", 13) : iconSvg("caretDown", 13);
      };

      wrapEl.innerHTML = `
        <table class="data-table responsive-table talks-table">
          <caption class="t-micro">Sessions catalogue</caption>
          <thead>
            <tr>
              <th class="t-micro"><button type="button" class="sort-btn t-micro" data-sort="id">ID ${triSvg("id")}</button></th>
              <th class="t-micro"><button type="button" class="sort-btn t-micro" data-sort="title">Title ${triSvg("title")}</button></th>
              <th class="t-micro col-speakers">Speakers</th>
              <th class="t-micro">Track</th>
              <th class="t-micro">Type</th>
              <th class="t-micro"><button type="button" class="sort-btn t-micro" data-sort="day">Day / Time ${triSvg("day")}</button></th>
              <th class="t-micro">Room</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map(s => {
                const d = dayById(s.day);
                const r = roomById(s.room);
                const tr = trackById(s.track);
                const isOpen = state.talksFilter.openId === s.id;
                const spks = s.speakers
                  .map(id => `<a class="u-anim" href="#/speakers/${esc(id)}">${highlightText(speakerById(id).name, state.talksFilter.query)}</a>`)
                  .join(", ");
                const added = state.agenda.includes(s.id);
                return `
                  <tr class="talk-row" id="talk-row-${esc(s.id)}">
                    <td data-label="ID" class="t-small tnum">${esc(s.id)}</td>
                    <td data-label="Title" class="t-small fw-600">
                      <button type="button" class="btn-text t-small fw-600 u-anim" data-disc="${esc(s.id)}" aria-expanded="${isOpen ? "true" : "false"}" aria-controls="expand-${esc(s.id)}">${highlightText(s.title, state.talksFilter.query)}</button>
                    </td>
                    <td data-label="Speakers" class="t-small col-speakers">${spks}</td>
                    <td data-label="Track" class="t-small"><span class="track-label"><span class="track-swatch-sq track-swatch-${esc(s.track)}"></span>${esc(tr.label)}</span></td>
                    <td data-label="Type" class="t-small">${esc(s.type)}</td>
                    <td data-label="Day / Time" class="t-small tnum">${esc(d.shortLabel)} · ${fmtTime(s.start)}–${fmtTime(s.end)}</td>
                    <td data-label="Room" class="t-small">${esc(r.name)}</td>
                  </tr>
                  ${
                    isOpen
                      ? `
                    <tr class="talk-expand-row" id="expand-${esc(s.id)}">
                      <td colspan="7">
                        <p class="t-body">${highlightText(s.abstract, state.talksFilter.query)}</p>
                        <div style="margin-top:16px;display:flex;flex-wrap:wrap;gap:16px;align-items:center;">
                          <span class="t-micro">Speakers: ${spks}</span>
                          <button type="button" class="chip-toggle" data-ag="${esc(s.id)}" aria-pressed="${added ? "true" : "false"}">${added ? "In agenda" : "Add to agenda"}</button>
                        </div>
                      </td>
                    </tr>
                  `
                      : ""
                  }
                `;
              })
              .join("")}
          </tbody>
        </table>
      `;

      wrapEl.querySelectorAll<HTMLElement>("[data-sort]").forEach(btn => {
        btn.addEventListener("click", () => {
          const c = btn.dataset.sort as AppState["talksFilter"]["sortCol"];
          if (state.talksFilter.sortCol === c) {
            state.talksFilter.sortDir = state.talksFilter.sortDir === "asc" ? "desc" : "asc";
          } else {
            state.talksFilter.sortCol = c;
            state.talksFilter.sortDir = "asc";
          }
          renderTable();
        });
      });

      wrapEl.querySelectorAll<HTMLElement>("[data-disc]").forEach(btn => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.disc || "";
          state.talksFilter.openId = state.talksFilter.openId === id ? null : id;
          renderTable();
          const newBtn = wrapEl.querySelector<HTMLElement>(`[data-disc="${id}"]`);
          if (newBtn) newBtn.focus();
        });
      });

      wrapEl.querySelectorAll<HTMLElement>("[data-ag]").forEach(btn => {
        btn.addEventListener("click", () => {
          toggleAgenda(btn.dataset.ag || "");
          renderTable();
        });
      });
    }

    searchInput.addEventListener("input", () => {
      state.talksFilter.query = searchInput.value;
      renderTable();
    });

    typeBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const tp = btn.dataset.type as Session["type"];
        const i = state.talksFilter.types.indexOf(tp);
        if (i === -1) state.talksFilter.types.push(tp);
        else state.talksFilter.types.splice(i, 1);
        btn.setAttribute("aria-pressed", i === -1 ? "true" : "false");
        renderTable();
      });
    });

    trackBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.track as Track["id"];
        const i = state.talksFilter.tracks.indexOf(tid);
        if (i === -1) state.talksFilter.tracks.push(tid);
        else state.talksFilter.tracks.splice(i, 1);
        btn.setAttribute("aria-pressed", i === -1 ? "true" : "false");
        renderTable();
      });
    });

    renderTable();

    if (sessionId) {
      const targetRow = document.getElementById(`talk-row-${sessionId}`);
      if (targetRow) {
        window.requestAnimationFrame(() => {
          const top = targetRow.getBoundingClientRect().top + window.scrollY - 120;
          window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
        });
      }
    }
  }

  // Venue Route
  function renderVenue(main: HTMLElement): void {
    document.title = "Venue" + DATA.copy.siteTitleSuffix;
    main.innerHTML = `
      <section class="sub-sec" data-surface="primary">
        <div class="container">
          <div class="sec-head" style="margin-bottom:24px;">
            <div class="sec-kicker">${iconSvg("mapPin", 15)}<span>Venue</span></div>
            <div>
              <h1 class="t-h1" tabindex="-1">${esc(DATA.copy.venueTitle)}</h1>
              <p class="t-body" style="margin-top:14px;">${esc(DATA.copy.venueLead)}</p>
            </div>
          </div>

          <div class="venue-grid">
            <figure class="venue-plan-card">
              <svg class="venue-svg" id="venue-plan-svg" viewBox="0 0 40 24" role="img" aria-label="Floor plan of Chaktomuk Hall"></svg>
              <figcaption class="t-micro t-muted" style="margin-top:12px;">Fig. 2 — Chaktomuk Hall schematic floor plan. Select a room to inspect seating and accessibility.</figcaption>
            </figure>

            <div>
              <div class="venue-room-list" id="venue-room-list">
                ${DATA.rooms
                  .map(r => {
                    const sub = r.nickname !== "—" ? ` — ${r.nickname}` : "";
                    const seatsTxt = r.seats !== "—" ? `, ${r.seats} seats` : "";
                    return `<button type="button" class="venue-room-btn t-small" data-room="${esc(r.id)}" aria-pressed="${state.selectedRoom === r.id ? "true" : "false"}">
                      <span>${esc(r.name)}${esc(sub)}${esc(seatsTxt)}</span>
                      <span class="t-micro tnum">L${r.level}</span>
                    </button>`;
                  })
                  .join("")}
              </div>
              <div class="venue-details" id="venue-details" aria-live="polite"></div>
            </div>
          </div>

          <div class="venue-info-cols">
            <div class="about-card">
              <div class="about-card-body">
                <h2 class="t-lead">Getting there</h2>
                <p class="t-body" style="margin-top:12px;">${esc(DATA.copy.venueGettingThere)}</p>
              </div>
            </div>
            <div class="about-card">
              <div class="about-card-body">
                <h2 class="t-lead">Accessibility & Facilities</h2>
                <ul class="access-list t-body">
                  ${DATA.copy.venueAccess.map(item => `<li>${esc(item)}</li>`).join("")}
                </ul>
              </div>
            </div>
          </div>

          <div class="venue-photo-strip">
            <h2 class="t-lead">Surrounding District — Classic Urban Phnom Penh</h2>
            <p class="t-body" style="margin-top:8px;">Steps from Sisowath Quay, historic riverfront shophouses, and landmark New Khmer modernist architecture.</p>
            <div class="venue-photo-grid">
              ${[MEDIA_ASSETS.phnomPenhBoulevard, MEDIA_ASSETS.phnomPenhModernist, MEDIA_ASSETS.phnomPenhStreet]
                .map(
                  m => `
                <figure class="media-frame-card">
                  <div class="media-img-wrap ratio-4-3">
                    <img class="media-img" src="${esc(m.src)}" alt="${esc(m.alt)}" loading="lazy" referrerpolicy="no-referrer" />
                  </div>
                  <figcaption class="media-card-cap">
                    <div class="media-card-meta"><span>${esc(m.locationOrDomain)}</span></div>
                    <p class="media-card-title">${esc(m.title)}</p>
                    <p class="media-card-desc">${esc(m.caption)}</p>
                  </figcaption>
                </figure>
              `
                )
                .join("")}
            </div>
          </div>
        </div>
      </section>
    `;

    const svgEl = document.getElementById("venue-plan-svg") as unknown as SVGSVGElement;
    const listBtns = Array.from(document.querySelectorAll<HTMLElement>("#venue-room-list .venue-room-btn"));
    const detailsEl = document.getElementById("venue-details") as HTMLElement;

    function updatePlan(activeId: string): void {
      state.selectedRoom = activeId;
      const tc = themeColors();
      const roomShapes = DATA.venuePlan
        .map(rp => {
          const isSel = rp.id === activeId;
          const fill = isSel ? rp.fill : tc.elevated;
          const textCol = isSel ? rp.text : tc.ink;
          const rm = roomById(rp.id);
          const aria = `${rm.name}, level ${rm.level}, ${rm.seats} seats`;
          const chipMarkup = rp.chip
            ? `<rect x="${rp.x + rp.w - 3.2}" y="${rp.y + 0.5}" width="2.7" height="1.6" rx="0.3" fill="${tc.surface}" stroke="${tc.border}" stroke-width="0.2"/><text x="${rp.x + rp.w - 1.85}" y="${rp.y + 1.6}" text-anchor="middle" font-size="0.9" font-weight="600" fill="${tc.ink}">${rp.chip}</text>`
            : "";
          return `<g class="venue-room-shape" data-room="${esc(rp.id)}" tabindex="0" role="button" aria-label="${esc(aria)}">
            <rect x="${rp.x}" y="${rp.y}" width="${rp.w}" height="${rp.h}" rx="0.5" fill="${fill}" stroke="${tc.border}" stroke-width="0.3"/>
            <text x="${rp.x + 1}" y="${rp.y + 1.9}" font-size="0.95" font-weight="700" fill="${textCol}">${esc(rp.label)}</text>
            ${chipMarkup}
          </g>`;
        })
        .join("");

      svgEl.innerHTML = `
        <rect x="0" y="0" width="40" height="24" rx="0.6" fill="${tc.canvas}"/>
        ${roomShapes}
      `;

      svgEl.querySelectorAll<HTMLElement>(".venue-room-shape").forEach(g => {
        const rid = g.dataset.room || "hall-a";
        g.addEventListener("mouseenter", () => updatePlan(rid));
        g.addEventListener("click", () => updatePlan(rid));
        g.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            updatePlan(rid);
          }
        });
      });

      listBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.room === activeId ? "true" : "false"));

      const rm = roomById(activeId);
      detailsEl.innerHTML = `
        <h2 class="t-lead">${esc(rm.name)}${rm.nickname !== "—" ? ` — ${esc(rm.nickname)}` : ""}</h2>
        <p class="t-micro tnum t-accent" style="margin-top:6px;">Level ${rm.level} · Capacity: ${esc(rm.seats)}</p>
        <ul class="access-list t-small" style="margin-top:12px;">
          ${rm.features.map(f => `<li>${esc(f)}</li>`).join("")}
        </ul>
      `;
    }

    listBtns.forEach(btn => {
      const rid = btn.dataset.room || "hall-a";
      btn.addEventListener("mouseenter", () => updatePlan(rid));
      btn.addEventListener("click", () => updatePlan(rid));
    });

    const onTheme = () => updatePlan(state.selectedRoom || "hall-a");
    window.addEventListener("cia:themechange", onTheme);
    state.routeCleanup.push(() => window.removeEventListener("cia:themechange", onTheme));

    updatePlan(state.selectedRoom || "hall-a");
  }

  // Passes Route
  function renderTickets(main: HTMLElement): void {
    document.title = "Passes" + DATA.copy.siteTitleSuffix;
    const totalLeft = DATA.tickets.reduce((a, t) => a + t.left, 0);

    main.innerHTML = `
      <section class="sub-sec" data-surface="primary">
        <div class="container">
          <div class="sec-head" style="margin-bottom:24px;">
            <div class="sec-kicker">${iconSvg("ticket", 15)}<span>Passes</span></div>
            <div>
              <h1 class="t-h1" tabindex="-1">Conference Passes</h1>
              <p class="t-body tnum" style="margin-top:14px;">${totalLeft} passes remaining out of ${DATA.meta.capacity}.</p>
            </div>
          </div>

          <div id="tickets-capacity-wrap"></div>

          <div class="tier-list" id="tickets-tier-list">
            ${DATA.tickets
              .map(t => {
                const qty = state.ticketQty[t.id] || 0;
                const maxQ = Math.min(4, t.left);
                const atMin = qty <= 0;
                const atMax = qty >= maxQ;
                return `<div class="tier-row" data-tier="${esc(t.id)}">
                  <div>
                    <h2 class="t-lead">${esc(t.name)}</h2>
                    <p class="t-micro tnum t-accent" style="margin-top:4px;">${t.left} remaining</p>
                    ${
                      t.id === "day"
                        ? `
                      <div class="day-select-wrap">
                        <label class="t-micro" for="day-pass-select">Day</label>
                        <select class="select-input t-small" id="day-pass-select">
                          <option value="">Choose a day</option>
                          ${DATA.days.map(d => `<option value="${esc(d.id)}"${state.ticketDay === d.id ? " selected" : ""}>${esc(d.label)}</option>`).join("")}
                        </select>
                        <span class="error-inline" id="day-pass-error" ${state.ticketError ? "" : "hidden"}>Choose a day for your day pass</span>
                      </div>
                    `
                        : ""
                    }
                  </div>
                  <div class="t-small t-muted">${esc(t.includes)}</div>
                  <div class="t-lead tnum">$${t.price}</div>
                  <div>
                    <div class="stepper">
                      <button type="button" class="btn-stepper" data-step="-1" data-tid="${esc(t.id)}" aria-label="Decrease ${esc(t.name)} quantity" ${atMin ? 'aria-disabled="true"' : ""}>
                        ${atMin ? svgStrike() : ""}
                        ${iconSvg("minus", 16)}
                      </button>
                      <output class="stepper-val t-lead tnum" aria-label="${esc(t.name)} quantity">${qty}</output>
                      <button type="button" class="btn-stepper" data-step="1" data-tid="${esc(t.id)}" aria-label="Increase ${esc(t.name)} quantity" ${atMax ? 'aria-disabled="true"' : ""}>
                        ${atMax ? svgStrike() : ""}
                        ${iconSvg("plus", 16)}
                      </button>
                    </div>
                  </div>
                </div>`;
              })
              .join("")}
          </div>

          <div class="passes-total-row">
            <div>
              <p class="t-micro t-muted">Estimated Total</p>
              <p class="t-h2 tnum" id="tickets-total" aria-live="polite">$0</p>
            </div>
            <button type="button" class="btn-primary" id="reserve-btn" aria-disabled="true">
              <span class="btn-inner">${iconSvg("ticket", 16)}<span>Reserve Passes (Preview)</span></span>
            </button>
          </div>

          <div class="faq-sec" id="faq">
            <div class="sec-head" style="margin-bottom:20px;">
              <div class="sec-kicker">${iconSvg("info", 15)}<span>FAQ</span></div>
              <h2 class="t-h2">Frequently Asked Questions</h2>
            </div>
            <div class="faq-list">
              ${DATA.faq
                .map(
                  item => `
                <details class="faq-item">
                  <summary class="faq-summary t-lead">
                    <span>${esc(item.q)}</span>
                    <span class="faq-icon-plus">${iconSvg("plus", 18)}</span>
                    <span class="faq-icon-minus">${iconSvg("minus", 18)}</span>
                  </summary>
                  <p class="faq-answer t-body">${esc(item.a)}</p>
                </details>
              `
                )
                .join("")}
            </div>
          </div>

          <dialog class="cia-dialog" id="reserve-dialog" aria-labelledby="dlg-title">
            <h2 class="t-h2" id="dlg-title">Pass Reservation Preview</h2>
            <p class="t-body" id="dlg-body" style="margin-top:14px;"></p>
            <div style="margin-top:24px;">
              <button type="button" class="btn-primary btn-sm" id="dlg-close"><span>Close</span></button>
            </div>
          </dialog>
        </div>
      </section>
    `;

    const capCtrl = buildCapacityGrid(document.getElementById("tickets-capacity-wrap") as HTMLElement, {
      withSelection: true,
      instant: true
    });
    const totalEl = document.getElementById("tickets-total") as HTMLElement;
    const reserveBtn = document.getElementById("reserve-btn") as HTMLButtonElement;
    const daySelect = document.getElementById("day-pass-select") as HTMLSelectElement;
    const dayErr = document.getElementById("day-pass-error") as HTMLElement;
    const dialog = document.getElementById("reserve-dialog") as HTMLDialogElement;
    const dlgBody = document.getElementById("dlg-body") as HTMLElement;
    const dlgClose = document.getElementById("dlg-close") as HTMLButtonElement;

    function refreshTotals(): void {
      let totalCost = 0;
      let totalQty = 0;
      DATA.tickets.forEach(t => {
        const q = state.ticketQty[t.id] || 0;
        totalQty += q;
        totalCost += q * t.price;
        const row = document.querySelector(`.tier-row[data-tier="${t.id}"]`);
        if (row) {
          const out = row.querySelector(".stepper-val");
          if (out) out.textContent = String(q);
          const dec = row.querySelector('[data-step="-1"]');
          const inc = row.querySelector('[data-step="1"]');
          const maxQ = Math.min(4, t.left);
          const setDis = (btn: Element | null, dis: boolean) => {
            if (!btn) return;
            btn.setAttribute("aria-disabled", dis ? "true" : "false");
            const existing = btn.querySelector(".btn-strike");
            if (dis && !existing) btn.insertAdjacentHTML("afterbegin", svgStrike());
            if (!dis && existing) existing.remove();
          };
          setDis(dec, q <= 0);
          setDis(inc, q >= maxQ);
        }
      });

      totalEl.textContent = `$${totalCost}`;
      capCtrl.setSelected(totalQty);
      reserveBtn.setAttribute("aria-disabled", totalQty === 0 ? "true" : "false");
    }

    document.getElementById("tickets-tier-list")?.addEventListener("click", e => {
      const btn = (e.target as HTMLElement).closest(".btn-stepper") as HTMLButtonElement | null;
      if (!btn || btn.getAttribute("aria-disabled") === "true") return;
      const tid = btn.dataset.tid || "";
      const delta = Number(btn.dataset.step);
      const tier = DATA.tickets.find(t => t.id === tid);
      if (!tier) return;
      const maxQ = Math.min(4, tier.left);
      const cur = state.ticketQty[tid] || 0;
      const next = Math.max(0, Math.min(maxQ, cur + delta));
      state.ticketQty[tid] = next;
      if (tid === "day" && next === 0) {
        state.ticketError = false;
        dayErr.hidden = true;
        daySelect.removeAttribute("aria-invalid");
      }
      refreshTotals();
    });

    daySelect?.addEventListener("change", () => {
      state.ticketDay = daySelect.value;
      if (state.ticketDay) {
        state.ticketError = false;
        dayErr.hidden = true;
        daySelect.removeAttribute("aria-invalid");
      }
    });

    reserveBtn.addEventListener("click", () => {
      if (reserveBtn.getAttribute("aria-disabled") === "true") return;
      if ((state.ticketQty.day || 0) > 0 && !state.ticketDay) {
        state.ticketError = true;
        dayErr.hidden = false;
        daySelect.setAttribute("aria-invalid", "true");
        daySelect.focus();
        return;
      }
      const parts: string[] = [];
      DATA.tickets.forEach(t => {
        const q = state.ticketQty[t.id] || 0;
        if (q > 0) {
          let s = `${q} × ${t.name}`;
          if (t.id === "day" && state.ticketDay) {
            s += ` (${dayById(state.ticketDay).label})`;
          }
          parts.push(s);
        }
      });
      dlgBody.textContent = `Collaborative Intelligence Architecture (CIA / AAI) is an interactive showcase, so no payment was charged. Selected passes: ${parts.join(", ")}.`;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      dlgClose.focus();
    });

    dlgClose.addEventListener("click", () => {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      reserveBtn.focus();
    });

    refreshTotals();
  }

  // Pass Studio Route (#/badge) — Vector Neural Emblem & Pass Configurator
  function renderBadge(main: HTMLElement): void {
    document.title = "Pass Studio" + DATA.copy.siteTitleSuffix;
    main.innerHTML = `
      <section class="sub-sec" data-surface="navy-deep">
        <div class="container">
          <div class="sec-head" style="margin-bottom:24px;">
            <div class="sec-kicker">${iconSvg("sliders", 15)}<span>Pass Studio</span></div>
            <div>
              <h1 class="t-h1" tabindex="-1" style="color:#F1F5FB;">${esc(DATA.copy.badgeTitle)}</h1>
              <p class="t-body" style="margin-top:14px;">${esc(DATA.copy.badgeLead)}</p>
            </div>
          </div>

          <div class="badge-layout">
            <div class="studio-controls-card">
              <div>
                <span class="t-micro studio-section-label">1. Track Motif</span>
                <div class="studio-motif-grid" id="pass-motif-group">
                  ${DATA.tracks
                    .map(
                      t => `
                    <button type="button" class="chip-toggle" data-motif="${esc(t.id)}" aria-pressed="${state.pass.motif === t.id ? "true" : "false"}">
                      <span class="track-swatch-sq track-swatch-${esc(t.id)}"></span>
                      <span>${esc(t.label)}</span>
                    </button>
                  `
                    )
                    .join("")}
                </div>
              </div>

              <div>
                <div class="scrubber-head">
                  <label class="t-micro" for="pass-density-range" style="color:#F1F5FB;">2. Neural Graph Density</label>
                  <output class="t-micro tnum" id="pass-density-out" style="color:#FF7840;">${state.pass.density} nodes</output>
                </div>
                <input class="scrubber-input" type="range" id="pass-density-range" min="8" max="24" step="2" value="${state.pass.density}">
              </div>

              <div>
                <span class="t-micro studio-section-label">3. Colorway</span>
                <div class="studio-color-row" role="radiogroup" aria-label="Pass accent colorway" id="pass-palette-group">
                  ${PASS_PALETTES.map(
                    (p, idx) => `
                    <button type="button" class="palette-swatch" role="radio" aria-checked="${state.pass.paletteIdx === idx ? "true" : "false"}" aria-label="${esc(p.name)}" data-pidx="${idx}" style="background:linear-gradient(135deg, ${p.accent} 55%, ${p.secondary} 55%);"></button>
                  `
                  ).join("")}
                </div>
              </div>

              <div class="studio-two-col">
                <div class="field-group">
                  <label class="t-micro" for="pass-name-input" style="color:#F1F5FB;">Attendee Name</label>
                  <input class="text-input" type="text" id="pass-name-input" maxlength="22" value="${esc(state.pass.name)}">
                </div>
                <div class="field-group">
                  <label class="t-micro" for="pass-role-input" style="color:#F1F5FB;">Role or Team</label>
                  <input class="text-input" type="text" id="pass-role-input" maxlength="26" value="${esc(state.pass.role)}">
                </div>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:10px;">
                <button type="button" class="chip-toggle" id="pass-sym-btn" aria-pressed="${state.pass.symmetric ? "true" : "false"}">
                  ${iconSvg("network", 14)}<span>Bilateral Symmetry</span>
                </button>
                <button type="button" class="chip-toggle" id="pass-rand-btn">
                  ${iconSvg("shuffle", 14)}<span>Randomize Config</span>
                </button>
              </div>
            </div>

            <div>
              <figure>
                <svg class="badge-preview-svg" id="badge-preview" viewBox="0 0 320 480" role="img" aria-label="Conference pass preview for ${esc(state.pass.name)}"></svg>
                <figcaption class="t-micro" style="margin-top:10px;color:#9EB2D0;">Live vector preview · 320 × 480 printable SVG pass.</figcaption>
              </figure>
              <div class="badge-dl-wrap">
                <button type="button" class="btn-primary" id="badge-dl-btn">
                  <span class="btn-inner">${iconSvg("download", 16)}<span>Download SVG Pass</span></span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    const previewSvg = document.getElementById("badge-preview") as unknown as SVGSVGElement;
    const motifBtns = Array.from(document.querySelectorAll<HTMLElement>("#pass-motif-group [data-motif]"));
    const paletteBtns = Array.from(document.querySelectorAll<HTMLElement>("#pass-palette-group [data-pidx]"));
    const densityRange = document.getElementById("pass-density-range") as HTMLInputElement;
    const densityOut = document.getElementById("pass-density-out") as HTMLElement;
    const nameInput = document.getElementById("pass-name-input") as HTMLInputElement;
    const roleInput = document.getElementById("pass-role-input") as HTMLInputElement;
    const symBtn = document.getElementById("pass-sym-btn") as HTMLButtonElement;

    function savePass(): void {
      storageSet("cia_aai.pass", state.pass);
    }

    function drawPassPreview(): void {
      const pal = PASS_PALETTES[state.pass.paletteIdx] || PASS_PALETTES[0];
      const tr = trackById(state.pass.motif);
      const count = state.pass.density;
      const cx = 160;
      const cy = 194;
      const seedBase = state.pass.motif.charCodeAt(0) * 131 + count * 17 + (state.pass.symmetric ? 7 : 3);
      const rng = makeRng(seedBase);

      const pts: Array<{ x: number; y: number; r: number; col: string }> = [];
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const rad = 44 + (i % 3) * 24 + (state.pass.symmetric ? 0 : (rng() - 0.5) * 18);
        const x = cx + Math.cos(ang) * rad;
        const y = cy + Math.sin(ang) * rad;
        pts.push({
          x,
          y,
          r: i % 2 === 0 ? 4.5 : 3.2,
          col: i % 2 === 0 ? pal.accent : pal.secondary
        });
      }

      let edges = "";
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const c = pts[(i + Math.floor(count / 3)) % pts.length];
        edges += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${pal.secondary}" stroke-opacity="0.38" stroke-width="1.3"/>`;
        edges += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${c.y.toFixed(1)}" stroke="${pal.accent}" stroke-opacity="0.26" stroke-width="1.1"/>`;
        edges += `<line x1="${cx}" y1="${cy}" x2="${a.x.toFixed(1)}" y2="${a.y.toFixed(1)}" stroke="rgba(241,245,251,0.16)" stroke-width="0.9"/>`;
      }

      const nodesMarkup = pts
        .map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r}" fill="${p.col}"/>`)
        .join("");

      const attendeeName = state.pass.name.trim() || "Alex Rivera";
      const attendeeRole = state.pass.role.trim() || "ML Systems Engineer";

      previewSvg.setAttribute("aria-label", `Conference pass preview for ${attendeeName}`);
      previewSvg.innerHTML = `
        <rect x="0" y="0" width="320" height="480" fill="#070D19"/>
        <rect x="0" y="0" width="320" height="54" fill="#040811"/>
        <line x1="0" y1="54" x2="320" y2="54" stroke="rgba(148,179,224,0.2)" stroke-width="1"/>
        <text x="20" y="33" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="700" fill="#F1F5FB">CIA · AAI</text>
        <text x="300" y="33" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600" fill="${pal.accent}">${esc(tr.label.toUpperCase())}</text>

        <circle cx="${cx}" cy="${cy}" r="96" fill="none" stroke="rgba(148,179,224,0.14)" stroke-width="1"/>
        <circle cx="${cx}" cy="${cy}" r="66" fill="none" stroke="rgba(148,179,224,0.12)" stroke-width="1" stroke-dasharray="4 4"/>
        ${edges}
        ${nodesMarkup}
        <circle cx="${cx}" cy="${cy}" r="18" fill="#0C1629" stroke="${pal.accent}" stroke-width="2.2"/>
        <circle cx="${cx}" cy="${cy}" r="6" fill="${pal.secondary}"/>

        <text x="20" y="348" font-family="Plus Jakarta Sans, sans-serif" font-size="24" font-weight="700" fill="#F1F5FB">${esc(attendeeName)}</text>
        <text x="20" y="374" font-family="DM Sans, sans-serif" font-size="14" font-weight="500" fill="#9EB2D0">${esc(attendeeRole)}</text>
        <text x="20" y="408" font-family="JetBrains Mono, monospace" font-size="12" font-weight="500" fill="${pal.accent}">15–17 SEPT 2027 · CHAKTOMUK HALL PHNOM PENH</text>

        <rect x="0" y="446" width="320" height="34" fill="#040811"/>
        <rect x="0" y="446" width="160" height="5" fill="${pal.accent}"/>
        <rect x="160" y="446" width="160" height="5" fill="${pal.secondary}"/>
        <text x="20" y="468" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#9EB2D0">GRAPH NODES: ${count} · ${state.pass.symmetric ? "SYMMETRIC" : "ORGANIC"}</text>
      `;
    }

    motifBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        state.pass.motif = (btn.dataset.motif as Track["id"]) || "collab";
        motifBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.motif === state.pass.motif ? "true" : "false"));
        savePass();
        drawPassPreview();
      });
    });

    paletteBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        state.pass.paletteIdx = Number(btn.dataset.pidx || 0);
        paletteBtns.forEach(b => b.setAttribute("aria-checked", Number(b.dataset.pidx) === state.pass.paletteIdx ? "true" : "false"));
        savePass();
        drawPassPreview();
      });
    });

    densityRange.addEventListener("input", () => {
      state.pass.density = Number(densityRange.value);
      densityOut.textContent = `${state.pass.density} nodes`;
      savePass();
      drawPassPreview();
    });

    symBtn.addEventListener("click", () => {
      state.pass.symmetric = !state.pass.symmetric;
      symBtn.setAttribute("aria-pressed", state.pass.symmetric ? "true" : "false");
      savePass();
      drawPassPreview();
    });

    document.getElementById("pass-rand-btn")?.addEventListener("click", () => {
      const motifs: Track["id"][] = ["models", "collab", "agents", "safety"];
      state.pass.motif = motifs[Math.floor(Math.random() * motifs.length)];
      state.pass.paletteIdx = Math.floor(Math.random() * PASS_PALETTES.length);
      state.pass.density = 8 + Math.floor(Math.random() * 9) * 2;
      state.pass.symmetric = Math.random() > 0.35;

      motifBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.motif === state.pass.motif ? "true" : "false"));
      paletteBtns.forEach(b => b.setAttribute("aria-checked", Number(b.dataset.pidx) === state.pass.paletteIdx ? "true" : "false"));
      densityRange.value = String(state.pass.density);
      densityOut.textContent = `${state.pass.density} nodes`;
      symBtn.setAttribute("aria-pressed", state.pass.symmetric ? "true" : "false");
      savePass();
      drawPassPreview();
    });

    nameInput.addEventListener("input", () => {
      state.pass.name = nameInput.value.slice(0, 22);
      savePass();
      drawPassPreview();
    });

    roleInput.addEventListener("input", () => {
      state.pass.role = roleInput.value.slice(0, 26);
      savePass();
      drawPassPreview();
    });

    document.getElementById("badge-dl-btn")?.addEventListener("click", () => {
      const ser = new XMLSerializer();
      const clone = previewSvg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", "320");
      clone.setAttribute("height", "480");
      const svgText = `<?xml version="1.0" encoding="UTF-8"?>\n` + ser.serializeToString(clone);
      const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = "cia-aai-pass.svg";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    });

    drawPassPreview();
  }

  // 404
  function renderNotFound(main: HTMLElement): void {
    document.title = "Not found" + DATA.copy.siteTitleSuffix;
    main.innerHTML = `
      <section class="sub-sec" data-surface="primary">
        <div class="container">
          <div class="notfound-num" aria-hidden="true">404</div>
          <h1 class="t-h1" tabindex="-1">No route found at this address.</h1>
          <div style="margin-top:24px;">
            <a class="btn-primary" href="#/">
              <span class="btn-inner">${iconSvg("arrowLeft", 16)}<span>Back to overview</span></span>
            </a>
          </div>
        </div>
      </section>
    `;
  }

  let currentRouteKey: string | null = null;

  function parseRoute(hash: string): RouteMatch {
    const clean = (hash || "#/").replace(/^#/, "");
    if (clean === "" || clean === "/") return { view: "home", key: "home" };
    const parts = clean.split("/").filter(Boolean);
    if (parts[0] === "schedule" && parts.length === 1) return { view: "schedule", key: "schedule" };
    if (parts[0] === "speakers" && parts.length === 1) return { view: "speakers", key: "speakers" };
    if (parts[0] === "speakers" && parts.length === 2) return { view: "speaker", param: parts[1], key: "speaker:" + parts[1] };
    if (parts[0] === "talks" && parts.length === 1) return { view: "talks", key: "talks" };
    if (parts[0] === "talks" && parts.length === 2) return { view: "talks", param: parts[1], key: "talks:" + parts[1] };
    if (parts[0] === "venue" && parts.length === 1) return { view: "venue", key: "venue" };
    if (parts[0] === "tickets" && parts.length === 1) return { view: "tickets", key: "tickets" };
    if (parts[0] === "badge" && parts.length === 1) return { view: "badge", key: "badge" };
    return { view: "404", key: "404" };
  }

  function updateActiveNav(route: RouteMatch): void {
    const mapHref: Record<string, string> = {
      schedule: "#/schedule",
      speakers: "#/speakers",
      speaker: "#/speakers",
      talks: "#/talks",
      venue: "#/venue",
      tickets: "#/tickets",
      badge: "#/badge"
    };
    const active = mapHref[route.view] || "";
    document.querySelectorAll("#header-nav a, #menu-nav a").forEach(a => {
      if (a.getAttribute("href") === active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function mountRoute(route: RouteMatch, isInitial: boolean): void {
    const main = document.getElementById("main") as HTMLElement;
    while (state.routeCleanup.length > 0) {
      const fn = state.routeCleanup.pop();
      try {
        fn?.();
      } catch {
        // Ignore cleanup errors
      }
    }
    hideTip();

    if (route.view === "home") renderHome(main);
    else if (route.view === "schedule") renderSchedule(main);
    else if (route.view === "speakers") renderSpeakers(main);
    else if (route.view === "speaker") renderSpeakerDetail(main, route.param || "");
    else if (route.view === "talks") renderTalks(main, route.param);
    else if (route.view === "venue") renderVenue(main);
    else if (route.view === "tickets") renderTickets(main);
    else if (route.view === "badge") renderBadge(main);
    else renderNotFound(main);

    if (!isInitial && state.motionOn) {
      main.classList.remove("route-enter");
      void main.offsetWidth;
      main.classList.add("route-enter");
    }

    updateActiveNav(route);
    setupObservers();

    if (state.scrollAfterRoute) {
      const target = document.getElementById(state.scrollAfterRoute);
      state.scrollAfterRoute = null;
      if (target) target.scrollIntoView({ behavior: state.motionOn ? "smooth" : "auto" });
    } else if (!(route.view === "talks" && route.param)) {
      window.scrollTo(0, 0);
    }

    if (!isInitial) {
      const h1 = main.querySelector("h1");
      if (h1) h1.focus({ preventScroll: true });
    }
  }

  function init(): void {
    initChrome();
    const initial = parseRoute(window.location.hash);
    currentRouteKey = initial.key;
    mountRoute(initial, true);

    window.addEventListener("hashchange", () => {
      const next = parseRoute(window.location.hash);
      if (next.key === currentRouteKey) return;
      currentRouteKey = next.key;
      mountRoute(next, false);
    });
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", () => APP.init());
