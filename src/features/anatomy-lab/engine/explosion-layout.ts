import type { Part } from "./anatomy";
export interface LayoutCell {
  x: number;
  y: number;
  width: number;
  height: number;
}
/**
 * Pack only visible source meshes into the component inventory. Every projected bounding box gets
 * its own cell; meshes keep their TRUE relative size (the inventory never rescales a component).
 *
 * With `groupRank`, components are organised by anatomical type: each group starts on a new row,
 * in rank order, and within a group the tallest come first. Without it the original upstream
 * packing (tallest first) is used.
 */
export function createExplosionLayout(parts: Part[], aspect = 1, groupRank?: (p: Part) => number) {
  const cards = parts.map((p) => ({
    id: p.id,
    rank: groupRank ? groupRank(p) : 0,
    width: Math.max(0.035, p.bounds[1][0] - p.bounds[0][0]) + 0.04,
    height: Math.max(0.035, p.bounds[1][1] - p.bounds[0][1]) + 0.04,
  }));
  const area = cards.reduce((n, c) => n + c.width * c.height, 0),
    maxWidth = Math.max(0.3, ...cards.map((c) => c.width));
  const targetWidth = Math.max(
    maxWidth,
    Math.sqrt(area * Math.max(0.5, Math.min(1.5, aspect))) * 1.18,
  );
  cards.sort((a, b) => a.rank - b.rank || b.height - a.height || a.id.localeCompare(b.id));
  const cells = new Map<string, LayoutCell>();
  let x = 0,
    y = 0,
    row = 0,
    usedWidth = 0,
    rank = cards[0]?.rank ?? 0;
  for (const c of cards) {
    const newGroup = c.rank !== rank;
    if (x > 0 && (x + c.width > targetWidth || newGroup)) {
      x = 0;
      y += row + (newGroup ? 0.05 : 0);
      row = 0;
    }
    rank = c.rank;
    cells.set(c.id, { x: x + c.width / 2, y: -y - c.height / 2, width: c.width, height: c.height });
    x += c.width;
    usedWidth = Math.max(usedWidth, x);
    row = Math.max(row, c.height);
  }
  const height = y + row;
  cells.forEach((c) => {
    c.x -= usedWidth / 2;
    c.y += height / 2;
  });
  return { cells, width: usedWidth, height };
}
