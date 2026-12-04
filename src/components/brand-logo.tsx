/**
 * Jua brand ("deep clay" logo): a purple squircle app icon with a pen nib over a glowing ink
 * drop, and the "JUA" wordmark in #FFC21A with a stepped purple extrusion beneath it. Both are
 * SVGs in public/brand/, cut from the supplied lockup artwork; they need no web font.
 *
 * Lockup proportions (from the artwork): the wordmark is about 83% of the icon's height
 * (size-8 → h-6.5, size-9 → h-7.5, size-10 → h-8, size-12 → h-10), with a gap of about a
 * fifth of the icon. The wordmark sits 6% low so the letter faces, not faces plus extrusion,
 * centre on the icon. Its soft shadow is a CSS drop-shadow, so it is never clipped by the box.
 * Inside a link, give the link an aria-label ("Jua home"); the icon itself is decorative.
 */

export function BrandMark({ className = "size-10" }: { className?: string | undefined }) {
  return (
    <img
      src="/brand/jua-icon.svg"
      alt=""
      width={100}
      height={100}
      draggable={false}
      className={`shrink-0 select-none drop-shadow-sm ${className}`}
    />
  );
}

export function BrandWordmark({ className = "h-8" }: { className?: string | undefined }) {
  return (
    <img
      src="/brand/jua-wordmark.svg"
      alt="Jua"
      width={1857}
      height={821}
      draggable={false}
      className={`w-auto shrink-0 translate-y-[6%] select-none drop-shadow-[0_2px_3px_rgb(59_22_118/0.28)] ${className}`}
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
