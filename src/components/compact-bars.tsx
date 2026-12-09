// Compact (phone / tablet, below `lg`) chrome shared by focused flows such as
// OSCE stations and flashcards: an app bar that replaces the site header and
// a bottom action bar. Both are hidden from `lg` up by the stylesheet (see the
// `.compact-*` rules in styles.css), so server-rendered pages can render them
// unconditionally.
import type { ReactNode } from "react";

/**
 * Back control on the left, the title, screen controls on the right. With
 * `centred` the title sits in the middle of the bar whatever the widths of
 * the controls either side.
 */
export function CompactAppBar({
  back,
  title,
  end,
  centred = false,
}: {
  back: ReactNode;
  title: string;
  end?: ReactNode;
  centred?: boolean;
}) {
  return (
    <header className="compact-app-bar" data-centred={centred ? "" : undefined}>
      <div className="flex">{back}</div>
      <p className="compact-app-bar-title">{title}</p>
      <div className="flex justify-end gap-1.5">{end}</div>
    </header>
  );
}

/**
 * Primary actions anchored to the bottom of a compact screen, with a spacer so
 * the end of the page is never covered.
 */
export function CompactActionBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="compact-action-spacer" aria-hidden="true" />
      <div className="compact-action-bar">
        <div className="compact-action-bar-inner">{children}</div>
      </div>
    </>
  );
}
