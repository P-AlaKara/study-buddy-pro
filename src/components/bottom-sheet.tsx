import type { CSSProperties, ReactNode } from "react";
import { Drawer } from "vaul";
import { cn } from "@/lib/utils";

/** A native-style bottom sheet: drag handle, dimmed backdrop, swipe down,
 * tap outside or Escape to dismiss, and it rides above the keyboard. Used by
 * the compact (below `lg`) layouts of the Exam Generator, OSCE stations and
 * flashcards. The sheet is portalled, so pass `style` for CSS variables the
 * page sets (e.g. deck colours). */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  icon,
  description,
  bodyClassName,
  style,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  icon?: ReactNode;
  description?: ReactNode;
  bodyClassName?: string;
  style?: CSSProperties | undefined;
  children: ReactNode;
}) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="bottom-sheet-overlay" />
        <Drawer.Content
          className="bottom-sheet"
          style={style}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <div className="bottom-sheet-handle" aria-hidden="true" />
          <div className={cn("bottom-sheet-body", bodyClassName)}>
            <Drawer.Title className="flex items-center gap-2.5 font-display text-xl font-black">
              {icon}
              {title}
            </Drawer.Title>
            {description && (
              <Drawer.Description className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                {description}
              </Drawer.Description>
            )}
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
