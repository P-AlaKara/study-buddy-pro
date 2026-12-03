/**
 * Jua brand: the app icon (pen nib over an ink drop), cut from the supplied "jualearn.com" logo
 * artwork, and the "JUA" wordmark. The artwork's lettering is Plus Jakarta Sans ExtraBold (800)
 * in #FFBF00; the wordmark sets "JUA" in that face (kerned, 0% letter-spacing) as outlined SVG
 * paths, so it needs no web font. Both files are in public/brand/ and sit on any surface.
 * Size the wordmark at about 60% of the icon's height (size-10 icon → h-6 wordmark).
 * Inside a link, give the link an aria-label ("Jua home"); the icon itself is decorative.
 */

export function BrandMark({ className = "size-10" }: { className?: string | undefined }) {
  return (
    <img
      src="/brand/jua-icon.png"
      alt=""
      width={128}
      height={128}
      draggable={false}
      className={`shrink-0 select-none drop-shadow-sm ${className}`}
    />
  );
}

export function BrandWordmark({ className = "h-6" }: { className?: string | undefined }) {
  return (
    <img
      src="/brand/jua-wordmark.svg"
      alt="Jua"
      width={236}
      height={100}
      draggable={false}
      className={`w-auto shrink-0 select-none ${className}`}
    />
  );
}

/** Icon + wordmark lockup. Size each part with `markClassName` / `wordmarkClassName`. */
export function BrandLogo({
  className = "",
  markClassName,
  wordmarkClassName,
}: {
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
}) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <BrandMark className={markClassName} />
      <BrandWordmark className={wordmarkClassName} />
    </span>
  );
}
