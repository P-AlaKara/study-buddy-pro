/**
 * Jua brand: the app icon (pen nib over an ink drop) and the "jualearn" wordmark, cut from the
 * supplied logo artwork. Both are transparent PNGs in public/brand/, so they sit on any surface.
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

export function BrandWordmark({ className = "h-7" }: { className?: string | undefined }) {
  return (
    <img
      src="/brand/jualearn-wordmark.png"
      alt="Jua"
      width={311}
      height={87}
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
