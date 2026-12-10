// Where media lives and how filenames are built. This is the single place that
// knows the bucket layout of assets.mim.studio:
//
//   website/projects/<slug>/stills/<file>   stills of a project (any filename; the editor picks from a scan of the folder)
//   website/projects/<slug>/video/<file>    an mp4, plus an optional webm and poster
//   website/headers/<file>                  the tile / header clips of every project (flat folder)
//   website/playground/<file>               the playground (flat folder)
//
// `project` in the content is the folder: a project slug, or "headers" / "playground".

export const CDN = "https://assets.mim.studio/website";

/** Folders that sit directly under website/ instead of website/projects/. */
export const FLAT_FOLDERS = ["headers", "playground"];
export const folderOf = (project: string) => (FLAT_FOLDERS.includes(project) ? project : `projects/${project}`);

/** Project folders whose media lives in the colourful.pictures bucket: shared with that site, not copied here.
 *  The editor's media picker only lists mim's own bucket, so these are not offered there. */
export const SHARED_CDN = "https://assets.colourful.pictures/website";
export const SHARED_FOLDERS = ["eucerin", "zeiss", "mercedes02", "microsoft", "rowa"];
/** mim has its own "lavita" folder, so the shared one goes by another name. */
export const SHARED_ALIASES: Record<string, string> = { "cp-lavita": "lavita" };

import type { Media, Still, Video } from "./schema";
export type { Media, Still, Video };

/** A bare filename lives in the folder's `dir` subfolder; a name with a "/" is a path from the folder ("./x" = the folder itself). */
const fileUrl = (project: string, dir: "stills" | "video", file: string) =>
  `${SHARED_FOLDERS.includes(project) || project in SHARED_ALIASES ? SHARED_CDN : CDN}/${folderOf(SHARED_ALIASES[project] ?? project)}/${file.includes("/") ? file.split("/").filter((x) => x !== ".").map(encodeURIComponent).join("/") : `${dir}/${encodeURIComponent(file)}`}`;

export const stillUrl = (m: Pick<Still, "project" | "file">) => fileUrl(m.project, "stills", m.file);

/** The mp4 is the baseline; the AV1 webm and the poster are only there when the video has them. */
export function videoUrls(m: { project: string; file: string; webm?: string; poster?: string }) {
  const url = (f: string) => fileUrl(m.project, "video", f);
  return { mp4: url(m.file), webm: m.webm ? url(m.webm) : undefined, poster: m.poster ? url(m.poster) : undefined };
}
