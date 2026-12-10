import { Fragment, type ComponentType, type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import type { Cell, Section, SiteData, Tile } from "../lib/types";
import { MediaView } from "./Media";
import { Player } from "./Player";
import { Carousel } from "./Carousel";
import { ContactForm } from "./ContactForm";

/** `**bold**` and line breaks in content strings. */
export function inline(text: string): ReactNode {
  return text.split("\n").flatMap((line, i) => {
    const parts = line.split(/\*\*(.+?)\*\*/g).map((p, j) => (j % 2 ? <b key={`${i}-${j}`}>{p}</b> : p));
    return i ? [<br key={`br${i}`} />, ...parts] : parts;
  });
}

const vars = (o: Record<string, string | number>) => o as CSSProperties;

/** Props of the editor's text field (implemented in editor/, passed in through `SectionEdit`). */
export type TextProps = {
  as?: "h1" | "h2" | "p" | "div" | "span" | "dt" | "dd" | "em";
  className?: string;
  value: string;
  onChange: (v: string) => void;
  /** "rich": `**bold**` + line breaks like inline(); "plain": text only */
  format: "rich" | "plain";
  multiline?: boolean;
  placeholder: string;
  /** Enter in a paragraph list: split / remove */
  onEnter?: (caret: number) => void;
  onBackspaceEmpty?: () => void;
};

/**
 * Hooks the dev editor passes in so sections can be edited in place. It is never set in
 * the site itself (off / preview), where SectionView renders exactly as before.
 */
export type SectionEdit = {
  Text: ComponentType<TextProps>;
  update: (next: Section, coalesceKey?: string) => void;
  /** controls drawn inside a row cell */
  cell: (section: Section, index: number) => ReactNode;
  /** placeholder drawn instead of a section that has no media yet (film, carousel) */
  empty: (section: Section, label: string) => ReactNode;
  /** click-to-choose overlay for a section's single media slot (hero, feature) */
  mediaSlot: (section: Section) => ReactNode;
  /** small add/remove controls for the credits table */
  creditControls: (section: Section, index: number) => ReactNode;
  addCredit: (section: Section) => ReactNode;
};

/** Hooks for editing the shared site data (project grid, contact block) in place; dev editor only. */
export type SiteEdit = {
  Text: ComponentType<TextProps>;
  update: (next: SiteData, key?: string) => void;
  /** controls drawn inside a tile */
  tile: (row: number, index: number) => ReactNode;
  /** controls for one contact link / adding a link */
  link: (index: number) => ReactNode;
  addLink: () => ReactNode;
};

function CellView({ cell, hover, children, onText, Text: T }: { cell: Cell; hover?: boolean; children?: ReactNode; onText?: (v: string) => void; Text?: ComponentType<TextProps> }) {
  const style = vars({ "--span": cell.span, ...(cell.position ? { "--pos": cell.position } : {}) });
  if (cell.text !== undefined)
    return (
      <div className="cell cell--text" style={style}>
        <div className="cell__text" data-reveal={T ? undefined : "text"}>
          {T && onText ? <T as="p" value={cell.text} format="rich" multiline placeholder="Text" onChange={onText} /> : cell.text.split("\n\n").map((p, i) => <p key={i}>{inline(p)}</p>)}
        </div>
        {children}
      </div>
    );
  return (
    <div className="cell" style={style}>
      <MediaView media={cell.media} hover={hover} />
      {children}
    </div>
  );
}

/** `slug` is the page's own project: the fallback for carousels that name no project. */
export function SectionView({ section, edit, slug }: { section: Section; edit?: SectionEdit; slug: string }) {
  const T = edit?.Text;
  const key = (f: string) => `${section.id}:${f}`;
  const set = (patch: Record<string, unknown>, f: string) => edit!.update({ ...section, ...patch } as Section, key(f));
  switch (section.type) {
    case "hero": {
      return (
        <section className="hero">
          <div className="hero__media">
            <MediaView media={section.media} resume />
            {edit?.mediaSlot(section)}
          </div>
          <div className="hero__text">
            {T ? (
              <T as="h1" className="hero__title" value={section.title} format="rich" multiline placeholder="Title" onChange={(v) => set({ title: v }, "title")} />
            ) : (
              <h1 className="hero__title" data-reveal="load">{inline(section.title)}</h1>
            )}
            <div>
              <div className="hero__intro" data-reveal={edit ? undefined : "load"}>
                {section.intro.map((p, i) =>
                  T ? (
                    <T
                      key={i} as="p" value={p} format="plain" placeholder="Intro paragraph"
                      onChange={(v) => set({ intro: section.intro.map((x, j) => (j === i ? v : x)) }, `intro${i}`)}
                      onEnter={(at) => edit!.update({ ...section, intro: [...section.intro.slice(0, i), p.slice(0, at), p.slice(at), ...section.intro.slice(i + 1)] })}
                      onBackspaceEmpty={() => section.intro.length > 1 && edit!.update({ ...section, intro: section.intro.filter((_, j) => j !== i) })}
                    />
                  ) : <p key={i}>{p}</p>,
                )}
              </div>
              {T ? (
                <T as="div" className="hero__credit" value={section.credit} format="rich" placeholder="Credit line" onChange={(v) => set({ credit: v }, "credit")} />
              ) : section.credit ? (
                <div className="hero__credit" data-reveal="load-fade">{inline(section.credit)}</div>
              ) : null}
            </div>
          </div>
        </section>
      );
    }
    case "film":
      if (!section.project || !section.file) return edit ? edit.empty(section, "Film — empty") : null;
      return (
        <section className="film" data-reveal="fade">
          <div className="film__inner">
            <Player key={`${section.project}/${section.file}`} project={section.project} file={section.file} webm={section.webm} poster={section.poster} />
          </div>
        </section>
      );
    case "credits":
      return (
        <div className="credits-wrap" data-reveal="fade">
          <dl className="credits">
            {section.items.map((it, i) => {
              const last = i === section.items.length - 1;
              const span = last ? 4 : it.label === "Creative Direction" || it.label === "Producer" ? 2 : 1;
              return (
                <div className={`credit ${last ? "credit--end" : ""}`} style={vars({ "--credit-span": span })} key={T ? i : it.label}>
                  {T ? (
                    <>
                      <T as="dt" value={it.label} format="plain" placeholder="Label" onChange={(v) => set({ items: section.items.map((x, j) => (j === i ? { ...x, label: v } : x)) }, `cl${i}`)} />
                      <T
                        as="dd" value={it.value.join(", ")} format="plain" placeholder="Value, value"
                        onChange={(v) => set({ items: section.items.map((x, j) => (j === i ? { ...x, value: v.split(",").map((s) => s.trim()).filter(Boolean) } : x)) }, `cv${i}`)}
                      />
                      {edit!.creditControls(section, i)}
                    </>
                  ) : (
                    <>
                      <dt>{it.label}</dt>
                      <dd>{it.value.map((v, j) => <Fragment key={j}>{j ? " " : ""}<span>{v}{j < it.value.length - 1 ? "," : ""}</span></Fragment>)}</dd>
                    </>
                  )}
                </div>
              );
            })}
            {edit?.addCredit(section)}
          </dl>
        </div>
      );
    case "statement":
      return (
        <div className={`statement statement--${section.align}`} id={slug === "home" ? "info" : undefined}>
          <div className="statement__text" data-reveal="text" style={vars({ "--from": section.from, "--to": section.to + 1 })}>
            {T ? (
              <T as="p" value={section.text} format="rich" multiline placeholder="Statement" onChange={(v) => set({ text: v }, "text")} />
            ) : (
              <p>{inline(section.text)}</p>
            )}
          </div>
        </div>
      );
    case "carousel":
      if (!section.frames.length) return edit ? edit.empty(section, "Carousel — no frames yet") : null;
      return <Carousel project={section.project ?? slug} frames={section.frames} />;
    case "row":
      return (
        <div className={`row ${section.compact ? "row--compact" : ""} ${section.ratio ? "row--ratio" : ""}`} style={section.ratio ? vars({ "--ratio": section.ratio }) : undefined} data-reveal="cells">
          <div className="row__grid">
            {section.cells.map((c, i) => (
              <CellView
                key={i} cell={c} Text={T}
                onText={(v) => edit!.update({ ...section, cells: section.cells.map((x, j) => (j === i ? { ...x, text: v } : x)) }, key(`cell${i}`))}
              >
                {edit?.cell(section, i)}
              </CellView>
            ))}
          </div>
        </div>
      );
    case "reel":
      return (
        <section className="reel" data-reveal="fade">
          <MediaView media={section.media} />
          {edit?.mediaSlot(section)}
        </section>
      );
    case "feature":
      return (
        <section className="feature" data-reveal="fade">
          <div className="feature__overlay">
            {T ? (
              <T as="h2" className="feature__title" value={section.title} format="plain" placeholder="Title" onChange={(v) => set({ title: v }, "title")} />
            ) : (
              <h2 className="feature__title">{section.title}</h2>
            )}
          </div>
          <MediaView media={section.media} />
          {edit?.mediaSlot(section)}
        </section>
      );
  }
}

/** The heading above the project grid on project pages (site.json `explore`). */
export function ExploreView({ site, edit }: { site: SiteData; edit?: SiteEdit }) {
  const T = edit?.Text;
  return (
    <div className="explore" data-reveal={edit ? undefined : "text"}>
      {T ? <T as="h2" value={site.explore} format="plain" placeholder="Heading above the projects" onChange={(v) => edit!.update({ ...site, explore: v }, "explore")} /> : <h2>{site.explore}</h2>}
    </div>
  );
}

export function TileRow({ row, rowIndex = 0, site, edit }: { row: { window?: number; tiles: Tile[] }; rowIndex?: number; site?: SiteData; edit?: SiteEdit }) {
  const T = edit?.Text;
  return (
    <div className="row tiles" data-reveal="cells">
      <div className="row__grid">
        {row.tiles.map((t, i) => {
          const setTile = (patch: Partial<Tile>, key: string) =>
            edit!.update(
              { ...site!, projectGrid: site!.projectGrid.map((r, ri) => (ri !== rowIndex ? r : { ...r, tiles: r.tiles.map((x, ti) => (ti === i ? { ...x, ...patch } : x)) })) },
              `tile${rowIndex}.${i}:${key}`,
            );
          const body = (
            <>
              <div className="tile__media">
                <MediaView media={t.media} hover />
              </div>
              <div className="tile__caption">
                {T ? (
                  <T as="h2" className="tile__title" value={t.title.join("\n")} format="plain" multiline placeholder="name" onChange={(v) => setTile({ title: v.split("\n") }, "title")} />
                ) : (
                  <h2 className="tile__title">{t.title.map((l, j) => <span key={j}>{j ? <br /> : null}{l}</span>)}</h2>
                )}
                {T ? (
                  <T as="p" className="tile__text" value={t.text ?? ""} format="plain" multiline placeholder="One sentence about the project" onChange={(v) => setTile({ text: v || undefined }, "text")} />
                ) : t.text ? (
                  <p className="tile__text">{t.text}</p>
                ) : null}
              </div>
              {edit?.tile(rowIndex, i)}
            </>
          );
          const props = { className: `tile ${t.align ? `tile--${t.align}` : ""}`, style: vars({ "--span": t.span }) };
          return t.href && !edit ? <a key={i} href={t.href} aria-label={t.title.join(" ")} {...props}>{body}</a> : <div key={i} {...props}>{body}</div>;
        })}
      </div>
    </div>
  );
}

/** Where every page ends up: the contact block with the message form. */
/** A leading "🡢" is drawn as an icon: the glyph comes from a fallback font and sits above the text's middle. */
export function linkLabel(label: string) {
  const text = label.replace(/^\u{1F862}\s*/u, "");
  if (text === label) return label;
  return (
    <>
      <svg className="footer__arrow" viewBox="0 0 14 10" aria-hidden="true"><path d="M0 5h13M9 1l4 4-4 4" /></svg>
      <span>{text}</span>
    </>
  );
}

/** Shown in place of the contact block once a message is sent. */
export function SentScreen({ height, onAgain }: { height: number; onAgain: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  return (
    <div className="footer__sent" ref={box} tabIndex={-1} role="status" style={{ minHeight: height }}>
      <h2 className="footer__heading">Thank you.<br /><b>We're excited hearing from you<br />and get back to you soon.</b></h2>
      <button type="button" onClick={onAgain}>send another message</button>
    </div>
  );
}

export function ContactView({ site, edit, form = true }: { site: SiteData; edit?: SiteEdit; form?: boolean }) {
  const T = edit?.Text;
  const { contact } = site;
  const set = (next: SiteData["contact"], key: string) => edit!.update({ ...site, contact: next }, `contact:${key}`);
  // after sending, a thank-you screen takes the whole block over, at the same height so nothing below it jumps
  const grid = useRef<HTMLDivElement>(null);
  const [sent, setSent] = useState<number | null>(null);
  return (
    <section className="footer" id="contact">
      <div className="footer__bar" aria-hidden="true" />
      {sent !== null ? (
        <SentScreen height={sent} onAgain={() => setSent(null)} />
      ) : (
      <div className="footer__grid" ref={grid}>
        <div className="footer__col">
          <div className="footer__top">
            {T ? (
              <T as="h2" className="footer__heading" value={contact.heading} format="rich" multiline placeholder="Heading" onChange={(v) => set({ ...contact, heading: v }, "heading")} />
            ) : (
              <h2 className="footer__heading">{inline(contact.heading)}</h2>
            )}
            {T ? (
              <T as="p" className="footer__address" value={contact.address} format="plain" multiline placeholder="Address" onChange={(v) => set({ ...contact, address: v }, "address")} />
            ) : (
              <p className="footer__address">{contact.address.split("\n").map((l, i) => <span key={i}>{i ? <br /> : null}{l}</span>)}</p>
            )}
          </div>
          <div className="footer__links">
            {contact.links.map((l, i) =>
              T ? (
                <a key={i} href={l.href || undefined}>
                  <T as="span" value={l.label} format="plain" placeholder="Link text" onChange={(v) => set({ ...contact, links: contact.links.map((x, j) => (j === i ? { ...x, label: v } : x)) }, `ll${i}`)} />
                  {edit!.link(i)}
                </a>
              ) : <a key={l.href} href={l.href} target={l.href.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">{linkLabel(l.label)}</a>,
            )}
            {edit?.addLink()}
          </div>
        </div>
        {form && <ContactForm onSent={() => setSent(grid.current?.offsetHeight ?? 0)} />}
      </div>
      )}
    </section>
  );
}
