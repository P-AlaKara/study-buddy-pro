import { ArrowUpRight } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DATASET } from "./config";
import type { Atlas } from "./engine/anatomy";

/**
 * Sources & Credits. Preserves the upstream dataset attribution required by CC BY 4.0
 * and names the MIT-licensed application code the viewer is adapted from. Figures come
 * from the live manifest where available so they never drift from the shipped dataset.
 */
export function AnatomyCredits({
  open,
  onOpenChange,
  atlas,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  atlas: Atlas | null;
}) {
  // BodyParts3D figures only; supplementary datasets are credited separately below.
  const supplements = atlas?.supplements ?? [];
  const pieces = atlas ? atlas.parts.filter((p) => !p.source).length : 2234;
  const concepts = atlas ? atlas.concepts.filter((c) => !c.id.startsWith("medley:")).length : 3432;
  const triangles = atlas
    ? atlas.triangles - supplements.reduce((n, s) => n + s.triangles, 0)
    : 2288268;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="anatomy-lab-credits w-[min(460px,100vw)] overflow-y-auto sm:max-w-none">
        <SheetHeader className="text-left">
          <div className="al-eyebrow" style={{ letterSpacing: "0.14em" }}>
            Sources &amp; Credits
          </div>
          <SheetTitle className="font-display text-2xl font-black">A body, revealed.</SheetTitle>
          <SheetDescription>
            This explorer adapts the open-source Human Atlas viewer and the BodyParts3D reference
            anatomy. It is an educational reference, not a diagnostic or surgical tool.
          </SheetDescription>
        </SheetHeader>

        <div className="al-credits-body mt-4">
          <p>
            <strong>{DATASET.reference}</strong>
            <br />
            {pieces.toLocaleString()} individually selectable source meshes and{" "}
            {concepts.toLocaleString()} named anatomical concepts, totalling{" "}
            {triangles.toLocaleString()} triangles of browser-optimized geometry.
          </p>
          <p>
            This reference does not contain every human structure or variation. Named concepts can
            group multiple source meshes; each source mesh is rendered once. Colours and system
            groupings are curated for exploration, and short descriptions provide general
            educational context only.
          </p>

          <h3>Anatomy data</h3>
          <p>
            BodyParts3D, {DATASET.copyright}, licensed under{" "}
            <strong>Creative Commons Attribution 4.0 International (CC BY 4.0)</strong>. Axes and
            units were converted to metres/Y-up, geometry simplified with a 0.2% per-structure error
            limit, normals quantized to signed 16-bit, and meshes packed into binary chunks. All{" "}
            {pieces.toLocaleString()} source meshes remain represented and their original source
            identifiers are preserved in the manifest.
          </p>
          <p>
            In Medley, the chunks are regrouped by body region and tissue layer so each scene
            downloads only what it shows (every mesh is byte-for-byte unchanged). A few upstream
            system groupings were corrected — for example, the brain&apos;s ventricles had been
            grouped with the heart — and the source &ldquo;mitral valve&rdquo; grouping no longer
            includes two aortic-valve cusps. Region navigation is derived from the dataset&apos;s
            names, FMA groupings and positions.
          </p>

          {supplements.map((sup) => (
            <div key={sup.id}>
              <h3>Nerves — {sup.title}</h3>
              <p>
                {sup.parts.toLocaleString()} nerve meshes (peripheral nerves and plexuses, cranial
                nerves, the spinal cord and sympathetic trunk) are an adaptation of{" "}
                <strong>{sup.attribution}</strong> Licensed under <strong>{sup.license}</strong>;
                this adaptation is shared under the same licence.
              </p>
              {sup.registration && (
                <p>
                  {sup.registration.method}. On structures held out of the fit, the median surface
                  distance to the matching BodyParts3D mesh is {sup.registration.holdoutMedianMm} mm
                  (90th percentile {sup.registration.holdoutP90Mm} mm); small offsets from
                  neighbouring structures remain possible.
                </p>
              )}
              <div className="al-credit-links">
                <a href={sup.sourceUrl} target="_blank" rel="noreferrer">
                  {sup.title} source <ArrowUpRight size={14} />
                </a>
                <a href={sup.licenseUrl} target="_blank" rel="noreferrer">
                  {sup.license} terms <ArrowUpRight size={14} />
                </a>
              </div>
            </div>
          ))}

          <h3>Anatomical notes</h3>
          <p>
            Structured descriptions and related-anatomy links are written for Medley from standard
            anatomical knowledge. Structure names and identifiers come from BodyParts3D and the
            Foundational Model of Anatomy. Clinical notes are not yet available.
          </p>
          <div className="al-credit-links">
            <a href={DATASET.datasetLicenseUrl} target="_blank" rel="noreferrer">
              Dataset license <ArrowUpRight size={14} />
            </a>
            <a href={DATASET.licenseUrl} target="_blank" rel="noreferrer">
              CC BY 4.0 terms <ArrowUpRight size={14} />
            </a>
            <a href={DATASET.downloadUrl} target="_blank" rel="noreferrer">
              Original geometry &amp; metadata <ArrowUpRight size={14} />
            </a>
            <a href={DATASET.sourceViewerUrl} target="_blank" rel="noreferrer">
              BodyParts3D anatomy viewer <ArrowUpRight size={14} />
            </a>
            <a href={DATASET.publicationUrl} target="_blank" rel="noreferrer">
              Source publication (Mitsuhashi et al., 2009) <ArrowUpRight size={14} />
            </a>
          </div>

          <h3>Application code</h3>
          <p>
            The 3D rendering engine, geometry streaming and interaction model are adapted from{" "}
            <strong>Human Atlas</strong> by ashemag, released under the <strong>MIT License</strong>
            . The interface has been rebuilt in Medley&apos;s design system and the engine extended
            for regional loading, layers and exploration modes; the anatomical metadata is
            preserved.
          </p>
          <div className="al-credit-links">
            <a href="https://github.com/ashemag/human-atlas" target="_blank" rel="noreferrer">
              Human Atlas on GitHub <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
