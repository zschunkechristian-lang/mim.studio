import { useEffect } from "react";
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

/** The floating pill: work · play · logo · info · talk. `work` and `info` are anchors on Home, `talk` is the contact block. */
export function Nav({ current = "" }: { current?: string }) {
  const link = (href: string, label: string, page?: string) => (
    <a className="nav__link" href={href} aria-current={current && current === page ? "page" : undefined}>{label}</a>
  );
  return (
    <nav className="nav" aria-label="Main">
      {link("/#work", "work")}
      {link("/playground", "play", "/playground")}
      <a className="nav__logo" href="/" aria-label="mim.studio, home"><Svg src={logoSvg} /></a>
      {link("/#info", "info")}
      {link("#contact", "talk")}
    </nav>
  );
}
