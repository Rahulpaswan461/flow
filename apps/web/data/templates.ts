import type { Diagram } from "@flow-diagram/schema";
import { jwtAuthDiagram } from "./jwt-auth";
import { photosynthesisDiagram } from "./photosynthesis";
import { reactUseStateDiagram } from "./react-usestate";
import { twoSumDiagram } from "./two-sum";

export interface Template {
  id: "algorithm" | "code-flow" | "architecture" | "concept";
  label: string;
  blurb: string;
  diagram: Diagram;
}

export const TEMPLATES: Template[] = [
  {
    id: "algorithm",
    label: "Algorithm",
    blurb: "Trace a real input through each phase, watch the array and pointers move, and predict the next step.",
    diagram: twoSumDiagram,
  },
  {
    id: "code-flow",
    label: "Code flow",
    blurb: "Follow one function call through real source, with highlighted lines and live state.",
    diagram: reactUseStateDiagram,
  },
  {
    id: "architecture",
    label: "System architecture",
    blurb: "Services, stores and the requests between them, with drill-downs into each component.",
    diagram: jwtAuthDiagram,
  },
  {
    id: "concept",
    label: "Non-tech concept",
    blurb: "An idea explained with plain-language notes, formulas and a step-by-step story.",
    diagram: photosynthesisDiagram,
  },
];
