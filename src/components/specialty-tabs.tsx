import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { matchesStudySpecialty, type StudySpecialtyOption } from "@/lib/study-specialties";

// Minimal, single-row specialty navigation shared by the case and OSCE
// libraries. Wide containers fold whatever doesn't fit into a "More" menu;
// narrow ones scroll sideways with faded edges instead.

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Below this container width the row scrolls rather than collapsing into "More". */
const SCROLL_BREAKPOINT = 640;
/** Width the chevron adds to the "More" trigger when it shows a selected label. */
const TRIGGER_CHEVRON = 20;
const EDGE_FADE = 28;

type Layout = { mode: "scroll" } | { mode: "more"; visible: number };

interface TabItem {
  label: string;
  value: string | undefined;
}

export function SpecialtyTabs({
  options,
  value,
  onChange,
  accent,
  label = "Filter by specialty",
  allLabel = "All specialties",
  className = "",
}: {
  /** Specialties found in the data being browsed (order is preserved). */
  options: readonly StudySpecialtyOption[];
  /** Selected specialty; `undefined` means "All specialties". */
  value: string | undefined;
  onChange: (value?: string) => void;
  /** CSS colour for the active label and indicator, e.g. `#107b80` or `var(--x)`. */
  accent: string;
  label?: string;
  allLabel?: string;
  className?: string;
}) {
  const selectedOption = value
    ? options.find((option) => matchesStudySpecialty([option.label], value))
    : undefined;
  const selectedValue = selectedOption?.label ?? value;
  const items: TabItem[] = [
    { label: allLabel, value: undefined },
    ...options.map((option) => ({ label: option.label, value: option.label })),
  ];
  // A specialty from the URL that no longer has content still shows as selected.
  if (value && !selectedOption) items.push({ label: value, value });
  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.value === selectedValue),
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout>({ mode: "scroll" });
  const [edges, setEdges] = useState({ start: false, end: false });
  const itemsKey = items.map((item) => item.label).join("\u0000");

  const measure = useCallback(() => {
    const container = containerRef.current;
    const ruler = measureRef.current;
    if (!container || !ruler) return;
    const width = container.clientWidth;
    if (width < SCROLL_BREAKPOINT) {
      setLayout((current) => (current.mode === "scroll" ? current : { mode: "scroll" }));
      return;
    }
    const tabWidths = [...ruler.querySelectorAll<HTMLElement>("[data-measure-tab]")].map(
      (element) => element.getBoundingClientRect().width,
    );
    const moreWidth =
      ruler.querySelector<HTMLElement>("[data-measure-more]")?.getBoundingClientRect().width ?? 0;
    const gap = parseFloat(getComputedStyle(ruler).columnGap) || 0;

    const fit = (reserved: number) => {
      let used = reserved;
      let count = 0;
      for (const tabWidth of tabWidths) {
        if (used + gap + tabWidth > width) break;
        used += gap + tabWidth;
        count += 1;
      }
      return count;
    };

    const allWidth = tabWidths.reduce((sum, tabWidth) => sum + tabWidth, 0);
    let visible = tabWidths.length;
    if (allWidth + gap * (tabWidths.length - 1) > width) {
      visible = fit(moreWidth);
      // When the selected specialty is folded away, the trigger shows its name.
      if (selectedIndex >= visible) {
        visible = fit(Math.max(moreWidth, (tabWidths[selectedIndex] ?? 0) + TRIGGER_CHEVRON));
      }
      visible = Math.max(1, visible);
    }
    setLayout((current) =>
      current.mode === "more" && current.visible === visible ? current : { mode: "more", visible },
    );
    // itemsKey stands in for `items`, which is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, selectedIndex]);

  const updateEdges = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const start = scroller.scrollLeft > 1;
    const end = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1;
    setEdges((current) =>
      current.start === start && current.end === end ? current : { start, end },
    );
  }, []);

  useIsomorphicLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      measure();
      updateEdges();
    });
    observer.observe(container);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [measure, updateEdges]);

  useIsomorphicLayoutEffect(updateEdges, [layout, itemsKey, updateEdges]);

  // Keep the selected tab in view when the row scrolls.
  const hasScrolledRef = useRef(false);
  useEffect(() => {
    const scroller = scrollerRef.current;
    const active = scroller?.querySelector<HTMLElement>("[data-active='true']");
    if (!scroller || !active) return;
    const start = active.offsetLeft;
    const end = start + active.offsetWidth;
    const viewStart = scroller.scrollLeft + EDGE_FADE;
    const viewEnd = scroller.scrollLeft + scroller.clientWidth - EDGE_FADE;
    if (start >= viewStart && end <= viewEnd) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollTo({
      left: Math.max(0, start - (scroller.clientWidth - active.offsetWidth) / 2),
      behavior: hasScrolledRef.current && !reduceMotion ? "smooth" : "auto",
    });
    hasScrolledRef.current = true;
  }, [selectedIndex, layout]);

  const visibleCount = layout.mode === "more" ? layout.visible : items.length;
  const shown = items.slice(0, visibleCount);
  const overflow = items.slice(visibleCount);
  const overflowSelected = selectedIndex >= visibleCount;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const tabs = [...(scrollerRef.current?.querySelectorAll<HTMLElement>("[data-tab-item]") ?? [])];
    const current = tabs.indexOf(document.activeElement as HTMLElement);
    if (current === -1) return;
    event.preventDefault();
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next]?.focus();
  }

  const fadeStart = edges.start ? EDGE_FADE : 0;
  const fadeEnd = edges.end ? EDGE_FADE : 0;
  const mask = `linear-gradient(to right, transparent 0, #000 ${fadeStart}px, #000 calc(100% - ${fadeEnd}px), transparent 100%)`;

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      style={{ "--tab-accent": accent } as CSSProperties}
    >
      {/* The divider sits under the row; the active indicator paints over it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border"
      />
      <div
        ref={scrollerRef}
        role="group"
        aria-label={label}
        onKeyDown={onKeyDown}
        onScroll={updateEdges}
        className="relative flex gap-5 overflow-x-auto overscroll-x-contain [scrollbar-width:none] sm:gap-7 [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        {shown.map((item, index) => {
          const active = index === selectedIndex;
          return (
            <button
              key={item.value ?? ""}
              type="button"
              data-tab-item=""
              data-active={active}
              aria-pressed={active}
              onClick={() => {
                if (!active) onChange(item.value);
              }}
              className={tabClass(active)}
            >
              <TabLabel>{item.label}</TabLabel>
              <Indicator active={active} />
            </button>
          );
        })}
        {overflow.length > 0 && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              data-tab-item=""
              data-active={overflowSelected}
              className={`${tabClass(overflowSelected)} gap-1`}
            >
              {overflowSelected ? (
                <>
                  <span className="max-w-[14rem] truncate">{items[selectedIndex]?.label}</span>
                  <span className="sr-only">, more specialties</span>
                </>
              ) : (
                <>
                  More<span className="sr-only"> specialties</span>
                </>
              )}
              <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
              <Indicator active={overflowSelected} />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-52 rounded-xl p-1.5"
              style={{ "--tab-accent": accent } as CSSProperties}
            >
              {overflow.map((item) => {
                const active = item.value === selectedValue;
                return (
                  <DropdownMenuItem
                    key={item.value ?? ""}
                    aria-current={active ? "true" : undefined}
                    onSelect={() => {
                      if (!active) onChange(item.value);
                    }}
                    className={`min-h-10 justify-between gap-3 rounded-lg px-2.5 text-sm ${active ? "font-extrabold text-(--tab-accent) focus:text-(--tab-accent)" : "font-semibold"}`}
                  >
                    {item.label}
                    {active && <Check className="size-4" aria-hidden="true" />}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Off-screen ruler: every tab at full width, used to decide what fits. */}
      <div
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
      >
        <div ref={measureRef} className="flex w-max gap-5 sm:gap-7">
          {items.map((item) => (
            <span key={item.value ?? ""} data-measure-tab="" className={tabClass(false)}>
              <TabLabel>{item.label}</TabLabel>
            </span>
          ))}
          <span data-measure-more="" className={`${tabClass(false)} gap-1`}>
            More
            <ChevronDown className="size-4 shrink-0" />
          </span>
        </div>
      </div>
    </div>
  );
}

function tabClass(active: boolean) {
  return `relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-md px-0.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--tab-accent) ${
    active
      ? "font-extrabold text-(--tab-accent)"
      : "font-semibold text-muted-foreground hover:text-foreground"
  }`;
}

/** Reserves the bold width so tabs don't shift when they become active. */
function TabLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-grid justify-items-center">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 font-extrabold">
        {children}
      </span>
      <span className="col-start-1 row-start-1">{children}</span>
    </span>
  );
}

function Indicator({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute inset-x-0 bottom-0 h-0.5 origin-center rounded-full bg-(--tab-accent) transition-transform duration-200 ${active ? "scale-x-100" : "scale-x-0"}`}
    />
  );
}
