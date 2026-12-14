import type { Diagram } from "@flow-diagram/schema";

/** Template: a non-technical concept, markdown + formulas, one drill-down. */
export const photosynthesisDiagram: Diagram = {
  schemaVersion: "1.0",
  meta: {
    title: "How a leaf turns sunlight into sugar",
    summary:
      "Photosynthesis happens in two linked stages. Light reactions capture energy from sunlight and split water; the Calvin cycle spends that energy to build sugar from carbon dioxide.",
    domainTag: "biology",
    diagramType: "concept",
  },
  nodes: [
    {
      id: "sunlight",
      label: "Sunlight",
      nodeType: "external",
      description: "Mostly red and blue light; green is reflected, which is why leaves look green.",
    },
    {
      id: "water",
      label: "Water (H₂O)",
      nodeType: "data",
      description: "Pulled up from the roots through the stem.",
    },
    {
      id: "co2",
      label: "Carbon dioxide",
      nodeType: "data",
      description: "Enters through tiny pores called stomata on the underside of the leaf.",
    },
    {
      id: "light-reactions",
      label: "Light reactions",
      nodeType: "process",
      description: "In the thylakoid membranes: light energy splits water and charges up energy carriers.",
      payload: {
        kind: "markdown",
        notes:
          "Chlorophyll absorbs a photon and an electron jumps to a higher energy level. Passing that electron along a chain of proteins pumps hydrogen ions, which drive the enzyme that makes **ATP**. The electron ends up on **NADPH**.\n\nTo replace the lost electrons, the plant splits water, and the leftover oxygen is released.",
        formulas: [{ tex: "2\\,\\mathrm{H_2O} \\xrightarrow{\\text{light}} 4\\,\\mathrm{H^+} + 4\\,e^- + \\mathrm{O_2}", label: "Water splitting" }],
      },
    },
    {
      id: "carriers",
      label: "ATP + NADPH",
      nodeType: "concept",
      description: "Short-lived energy carriers, like charged batteries shuttling between the two stages.",
    },
    {
      id: "calvin",
      label: "Calvin cycle",
      nodeType: "process",
      description: "In the stroma: uses the charged carriers to fix CO₂ into sugar.",
      payload: {
        kind: "markdown",
        notes: "It doesn't need light directly, but it stops within minutes in the dark because it runs out of ATP and NADPH. Drill in to see its three phases.",
      },
      subDiagram: {
        meta: {
          title: "Inside the Calvin cycle",
          summary: "Three CO₂ molecules go in per turn; it takes two turns to make one glucose-sized sugar.",
          domainTag: "biology",
          diagramType: "concept",
        },
        nodes: [
          { id: "fixation", label: "Carbon fixation", nodeType: "process", description: "The enzyme `RuBisCO` attaches CO₂ to a 5-carbon sugar." },
          { id: "reduction", label: "Reduction", nodeType: "process", description: "ATP and NADPH turn the result into G3P, a 3-carbon sugar." },
          { id: "regeneration", label: "Regeneration", nodeType: "process", description: "Most G3P is recycled to rebuild the 5-carbon starter molecule." },
          { id: "g3p", label: "G3P out", nodeType: "end", description: "One in six G3P leaves the cycle to build glucose." },
        ],
        edges: [
          { id: "fix-red", source: "fixation", target: "reduction", dataFlowType: "data", label: "3-PGA" },
          { id: "red-regen", source: "reduction", target: "regeneration", dataFlowType: "data", label: "5 of 6 G3P" },
          { id: "regen-fix", source: "regeneration", target: "fixation", dataFlowType: "data", label: "RuBP" },
          { id: "red-out", source: "reduction", target: "g3p", dataFlowType: "data", label: "1 of 6" },
        ],
        steps: [
          { stepNumber: 1, activeNodeIds: ["fixation"], activeEdgeIds: [], narration: "RuBisCO grabs a CO₂ molecule and bonds it to RuBP. It is probably the most abundant protein on Earth." },
          { stepNumber: 2, activeNodeIds: ["fixation", "reduction"], activeEdgeIds: ["fix-red"], narration: "ATP and NADPH from the light reactions are spent here to make G3P.", stateSnapshot: { ATP: -9, NADPH: -6, "G3P made": 6 } },
          { stepNumber: 3, activeNodeIds: ["reduction", "regeneration", "g3p"], activeEdgeIds: ["red-regen", "red-out", "regen-fix"], narration: "Five G3P rebuild the starter molecule so the cycle can turn again; one is profit the plant keeps.", stateSnapshot: { "G3P kept": 1 } },
        ],
      },
    },
    {
      id: "glucose",
      label: "Glucose",
      nodeType: "end",
      description: "Stored as starch or used to build cellulose, the plant's main structural material.",
      payload: {
        kind: "markdown",
        notes: "Overall, six carbon dioxide and six water molecules become one glucose and six oxygen.",
        formulas: [{ tex: "6\\,\\mathrm{CO_2} + 6\\,\\mathrm{H_2O} \\xrightarrow{\\text{light}} \\mathrm{C_6H_{12}O_6} + 6\\,\\mathrm{O_2}", label: "Photosynthesis, net" }],
      },
    },
    { id: "oxygen", label: "Oxygen (O₂)", nodeType: "end", description: "A by-product of splitting water, released through the stomata." },
  ],
  edges: [
    { id: "sun-light", source: "sunlight", target: "light-reactions", dataFlowType: "data", label: "photons" },
    { id: "water-light", source: "water", target: "light-reactions", dataFlowType: "data", label: "electrons" },
    { id: "light-o2", source: "light-reactions", target: "oxygen", dataFlowType: "data", label: "by-product" },
    { id: "light-carriers", source: "light-reactions", target: "carriers", dataFlowType: "data", label: "charges" },
    { id: "carriers-calvin", source: "carriers", target: "calvin", dataFlowType: "data", label: "energy" },
    { id: "co2-calvin", source: "co2", target: "calvin", dataFlowType: "data", label: "carbon" },
    { id: "calvin-glucose", source: "calvin", target: "glucose", dataFlowType: "data", label: "sugar" },
  ],
  steps: [
    {
      stepNumber: 1,
      title: "Catch light",
      activeNodeIds: ["sunlight", "light-reactions"],
      activeEdgeIds: ["sun-light"],
      narration: "Chlorophyll in the leaf absorbs sunlight. Each photon kicks an electron into a high-energy state.",
      stateSnapshot: { "excited electrons": "rising", "H₂O used": 0, "O₂ released": 0 },
    },
    {
      stepNumber: 2,
      title: "Split water",
      activeNodeIds: ["water", "light-reactions", "oxygen"],
      activeEdgeIds: ["water-light", "light-o2"],
      narration: "To replace those electrons, the plant splits water. The oxygen we breathe is the leftover.",
      stateSnapshot: { "H₂O used": 2, "O₂ released": 1 },
    },
    {
      stepNumber: 3,
      title: "Charge carriers",
      activeNodeIds: ["light-reactions", "carriers"],
      activeEdgeIds: ["light-carriers"],
      narration: "The captured energy is stored in two carrier molecules, ATP and NADPH, like charging batteries.",
      stateSnapshot: { "H₂O used": 2, "O₂ released": 1, ATP: 3, NADPH: 2 },
    },
    {
      stepNumber: 4,
      title: "Fix carbon",
      activeNodeIds: ["carriers", "co2", "calvin"],
      activeEdgeIds: ["carriers-calvin", "co2-calvin"],
      narration: "In the Calvin cycle those batteries power the assembly of CO₂ from the air into sugar. Drill in to see how.",
      stateSnapshot: { ATP: 0, NADPH: 0, "CO₂ fixed": 3 },
    },
    {
      stepNumber: 5,
      title: "Make sugar",
      activeNodeIds: ["calvin", "glucose"],
      activeEdgeIds: ["calvin-glucose"],
      narration: "The sugar becomes glucose, food the plant burns for energy or builds into its stems and leaves.",
      stateSnapshot: { "CO₂ fixed": 6, glucose: 1 },
    },
  ],
};
