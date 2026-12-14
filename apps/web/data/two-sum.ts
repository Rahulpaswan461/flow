import type { Diagram } from "@flow-diagram/schema";

const SOURCE = `def two_sum(nums, target):
    seen = {}                  # value -> index
    for i, num in enumerate(nums):
        need = target - num
        if need in seen:
            return [seen[need], i]
        seen[num] = i
    return []`;

const code = (highlightLines: number[]) => ({
  kind: "code" as const,
  language: "python",
  file: "two_sum.py",
  snippet: SOURCE,
  lineNumbers: { start: 1, end: 8 },
  highlightLines,
});

const NUMS = [3, 8, 11, 4, 7];

/** Template: an algorithm traced with a concrete input, with Predict questions. */
export const twoSumDiagram: Diagram = {
  schemaVersion: "1.1",
  meta: {
    title: "Two Sum in one pass with a hash map",
    summary:
      "Instead of checking every pair (O(n²)), remember each number you've seen in a hash map. For each new number, ask the map whether its partner (target − num) already went by. One pass, O(n).",
    domainTag: "algorithms",
    diagramType: "flowchart",
    sampleInput: "nums = [3, 8, 11, 4, 7], target = 15",
  },
  nodes: [
    {
      id: "init",
      label: "Create the map",
      nodeType: "start",
      description: "An empty `seen` dict will remember every value we pass and its index.",
      payload: code([2]),
    },
    {
      id: "walk",
      label: "Walk the array",
      nodeType: "process",
      description: "Visit each number once, left to right, with its index `i`.",
      payload: code([3]),
    },
    {
      id: "complement",
      label: "Compute the partner",
      nodeType: "process",
      description: "The number that would complete the pair: `need = target - num`.",
      payload: code([4]),
    },
    {
      id: "lookup",
      label: "HashMap lookup",
      nodeType: "decision",
      description: "Is `need` already in `seen`? An O(1) check instead of a second loop.",
      payload: code([5, 7]),
      subDiagram: {
        meta: {
          title: "Why a dict lookup is O(1)",
          summary: "A dict doesn't search. It hashes the key straight to a bucket and checks only what's there.",
          domainTag: "algorithms",
          diagramType: "flowchart",
        },
        nodes: [
          { id: "hash", label: "hash(need)", nodeType: "process", description: "Turn the key into a big integer in constant time." },
          { id: "bucket", label: "Pick a bucket", nodeType: "data", description: "`hash % table_size` points at one slot in the table." },
          { id: "compare", label: "Compare keys", nodeType: "decision", description: "Usually 0 or 1 entries live there, so this is one comparison." },
        ],
        edges: [
          { id: "h-b", source: "hash", target: "bucket", label: "mod table size", dataFlowType: "data" },
          { id: "b-c", source: "bucket", target: "compare", label: "check slot", dataFlowType: "control" },
        ],
        steps: [
          {
            stepNumber: 1,
            title: "Hash the key",
            activeNodeIds: ["hash"],
            activeEdgeIds: [],
            narration: "Python hashes 11 to a number. That's the same work no matter how big the map is.",
            stateSnapshot: { key: 11, hash: 11, slot: "?" },
          },
          {
            stepNumber: 2,
            title: "Jump to the slot",
            activeNodeIds: ["bucket"],
            activeEdgeIds: ["h-b"],
            narration: "The hash picks one slot directly, so we never scan the other entries.",
            stateSnapshot: { key: 11, hash: 11, slot: 3 },
          },
          {
            stepNumber: 3,
            title: "Confirm the match",
            activeNodeIds: ["compare"],
            activeEdgeIds: ["b-c"],
            narration: "One comparison confirms it's really 11. That's why the whole lookup is O(1) on average.",
            stateSnapshot: { key: 11, hash: 11, slot: 3 },
          },
        ],
      },
    },
    {
      id: "result",
      label: "Return the pair",
      nodeType: "end",
      description: "Return the stored index of `need` and the current `i`.",
      payload: code([6]),
    },
  ],
  edges: [
    { id: "init-walk", source: "init", target: "walk", label: "1. start at i = 0", dataFlowType: "control" },
    { id: "walk-comp", source: "walk", target: "complement", label: "2. take nums[i]", dataFlowType: "data" },
    { id: "comp-lookup", source: "complement", target: "lookup", label: "3. ask for need", dataFlowType: "request" },
    { id: "lookup-walk", source: "lookup", target: "walk", label: "miss: store num, i++", dataFlowType: "control" },
    { id: "lookup-result", source: "lookup", target: "result", label: "hit: pair found", dataFlowType: "response", animated: true },
  ],
  steps: [
    {
      stepNumber: 1,
      title: "Set up",
      activeNodeIds: ["init"],
      activeEdgeIds: [],
      narration: "We start with an empty map. It will remember every number we've passed, so we never have to look back through the array.",
      stateSnapshot: { nums: NUMS, target: 15, i: "–", num: "–", need: "–", seen: {} },
    },
    {
      stepNumber: 2,
      title: "First number",
      activeNodeIds: ["walk", "complement"],
      activeEdgeIds: ["init-walk", "walk-comp"],
      narration: "At i = 0 we hold 3, so its partner would be 15 − 3 = 12. We only need to ask one question: have we seen 12?",
      stateSnapshot: { nums: NUMS, target: 15, i: 0, num: 3, need: 12, seen: {} },
    },
    {
      stepNumber: 3,
      title: "Miss, so remember 3",
      activeNodeIds: ["lookup", "walk"],
      activeEdgeIds: ["comp-lookup", "lookup-walk"],
      narration: "12 isn't in the map, so we store 3 → 0 and move on. That way a later number can find 3 instantly.",
      stateSnapshot: { nums: NUMS, target: 15, i: 0, num: 3, need: 12, seen: { "3": 0 } },
      checkpoint: {
        question: "The map is empty and need = 12. What does the lookup do?",
        options: ["Misses, so it stores 3 → 0 and moves on", "Returns [0, 0]", "Scans the rest of the array for 12"],
        answerIndex: 0,
        explanation: "Nothing has been stored yet, so it's a miss. We save 3 so a later 12 could find it.",
      },
    },
    {
      stepNumber: 4,
      title: "8 needs 7",
      activeNodeIds: ["walk", "complement", "lookup"],
      activeEdgeIds: ["walk-comp", "comp-lookup", "lookup-walk"],
      narration: "At i = 1 we hold 8 and need 7. 7 hasn't gone by yet, so we store 8 → 1. Notice we never compare 8 against 3 directly.",
      stateSnapshot: { nums: NUMS, target: 15, i: 1, num: 8, need: 7, seen: { "3": 0, "8": 1 } },
    },
    {
      stepNumber: 5,
      title: "11 needs 4",
      activeNodeIds: ["walk", "complement", "lookup"],
      activeEdgeIds: ["walk-comp", "comp-lookup", "lookup-walk"],
      narration: "At i = 2 we hold 11 and need 4. Another miss, so 11 → 2 goes into the map, ready for whoever needs an 11.",
      stateSnapshot: { nums: NUMS, target: 15, i: 2, num: 11, need: 4, seen: { "3": 0, "8": 1, "11": 2 } },
      checkpoint: {
        question: "i = 2 and num = 11. What is need, and is it in the map yet?",
        options: ["need = 4, not in the map yet", "need = 4, found at index 3", "need = 26, not in the map"],
        answerIndex: 0,
        explanation: "15 − 11 = 4, and 4 sits at index 3, which we haven't reached. The map only knows what's behind us.",
      },
    },
    {
      stepNumber: 6,
      title: "4 needs 11",
      activeNodeIds: ["walk", "complement"],
      activeEdgeIds: ["walk-comp"],
      narration: "At i = 3 we hold 4, so need = 11. We stored 11 one step ago, so this is the moment the map pays off.",
      stateSnapshot: { nums: NUMS, target: 15, i: 3, num: 4, need: 11, seen: { "3": 0, "8": 1, "11": 2 } },
    },
    {
      stepNumber: 7,
      title: "Hit!",
      activeNodeIds: ["lookup"],
      activeEdgeIds: ["comp-lookup"],
      narration: "11 is in the map at index 2. One O(1) lookup found the partner, with no inner loop. Drill into this node to see why it's so fast.",
      stateSnapshot: { nums: NUMS, target: 15, i: 3, num: 4, need: 11, seen: { "3": 0, "8": 1, "11": 2 } },
      checkpoint: {
        question: "need = 11 and the map holds {3: 0, 8: 1, 11: 2}. What happens now?",
        options: ["Return [2, 3]", "Store 4 → 3 and keep going", "Return [3, 2]"],
        answerIndex: 0,
        explanation: "It's a hit: seen[11] = 2 comes first, then the current i = 3.",
      },
    },
    {
      stepNumber: 8,
      title: "Return [2, 3]",
      activeNodeIds: ["result"],
      activeEdgeIds: ["lookup-result"],
      narration: "We return [2, 3] because 11 + 4 = 15. We touched each number at most once, so the whole thing is O(n) time and O(n) space.",
      stateSnapshot: { nums: NUMS, target: 15, i: 3, num: 4, need: 11, seen: { "3": 0, "8": 1, "11": 2 } },
    },
  ],
};
