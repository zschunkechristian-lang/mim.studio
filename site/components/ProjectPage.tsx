import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Project, SiteData } from "../lib/types";
import { initMotion } from "../lib/motion";
import { watchFit } from "../lib/fit";
import { runFly } from "../lib/fly";
import { Cursor, Nav, useSmoothScroll } from "./Shell";
import { ContactView, ExploreView, SectionView, TileRow } from "./Sections";
import type { Mode } from "../editor/Editor";
import "../styles/fonts.css";
import "../styles/site.css";

// The editor exists in the dev server and in the edit build (`npm run build:edit`, see docs/remote-editing.md).
// `__EDITOR__` is a build-time constant (vite.config.ts), so in the public build this whole branch
// and the editor module are removed from the bundle.
const Editor = __EDITOR__ ? lazy(() => import("../editor/Editor")) : null;

export function ProjectPage({ project: loaded, site: loadedSite, current }: { project: Project; site: SiteData; current?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [project, setProject] = useState(loaded);
  const [mode, setMode] = useState<Mode>("off");
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [closingSlot, setClosingSlot] = useState<HTMLElement | null>(null);
  const [tilesSlot, setTilesSlot] = useState<HTMLElement | null>(null);
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  const [site, setSite] = useState(loadedSite);
  const editing = mode === "edit";

  // `?edit` in the URL opens the editor straight away (client-side only, so SSR stays plain)
  useEffect(() => {
    if (__EDITOR__ && new URLSearchParams(location.search).has("edit")) setMode("edit");
  }, []);
  // new data from outside: navigating to another page, a save, or an edit made outside the editor.
  // Adopted while rendering (not in an effect) so the new page never shows one frame of the old one.
  const [seen, setSeen] = useState({ loaded, loadedSite });
  if (seen.loaded !== loaded || seen.loadedSite !== loadedSite) {
    setSeen({ loaded, loadedSite });
    setProject(loaded);
    setSite(loadedSite);
  }

  // arriving from a project tile: the hero clip flies from the tile into the header (lib/fly.ts)
  useEffect(() => { if (root.current && !editing) runFly(root.current); }, [project.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  useSmoothScroll(!editing);
  useEffect(() => (root.current && !editing ? initMotion(root.current) : undefined), [project.slug, editing]);
  const home = project.slug === "home";
  // the hero credit line shrinks to fit, but never below 11px
  useEffect(() => {
    if (!root.current) return;
    const stops = [
      watchFit(root.current, ".hero__credit", { min: 11 }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [project, mode, slot]);

  return (
    <body>
      <div ref={root}>
      {!editing && <Cursor />}
      <div className="frame">
        <Nav current={current} site={site} />
        <main className="content" key={project.slug}>
          {/* pages without a hero (Home, Playground) still need one h1 */}
          {!project.sections.some((s) => s.type === "hero") && <h1 className="sr-only">{project.title ?? project.slug}</h1>}
          {/* edit mode: the editor draws the sections itself (same SectionView, plus controls) into this slot */}
          {editing ? <div ref={setSlot} style={{ display: "contents" }} /> : project.sections.map((s) => <SectionView key={s.id} section={s} slug={project.slug} />)}
          {/* Home: grid, then contact. Everywhere else: contact, then "explore more projects" and the grid. */}
          {!home && (editing ? <div ref={setFooterSlot} style={{ display: "contents" }} /> : <ContactView site={site} />)}
          {!home && (editing ? <div ref={setClosingSlot} style={{ display: "contents" }} /> : <ExploreView site={site} />)}
          <div id="work" className="work">
            {editing ? <div ref={setTilesSlot} style={{ display: "contents" }} /> : site.projectGrid.map((row, i) => <TileRow key={i} row={row} />)}
          </div>
        </main>
      </div>
      {home && (editing ? <div ref={setFooterSlot} style={{ display: "contents" }} /> : <ContactView site={site} />)}
      {__EDITOR__ && mode === "off" && (
        <button
          onClick={() => setMode("edit")}
          style={{ position: "fixed", right: 16, bottom: 16, zIndex: 100000, font: "600 12px -apple-system, sans-serif", color: "#f2f2f2", background: "#161616", border: "1px solid #333", borderRadius: 999, padding: "8px 14px", cursor: "pointer", opacity: 0.55 }}
        >
          Edit
        </button>
      )}
      {Editor && mode !== "off" && (
        <Suspense fallback={null}>
          <Editor project={project} site={site} onChange={setProject} onSiteChange={setSite} mode={mode} setMode={setMode} slots={editing ? { sections: slot, closing: closingSlot, tiles: tilesSlot, footer: footerSlot } : null} />
        </Suspense>
      )}
      </div>
    </body>
  );
}
