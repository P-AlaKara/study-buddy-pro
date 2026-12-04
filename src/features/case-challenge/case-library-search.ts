import { z } from "zod";
import { specialtySearch } from "@/lib/study-specialties";

export const caseLibrarySearch = z.object({
  specialty: specialtySearch,
  level: z
    .union([z.literal(1), z.literal(2), z.literal(3)])
    .optional()
    .catch(undefined),
});
