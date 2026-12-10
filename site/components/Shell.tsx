import { useEffect, useRef, useState } from "react";
import type { SiteData } from "../lib/types";
import { ContactForm } from "./ContactForm";
import { inline, linkLabel, SentScreen } from "./Sections";
import logoSvg from "../assets/logo.svg?raw";

const Svg = ({ src }: { src: string }) => <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: src }} />;

/** Custom dot cursor. Only activates once a real mouse is detected (not touch). */
export function Cursor() {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".custom-cursor")!;
    const interactive = 'a, button, input, textarea, select, [role="button"]';
    let active = false;
    const move = (e: MouseEvent) => { el.style.left = `${e.clientX}px`; el.style.top = `${e.clientY}px`; };
    const over = (e: MouseEvent) => ((e.target as Element).closest?.(interactive) ? el.classList.add("hover") : el.classList.remove("hover"));
    const activate = (e: PointerEvent) => {
      if (active) return;
      active = true;
      document.body.classList.add("has-fine-pointer");
      el.style.left = `${e.clientX}px`;
      el.style.top = `${e.clientY}px`;
      document.addEventListener("mousemove", move, true);
      document.addEventListener("mouseover", over);
    };
    const deactivate = () => {
      if (!active) return;
      active = false;
      document.body.classList.remove("has-fine-pointer");
      el.classList.remove("hover");
      document.removeEventListener("mousemove", move, true);
      document.removeEventListener("mouseover", over);
    };
    // A trackpad on iPadOS reports pointerType "mouse"; a finger reports "touch".
    const ptr = (e: PointerEvent) => {
      if (e.pointerType === "mouse") activate(e);
      else if (e.type === "pointerdown" && e.pointerType === "touch") deactivate();
    };
    window.addEventListener("pointerdown", ptr, true);
    window.addEventListener("pointermove", ptr, true);
    window.addEventListener("touchstart", deactivate, true);
    return () => {
      window.removeEventListener("pointerdown", ptr, true);
      window.removeEventListener("pointermove", ptr, true);
      window.removeEventListener("touchstart", deactivate, true);
      deactivate();
    };
  }, []);
  return <div className="custom-cursor" />;
}

/** Lenis smooth scrolling on non-touch devices, wired into ScrollTrigger. */
export function useSmoothScroll(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // native scrolling for reduced-motion visitors
    let destroy = () => {};
    let cancelled = false;
    (async () => {
      const [{ default: Lenis }, { ScrollTrigger }] = await Promise.all([import("lenis"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      const lenis = new Lenis({ autoRaf: true, anchors: true, allowNestedScroll: true, naiveDimensions: true, stopInertiaOnNavigate: true });
      lenis.on("scroll", ScrollTrigger.update);
      (window as unknown as { __lenis?: unknown }).__lenis = lenis; // lib/page-motion.ts resets it on navigation
      destroy = () => { (window as unknown as { __lenis?: unknown }).__lenis = undefined; lenis.destroy(); };
    })();
    return () => {
      cancelled = true;
      destroy();
    };
  }, [enabled]);
}

/** Outline of a pill (w × h) merged metaball-style with a circle (cx, cy, cr), shifted by `pad`.
 *  Each point of the pill is pushed out along its normal until it reaches the surface of the two shapes' smooth union. */
function blobPath(w: number, h: number, cx: number, cy: number, cr: number, pad = 0) {
  const r = h / 2, straight = w - h, cap = Math.PI * r, k = 16;
  const field = (x: number, y: number) => {
    const pill = Math.hypot(x - Math.min(Math.max(x, r), w - r), y - r) - r;
    if (cr <= 0) return pill;
    const ball = Math.hypot(x - cx, y - cy) - cr;
    const m = Math.max(k - Math.abs(pill - ball), 0) / k;
    return Math.min(pill, ball) - (m * m * k) / 4;
  };
  const total = 2 * (straight + cap), n = Math.ceil(total / 3);
  let d = "";
  for (let i = 0; i < n; i++) {
    let s = (i / n) * total;
    let x: number, y: number, nx: number, ny: number;
    if (s < straight) { x = r + s; y = 0; nx = 0; ny = -1; }
    else if ((s -= straight) < cap) { const a = s / r - Math.PI / 2; nx = Math.cos(a); ny = Math.sin(a); x = w - r + r * nx; y = r + r * ny; }
    else if ((s -= cap) < straight) { x = w - r - s; y = h; nx = 0; ny = 1; }
    else { const a = (s - straight) / r + Math.PI / 2; nx = Math.cos(a); ny = Math.sin(a); x = r + r * nx; y = r + r * ny; }
    for (let step = 0; step < 24; step++) {
      const inside = -field(x, y);
      if (inside < 0.05) break;
      x += nx * inside;
      y += ny * inside;
    }
    d += `${i ? "L" : "M"}${(x + pad).toFixed(2)} ${(y + pad).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** How far the blur layer reaches beyond the pill, so it can follow the bulge (matches .nav__blur in site.css). */
const BLUR_PAD = 64;

/** The pill's outline and blur, shaped as a metaball: a circle around the cursor dot melts into the pill. */
function NavSkin() {
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const nav = svg.current!.parentElement!;
    const blur = nav.previousElementSibling as HTMLElement;
    const path = svg.current!.querySelector("path")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const at = { x: 0, y: 0 };
    let r = 0, to = 0, v = 0, frame = 0;
    const draw = () => {
      const w = nav.offsetWidth, h = nav.offsetHeight;
      path.setAttribute("d", blobPath(w, h, at.x, at.y, r));
      blur.style.clipPath = `path("${blobPath(w, h, at.x, at.y, r, BLUR_PAD)}")`;
    };
    // only the size is sprung: the position stays locked to the cursor, so the rim around the dot stays even
    const tick = () => {
      v = (v + (to - r) * 0.18) * 0.68;
      r = still ? to : r + v;
      draw();
      frame = Math.abs(to - r) > 0.05 || Math.abs(v) > 0.05 ? requestAnimationFrame(tick) : 0;
    };
    const run = () => { frame ||= requestAnimationFrame(tick); };
    const release = () => { if (to) { to = 0; run(); } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !nav.classList.contains("nav--scrolled")) return release();
      const box = nav.getBoundingClientRect(), w = nav.offsetWidth, h = nav.offsetHeight;
      const scale = box.width / w;
      const x = (e.clientX - box.left) / scale, y = (e.clientY - box.top) / scale, half = h / 2;
      // 1.2 × the radius of the cursor dot (.custom-cursor: 16px, 48px over anything clickable), in the pill's own units
      const over = (e.target as Element).closest?.('a, button, input, textarea, select, [role="button"]');
      const size = (1.2 * (over ? 24 : 8)) / scale;
      // the circle holds on while the cursor is near the pill, then lets go
      if (Math.hypot(x - Math.min(Math.max(x, half), w - half), y - half) - half > size * 0.6 + 4) return release();
      at.x = x;
      at.y = y;
      to = size;
      run();
    };
    const resize = new ResizeObserver(draw);
    resize.observe(nav);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", release, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", release);
      document.documentElement.removeEventListener("pointerleave", release);
    };
  }, []);
  return <svg ref={svg} className="nav__skin" aria-hidden="true"><path /></svg>;
}

/** The floating pill: work · play · logo · info · talk. At the top of a page only the logo shows; the pill appears on scroll.
 *  `work` and `info` are anchors on Home, `talk` opens the contact panel. */
export function Nav({ current = "", site }: { current?: string; site?: SiteData }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight * 0.03);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { setOpen(false); setMenu(false); }, [current]);
  const link = (href: string, label: string, page?: string) => (
    <a className="nav__link" href={href} aria-current={current && current === page ? "page" : undefined}>{label}</a>
  );
  return (
    <>
      {/* the blur is a layer of its own: inside the blended nav it could not see the page */}
      <div className={`nav__blur ${scrolled ? "nav__blur--on" : ""}`} aria-hidden="true" />
      <nav className={`nav ${scrolled ? "nav--scrolled" : ""}`} aria-label="Main">
        <NavSkin />
        {link("/#work", "work")}
        {link("/playground", "play", "/playground")}
        <a className="nav__logo" href="/" aria-label="mim.studio, home"><Svg src={logoSvg} /></a>
        {link("/#info", "info")}
        {site ? <button type="button" className="nav__link" aria-haspopup="dialog" onClick={() => setOpen(true)}>talk</button> : link("/#contact", "talk")}
      </nav>
      {/* phones: a menu tab in the bottom-right corner instead of the pill */}
      <div className="menu">
        {menu && (
          <nav className="menu__panel" id="menu" aria-label="Menu" onClick={() => setMenu(false)}>
            <a href="/#work">work</a>
            {site ? <button type="button" onClick={() => setOpen(true)}>contact</button> : <a href="/#contact">contact</a>}
            <a href="/#info">about</a>
          </nav>
        )}
        <button type="button" className="menu__button" aria-label="Menu" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)} />
      </div>
      {open && site && <ContactOverlay site={site} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Full-screen contact panel over the blurred page. */
function ContactOverlay({ site, onClose }: { site: SiteData; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  const { contact } = site;
  const [sent, setSent] = useState(false);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const behind = [...document.querySelectorAll<HTMLElement>(".content, .footer, .nav, .nav__blur, .menu")];
    const lenis = (window as unknown as { __lenis?: { stop(): void; start(): void } }).__lenis;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    behind.forEach((el) => (el.inert = true));
    document.documentElement.style.overflow = "hidden";
    lenis?.stop();
    close.current?.focus();
    window.addEventListener("keydown", key);
    return () => {
      behind.forEach((el) => (el.inert = false));
      document.documentElement.style.overflow = "";
      lenis?.start();
      window.removeEventListener("keydown", key);
      back?.focus();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Contact" data-lenis-prevent>
      <div className="overlay__bar">
        <span className="overlay__logo"><Svg src={logoSvg} /></span>
        <button ref={close} type="button" className="overlay__close" aria-label="Close" onClick={onClose} />
      </div>
      {sent ? <SentScreen height={0} onAgain={() => setSent(false)} /> : (
      <div className="footer__grid">
        <div className="footer__col">
          <div className="footer__top">
            <h2 className="footer__heading">{inline(contact.overlayHeading ?? contact.heading)}</h2>
            <p className="footer__address">{contact.address.split("\n").map((l, i) => <span key={i}>{i ? <br /> : null}{l}</span>)}</p>
          </div>
          <div className="footer__links">
            {contact.links.map((l) => <a key={l.href} href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">{linkLabel(l.label)}</a>)}
          </div>
        </div>
        <ContactForm onSent={() => setSent(true)} />
      </div>
      )}
    </div>
  );
}
