import { FEMORAL_DIAGRAMS } from "./femoral";
import type { DiagramDef } from "./schema";

export const DIAGRAMS: Map<string, DiagramDef> = new Map(
  [...FEMORAL_DIAGRAMS].map((d) => [d.id, d]),
);

export const getDiagram = (id: string) => DIAGRAMS.get(id);
