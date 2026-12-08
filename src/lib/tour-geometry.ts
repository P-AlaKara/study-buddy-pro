// Shared geometry for spotlight tours (the Case Challenge tour and the OSCE
// tour): find the element a step points at, and place the narration card
// beside it without covering it.

/** Breathing room between the spotlit element and the ring. */
export const SPOT_PADDING = 8;
/** Gap between the ring and the card, and the card's minimum screen margin. */
const CARD_GAP = 16;
const SCREEN_MARGIN = 12;
export const CARD_MAX_WIDTH = 368;
/** Narrowest card that may sit beside a large target. */
const MIN_SIDE_WIDTH = 280;
/** Below this width the card docks to the top or bottom edge instead of floating. */
const PHONE_BREAKPOINT = 640;

export type Rect = { top: number; left: number; width: number; height: number };

export function sameRect(a: Rect | null, b: Rect | null) {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

/**
 * The first element for any of `ids` that is actually rendered on screen.
 * Elements inside `visibility: hidden` containers (e.g. a closed drawer slid
 * off-screen) still have a box, so they are skipped explicitly.
 */
export function findTarget(ids: string[], attribute = "data-tour"): HTMLElement | null {
  for (const id of ids) {
    for (const element of document.querySelectorAll<HTMLElement>(`[${attribute}="${id}"]`)) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && isVisible(element)) return element;
    }
  }
  return null;
}

function isVisible(element: HTMLElement): boolean {
  if (typeof element.checkVisibility === "function") {
    return element.checkVisibility({ visibilityProperty: true });
  }
  return getComputedStyle(element).visibility !== "hidden";
}

/** The spotlight ring around `element`, kept inside the viewport. */
export function spotlightRect(element: HTMLElement): Rect {
  const box = element.getBoundingClientRect();
  // Keep the ring on screen for panels that hug the viewport edges.
  const inset = 8;
  const top = Math.max(inset, box.top - SPOT_PADDING);
  const left = Math.max(inset, box.left - SPOT_PADDING);
  const bottom = Math.min(window.innerHeight - inset, box.bottom + SPOT_PADDING);
  const right = Math.min(window.innerWidth - inset, box.right + SPOT_PADDING);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/**
 * Where the card goes: beside the spotlight on the side with the most room,
 * clamped to the screen. Phones dock it to whichever edge is further from the
 * spotlight. No spotlight → centred.
 */
export function placeCard(
  spot: Rect | null,
  card: { width: number; height: number },
  viewport: { width: number; height: number },
): { top: number; left: number; width: number } {
  const { width: vw, height: vh } = viewport;
  const clampX = (x: number, w: number) =>
    Math.min(Math.max(x, SCREEN_MARGIN), vw - SCREEN_MARGIN - w);
  const clampY = (y: number) =>
    Math.min(Math.max(y, SCREEN_MARGIN), Math.max(SCREEN_MARGIN, vh - SCREEN_MARGIN - card.height));

  if (vw < PHONE_BREAKPOINT) {
    const width = vw - SCREEN_MARGIN * 2;
    if (!spot) return { top: clampY((vh - card.height) / 2), left: SCREEN_MARGIN, width };
    const spotCentre = spot.top + spot.height / 2;
    return {
      top: spotCentre > vh / 2 ? SCREEN_MARGIN : clampY(vh - SCREEN_MARGIN - card.height),
      left: SCREEN_MARGIN,
      width,
    };
  }

  const width = Math.min(CARD_MAX_WIDTH, vw - SCREEN_MARGIN * 2);
  if (!spot) {
    return { top: clampY((vh - card.height) / 2), left: (vw - width) / 2, width };
  }

  const room = {
    right: vw - (spot.left + spot.width) - CARD_GAP - SCREEN_MARGIN,
    left: spot.left - CARD_GAP - SCREEN_MARGIN,
    below: vh - (spot.top + spot.height) - CARD_GAP - SCREEN_MARGIN,
    above: spot.top - CARD_GAP - SCREEN_MARGIN,
  };
  const fits = {
    right: room.right >= width,
    left: room.left >= width,
    below: room.below >= card.height,
    above: room.above >= card.height,
  };
  // Prefer the side that leaves the most spare room once the card is in it.
  const options = (Object.keys(fits) as Array<keyof typeof fits>)
    .filter((side) => fits[side])
    .sort((a, b) => {
      const spare = (side: keyof typeof room) =>
        side === "left" || side === "right" ? room[side] - width : room[side] - card.height;
      return spare(b) - spare(a);
    });
  const side = options[0];

  const centreX = spot.left + spot.width / 2;
  const centreY = spot.top + spot.height / 2;
  if (!side) {
    // A large target: a narrower card beside it beats covering part of it.
    const narrowSide = room.right >= room.left ? "right" : "left";
    const narrow = Math.min(width, room[narrowSide]);
    if (narrow >= MIN_SIDE_WIDTH) {
      return {
        top: clampY(centreY - card.height / 2),
        left:
          narrowSide === "right"
            ? spot.left + spot.width + CARD_GAP
            : spot.left - CARD_GAP - narrow,
        width: narrow,
      };
    }
  }
  switch (side) {
    case "right":
      return {
        top: clampY(centreY - card.height / 2),
        left: spot.left + spot.width + CARD_GAP,
        width,
      };
    case "left":
      return { top: clampY(centreY - card.height / 2), left: spot.left - CARD_GAP - width, width };
    case "below":
      return {
        top: spot.top + spot.height + CARD_GAP,
        left: clampX(centreX - width / 2, width),
        width,
      };
    case "above":
      return {
        top: spot.top - CARD_GAP - card.height,
        left: clampX(centreX - width / 2, width),
        width,
      };
    default:
      // Nothing fits beside it (huge target, small screen): sit at the bottom.
      return { top: clampY(vh - SCREEN_MARGIN - card.height), left: (vw - width) / 2, width };
  }
}
