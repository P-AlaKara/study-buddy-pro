import { FEMORAL_DIAGRAMS } from "./femoral";
import { FOOT_DIAGRAMS } from "./foot";
import { GLUTEAL_DIAGRAMS } from "./gluteal";
import { HIP_DIAGRAMS } from "./hip";
import { KNEE_DIAGRAMS } from "./knee";
import { LEG_DIAGRAMS } from "./leg";
import type { DiagramDef } from "./schema";
import { THIGH_DIAGRAMS } from "./thigh";

export const DIAGRAMS: Map<string, DiagramDef> = new Map(
  [
    ...FEMORAL_DIAGRAMS,
    ...GLUTEAL_DIAGRAMS,
    ...THIGH_DIAGRAMS,
    ...HIP_DIAGRAMS,
    ...KNEE_DIAGRAMS,
    ...LEG_DIAGRAMS,
    ...FOOT_DIAGRAMS,
  ].map((d) => [d.id, d]),
);

export const getDiagram = (id: string) => DIAGRAMS.get(id);
