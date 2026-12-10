// The shape of all editable content. This is the single source of truth: the TypeScript
// types are inferred from it, and the dev-only save endpoint validates every write
// against it, so a bad edit can never leave a project file in a broken state.
import { z } from "zod";

export const spanSchema = z.number().int().min(1).max(12);

const still = z.strictObject({
  kind: z.literal("still"),
  project: z.string().min(1),
  file: z.string().min(1), // the actual filename in <project>/stills/, e.g. "zdf_frame_07.jpg"
  optimize: z.literal(false).optional(),
  alt: z.string().optional(), // describes the image for screen readers and search
});
const video = z.strictObject({
  kind: z.literal("video"),
  project: z.string().min(1),
  file: z.string().min(1), // the mp4 in <project>/video/, e.g. "zdf_clip_03_h264.mp4": plays everywhere, so it is the only required one
  webm: z.string().min(1).optional(), // AV1 webm: smaller, served first to browsers that can play it
  poster: z.string().min(1).optional(), // still frame shown before the video plays
  alt: z.string().optional(),
});
export const mediaSchema = z.discriminatedUnion("kind", [still, video]);

/** A slot is either filled or an empty placeholder (`media: null`) waiting for the editor. */
export const cellSchema = z.strictObject({
  span: spanSchema,
  media: mediaSchema.nullable(),
  position: z.string().optional(), // CSS object-position, e.g. "50% 20%"
  /** A text cell (statement-style italic text blended over the page) instead of media. `**bold**` and line breaks work. */
  text: z.string().optional(),
});

/** A carousel frame: just its still filename, or `{ file, alt }` once it has a description. */
export const frameSchema = z.union([z.string().min(1), z.strictObject({ file: z.string().min(1), alt: z.string().optional() })]);

const id = z.string().regex(/^[a-z0-9]{6,12}$/);

export const sectionSchema = z.discriminatedUnion("type", [
  z.strictObject({ id, type: z.literal("hero"), media: mediaSchema.nullable(), title: z.string(), intro: z.array(z.string()), credit: z.string() }),
  // empty `project` = film slot not filled yet (editor placeholder; renders nothing in the site)
  z.strictObject({ id, type: z.literal("film"), project: z.string(), file: z.string().optional(), webm: z.string().optional(), poster: z.string().optional() }),
  z.strictObject({ id, type: z.literal("credits"), items: z.array(z.strictObject({ label: z.string(), value: z.array(z.string()) })) }),
  z.strictObject({
    id,
    type: z.literal("statement"),
    from: spanSchema,
    to: spanSchema,
    align: z.enum(["start", "center", "end"]),
    text: z.string(),
  }).refine((s) => s.to >= s.from, "to must not be before from"),
  z.strictObject({ id, type: z.literal("carousel"), frames: z.array(frameSchema), project: z.string().optional() }),
  z.strictObject({ id, type: z.literal("row"), window: z.number().int().optional(), /** short rows (a contact-sheet look, e.g. Play) */ compact: z.literal(true).optional(), /** width / height of the row on desktop; default is the shared row height */ ratio: z.number().positive().optional(), cells: z.array(cellSchema).min(1) }),
  // full-viewport clip without text (home page reel)
  z.strictObject({ id, type: z.literal("reel"), media: mediaSchema.nullable() }),
  z.strictObject({ id, type: z.literal("feature"), title: z.string(), media: mediaSchema.nullable() }),
]);

export const projectSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().optional(),
  description: z.string().optional(),
  /** Keeps the page out of search engines and the sitemap (drafts). */
  noindex: z.literal(true).optional(),
  /** Image for link previews (Open Graph). Falls back to the hero media's poster. */
  image: mediaSchema.optional(),
  sections: z.array(sectionSchema),
});

export const tileSchema = z.strictObject({
  href: z.string().optional(),
  /** Project name under the clip (one line; more entries break the line). */
  title: z.array(z.string()).min(1),
  /** The teaser sentence under the name. */
  text: z.string().optional(),
  /** Where a tile sits when its row's tiles differ in height. Defaults to the top of the row. */
  align: z.enum(["center", "end"]).optional(),
  span: spanSchema,
  media: mediaSchema.nullable(), // null = empty tile (editor placeholder)
});
export const siteSchema = z.strictObject({
  /** The heading above the project grid on project pages (the Home page shows the grid straight under the intro). */
  explore: z.string(),
  /** The contact block: shown above the "explore" grid on project pages and under the grid on Home. */
  contact: z.strictObject({
    /** The question above the address. `**bold**` works. */
    heading: z.string(),
    /** The question in the full-screen panel behind "talk". Falls back to `heading`. */
    overlayHeading: z.string().optional(),
    /** Address lines, separated by line breaks. */
    address: z.string(),
    links: z.array(z.strictObject({ href: z.string(), label: z.string() })),
  }),
  projectGrid: z.array(z.strictObject({ window: z.number().int().optional(), tiles: z.array(tileSchema).min(1) })),
});

export type Frame = z.infer<typeof frameSchema>;
export const frameFile = (f: Frame) => (typeof f === "string" ? f : f.file);
export const frameAlt = (f: Frame) => (typeof f === "string" ? undefined : f.alt);
/** Set (or clear) a frame's alt text; a frame without alt stays a plain string in the file. */
export const withFrameAlt = (f: Frame, alt: string): Frame => (alt ? { file: frameFile(f), alt } : frameFile(f));

export type Media = z.infer<typeof mediaSchema>;
export type Still = Extract<Media, { kind: "still" }>;
export type Video = Extract<Media, { kind: "video" }>;
export type Cell = z.infer<typeof cellSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section["type"];
export type Project = z.infer<typeof projectSchema>;
export type Tile = z.infer<typeof tileSchema>;
export type SiteData = z.infer<typeof siteSchema>;

export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 8);

/** Canonical on-disk form: stable key order from the schema, 2-space indent, trailing newline (clean git diffs). */
export const serializeProject = (p: Project) => JSON.stringify(projectSchema.parse(p), null, 2) + "\n";

/** Same canonical form for the shared site data (site.json). */
export const serializeSite = (s: SiteData) => JSON.stringify(siteSchema.parse(s), null, 2) + "\n";
