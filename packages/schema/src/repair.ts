import { CheckpointSchema, type Diagram, DiagramEdgeSchema, type DiagramLevel, DiagramMetaSchema, type DiagramNode, DiagramSchema, DiagramStepSchema } from "./diagram.js";
import { SCHEMA_VERSION, SUPPORTED_SCHEMA_VERSIONS } from "./limits.js";
import type { DiagramIssue } from "./parse.js";
import { CodePayloadSchema, FormulaSchema, MarkdownPayloadSchema } from "./payload.js";

/**
 * Lenient entry point for diagrams written by LLMs or people.
 *
 * `parseDiagram` is strict. `repairDiagram` first applies *safe* fixes, ones
 * that drop or renumber broken references but never invent content, then
 * validates strictly. Anything it can't fix safely (a missing label, 9 nodes
 * on a level, nesting too deep) is still reported as an issue, because
 * guessing there would change what the diagram says.
 */
export type RepairResult =
  | { success: true; data: Diagram; fixes: string[] }
  | { success: false; issues: DiagramIssue[]; fixes: string[] };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const keysOf = (schema: { shape: object }) => new Set(Object.keys(schema.shape));

const ROOT_KEYS = new Set(["schemaVersion", "meta", "nodes", "edges", "steps"]);
const LEVEL_KEYS = new Set(["meta", "nodes", "edges", "steps"]);
const NODE_KEYS = new Set(["id", "label", "description", "nodeType", "payload", "subDiagram"] satisfies (keyof DiagramNode)[]);
const META_KEYS = keysOf(DiagramMetaSchema);
const EDGE_KEYS = keysOf(DiagramEdgeSchema);
const STEP_KEYS = keysOf(DiagramStepSchema);
const PAYLOAD_KEYS = { code: keysOf(CodePayloadSchema), markdown: keysOf(MarkdownPayloadSchema) } as const;
const FORMULA_KEYS = keysOf(FormulaSchema);
const RANGE_KEYS = new Set(["start", "end"]);

class Fixer {
  readonly fixes: string[] = [];
  note(where: string, what: string) {
    this.fixes.push(where ? `${where}: ${what}` : what);
  }

  /** Copy only known keys; report the rest. */
  pick(obj: Obj, allowed: Set<string>, where: string): Obj {
    const out: Obj = {};
    const dropped: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (allowed.has(k)) out[k] = v;
      else dropped.push(k);
    }
    if (dropped.length) this.note(where, `removed unknown field${dropped.length > 1 ? "s" : ""} ${dropped.map((k) => `"${k}"`).join(", ")}`);
    return out;
  }

  level(raw: Obj, where: string, root: boolean): Obj {
    const level = this.pick(raw, root ? ROOT_KEYS : LEVEL_KEYS, where || "(root)");
    const at = (p: string) => (where ? `${where}.${p}` : p);

    if (isObj(level.meta)) level.meta = this.pick(level.meta, META_KEYS, at("meta"));
    if (isObj(level.meta) && typeof level.meta.domainTag === "string") {
      const slug = level.meta.domainTag.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      if (slug && slug !== level.meta.domainTag) {
        this.note(at("meta.domainTag"), `"${level.meta.domainTag}" → "${slug}"`);
        level.meta.domainTag = slug;
      }
    }

    // Nodes: drop non-objects and duplicate ids (first one wins).
    const nodeIds = new Set<string>();
    if (Array.isArray(level.nodes)) {
      level.nodes = level.nodes.flatMap((n, i) => {
        if (!isObj(n)) {
          this.note(at(`nodes.${i}`), "removed a node that was not an object");
          return [];
        }
        if (typeof n.id === "string" && nodeIds.has(n.id)) {
          this.note(at(`nodes.${i}`), `removed duplicate node id "${n.id}"`);
          return [];
        }
        if (typeof n.id === "string") nodeIds.add(n.id);
        return [this.node(n, at(`nodes.${i}`))];
      });
    }

    // Edges: need both ends on this level; ids get filled in and de-duplicated.
    const edgeIds = new Set<string>();
    if (Array.isArray(level.edges)) {
      level.edges = level.edges.flatMap((e, i) => {
        const w = at(`edges.${i}`);
        if (!isObj(e)) {
          this.note(w, "removed an edge that was not an object");
          return [];
        }
        const edge = this.pick(e, EDGE_KEYS, w);
        for (const end of ["source", "target"] as const) {
          if (typeof edge[end] !== "string" || !nodeIds.has(edge[end])) {
            this.note(w, `removed edge: ${end} "${String(edge[end])}" is not a node on this level`);
            return [];
          }
        }
        let id = typeof edge.id === "string" && edge.id ? edge.id : `${edge.source as string}-to-${edge.target as string}`;
        if (id !== edge.id) this.note(w, `added missing id "${id}"`);
        if (edgeIds.has(id) || nodeIds.has(id)) {
          const base = id;
          for (let n = 2; edgeIds.has(id) || nodeIds.has(id); n++) id = `${base}-${n}`;
          this.note(w, `renamed duplicate id "${base}" → "${id}"`);
        }
        edge.id = id;
        edgeIds.add(id);
        if (edge.animated !== undefined && typeof edge.animated !== "boolean") {
          delete edge.animated;
          this.note(w, "removed non-boolean animated");
        }
        return [edge];
      });
    }

    // Steps: fix their order and numbering, drop dangling ids.
    if (Array.isArray(level.steps)) {
      const steps = level.steps.filter((s, i) => {
        if (!isObj(s)) this.note(at(`steps.${i}`), "removed a step that was not an object");
        return isObj(s);
      }) as Obj[];
      // Re-order only when the numbers are a clean permutation of 1..n (steps
      // listed out of order). Otherwise array order is the better signal.
      const nums = steps.map((s) => s.stepNumber);
      const permutation = nums.length > 0 && [...nums].sort((a, b) => Number(a) - Number(b)).every((n, i) => n === i + 1);
      if (permutation) {
        const sorted = [...steps].sort((a, b) => (a.stepNumber as number) - (b.stepNumber as number));
        if (sorted.some((s, i) => s !== steps[i])) this.note(at("steps"), "re-ordered steps by stepNumber");
        steps.splice(0, steps.length, ...sorted);
      }
      level.steps = steps.map((s, i) => {
        const w = at(`steps.${i}`);
        const step = this.pick(s, STEP_KEYS, w);
        if (step.stepNumber !== i + 1) {
          this.note(w, `stepNumber ${String(step.stepNumber)} → ${i + 1}`);
          step.stepNumber = i + 1;
        }
        step.activeNodeIds = this.refs(step.activeNodeIds, nodeIds, `${w}.activeNodeIds`, "node");
        step.activeEdgeIds = this.refs(step.activeEdgeIds, edgeIds, `${w}.activeEdgeIds`, "edge");
        // A quiz question is optional extra; a broken one is dropped rather than blocking the diagram.
        if (step.checkpoint !== undefined && !CheckpointSchema.safeParse(step.checkpoint).success) {
          this.note(`${w}.checkpoint`, "removed an invalid quiz question");
          delete step.checkpoint;
        }
        return step;
      });
    }
    return level;
  }

  refs(value: unknown, known: Set<string>, where: string, kind: string): unknown {
    if (value === undefined) {
      this.note(where, "was missing; set to []");
      return [];
    }
    if (!Array.isArray(value)) return value; // let validation explain
    const seen = new Set<string>();
    const kept: string[] = [];
    const dropped: string[] = [];
    for (const id of value) {
      if (typeof id === "string" && known.has(id) && !seen.has(id)) {
        kept.push(id);
        seen.add(id);
      } else if (!(typeof id === "string" && seen.has(id))) dropped.push(String(id));
    }
    if (dropped.length) this.note(where, `removed unknown ${kind} id${dropped.length > 1 ? "s" : ""} ${dropped.map((d) => `"${d}"`).join(", ")}`);
    if (kept.length < value.length - dropped.length) this.note(where, "removed duplicate ids");
    return kept;
  }

  node(raw: Obj, where: string): Obj {
    const node = this.pick(raw, NODE_KEYS, where);
    if (isObj(node.payload)) node.payload = this.payload(node.payload, `${where}.payload`);
    if (isObj(node.subDiagram)) node.subDiagram = this.level(node.subDiagram, `${where}.subDiagram`, false);
    else if (node.subDiagram === null) {
      delete node.subDiagram;
      this.note(where, "removed empty subDiagram");
    }
    return node;
  }

  payload(raw: Obj, where: string): Obj {
    const kind = raw.kind;
    if (kind !== "code" && kind !== "markdown") return raw; // validation reports it
    const p = this.pick(raw, PAYLOAD_KEYS[kind], where);
    if (kind === "markdown" && Array.isArray(p.formulas)) {
      p.formulas = p.formulas.map((f, i) => (isObj(f) ? this.pick(f, FORMULA_KEYS, `${where}.formulas.${i}`) : f));
    }
    if (kind === "code") {
      if (typeof p.language === "string" && p.language !== p.language.toLowerCase()) {
        this.note(where, `language "${p.language}" → "${p.language.toLowerCase()}"`);
        p.language = p.language.toLowerCase();
      }
      if (isObj(p.lineNumbers)) {
        const r = this.pick(p.lineNumbers, RANGE_KEYS, `${where}.lineNumbers`);
        if (typeof r.start === "number" && typeof r.end === "number" && r.end < r.start) {
          [r.start, r.end] = [r.end, r.start];
          this.note(`${where}.lineNumbers`, "swapped start and end");
        }
        p.lineNumbers = r;
        if (Array.isArray(p.highlightLines) && typeof r.start === "number" && typeof r.end === "number") {
          const inRange = p.highlightLines.filter((l) => typeof l === "number" && l >= (r.start as number) && l <= (r.end as number));
          if (inRange.length !== p.highlightLines.length) {
            this.note(`${where}.highlightLines`, "removed lines outside lineNumbers");
            p.highlightLines = inRange;
          }
        }
      }
    }
    return p;
  }
}

export function repairDiagram(input: unknown): RepairResult {
  const fixer = new Fixer();
  let candidate: unknown = input;
  if (isObj(input)) {
    const root = fixer.level(structuredClone(input), "", true);
    if (!(SUPPORTED_SCHEMA_VERSIONS as readonly unknown[]).includes(root.schemaVersion)) {
      fixer.note("schemaVersion", root.schemaVersion === undefined ? `added "${SCHEMA_VERSION}"` : `"${String(root.schemaVersion)}" → "${SCHEMA_VERSION}"`);
      root.schemaVersion = SCHEMA_VERSION;
    }
    candidate = root;
  }

  const result = DiagramSchema.safeParse(candidate);
  if (result.success) return { success: true, data: result.data, fixes: fixer.fixes };
  return {
    success: false,
    fixes: fixer.fixes,
    issues: result.error.issues.map((issue) => ({
      path: issue.path.map(String).join(".") || "(root)",
      message: issue.message,
    })),
  };
}

/** For callers that render without validating: every level, refs filtered. Never throws. */
export function sanitizeLevelRefs<L extends DiagramLevel>(level: L): L {
  const nodeIds = new Set(level.nodes.map((n) => n.id));
  const edges = level.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));
  const edgeIds = new Set(edges.map((e) => e.id));
  return {
    ...level,
    edges,
    steps: level.steps.map((s) => ({
      ...s,
      activeNodeIds: s.activeNodeIds.filter((id) => nodeIds.has(id)),
      activeEdgeIds: s.activeEdgeIds.filter((id) => edgeIds.has(id)),
    })),
  };
}

