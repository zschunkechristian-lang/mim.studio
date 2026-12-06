import type { Project } from "../lib/types";
import { Seo, mediaImage, projectImage, projectJsonLd } from "./Seo";

/** <head> of every page that runs on the content system (projects, Home, Info, Play). */
export const PageHead = ({ project, path, jsonLd }: { project: Project; path: string; jsonLd?: Record<string, unknown> }) => (
  <>
    <Seo
      title={project.title ?? project.slug}
      description={project.description}
      path={path}
      image={projectImage(project)}
      noindex={project.noindex}
      jsonLd={jsonLd ?? projectJsonLd(project, projectImage(project))}
    />
    <script dangerouslySetInnerHTML={{ __html: `document.documentElement.classList.add("js")` }} />
    {(() => {
      // the first thing on screen is the hero (or home reel) poster: fetch it at high priority
      const first = project.sections.find((s) => s.type === "hero" || s.type === "reel");
      const img = first && (first.type === "hero" || first.type === "reel") ? mediaImage(first.media) : undefined;
      return img ? <link rel="preload" as="image" href={img.url} fetchPriority="high" /> : null;
    })()}
    <link rel="icon" href="/favicon.ico" />
    {["PPRader-Thin_PojzpLVpXPz-1y9pbLAY0.otf", "WorkSans-Light_Gly5URkuegk6H4yl8e4Eo.ttf"].map((f) => (
      <link key={f} rel="preload" href={`/assets/${f}`} as="font" crossOrigin="anonymous" />
    ))}
  </>
);
