import { bodyContent, bodyDescriptions } from "./biology-body";
import { cellsContent, cellsDescriptions } from "./biology-cells";
import { ecologyContent, ecologyDescriptions } from "./biology-ecology";
import type { SimulationContent } from "./types";

// The Biology labs' page content, in three files by topic so each can be written and reviewed on its own:
// cells and genetics, ecology and evolution, and the human body.
export const biologyContent: Record<string, SimulationContent> = { ...cellsContent, ...ecologyContent, ...bodyContent };
export const biologyDescriptions: Record<string, string> = { ...cellsDescriptions, ...ecologyDescriptions, ...bodyDescriptions };
