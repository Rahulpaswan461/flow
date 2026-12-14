import { lintDiagram } from "@flow-diagram/schema";
import { describe, expect, it } from "vitest";
import { twoSumDiagram } from "../data/two-sum";
import { fixPrompt, systemPrompt, userPrompt } from "../lib/explain/prompt";
import { arrayViews, gradeQuiz, narrationParts, numericSeries, quizFor } from "../lib/learn";

describe("learning helpers", () => {
  it("marks the sentence that explains why", () => {
    const parts = narrationParts("We store 3. That way a later number can find it. Then we move on.");
    expect(parts.find((p) => p.why)).toBeUndefined();
    const why = narrationParts("We store 3 → 0. We do this because a later 12 needs to find it.");
    expect(why[1]?.why).toBe(true);
  });

  it("draws arrays with pointers attached to the right cells", () => {
    const { arrays, pointerKeys } = arrayViews({ nums: [3, 8, 11], left: 0, right: 2, best: 9 });
    expect(arrays).toHaveLength(1);
    expect(arrays[0]!.pointers.get(0)).toEqual(["left"]);
    expect(arrays[0]!.pointers.get(2)).toEqual(["right"]);
    expect(pointerKeys.has("best")).toBe(false);
  });

  it("collects numeric history for sparklines", () => {
    const s = numericSeries(twoSumDiagram.steps, 4);
    expect(s.get("need")).toEqual([12, 12, 7, 4]);
  });

  it("asks a checkpoint question when there is one, otherwise 'click the next node'", () => {
    const steps = twoSumDiagram.steps;
    expect(quizFor(steps, 2)?.mode).toBe("choice");
    expect(quizFor(steps, 1)?.mode).toBe("node");
    expect(gradeQuiz(quizFor(steps, 2)!, steps, 0).correct).toBe(true);
    expect(gradeQuiz(quizFor(steps, 1)!, steps, "walk").correct).toBe(true);
    expect(gradeQuiz(quizFor(steps, 1)!, steps, "result").correct).toBe(false);
  });
});

describe("pedagogy in generation", () => {
  it("the Two Sum template follows every rule", () => {
    expect(lintDiagram(twoSumDiagram)).toEqual([]);
  });

  it("puts the rules in the system prompt and nudges by input type", () => {
    expect(systemPrompt()).toMatch(/VISUAL PEDAGOGY RULES/);
    expect(userPrompt({ source: "code", material: "def f(nums, target):\n  left, right = 0, 1\n  while left < right: pass", audience: "developer" })).toMatch(/recipe A, choose a small sample input/);
    expect(userPrompt({ source: "topic", material: "Design a chat system with a message queue", audience: "developer" })).toMatch(/recipe B/);
  });

  it("sends quality notes back in the fix-up turn", () => {
    const p = fixPrompt([], [{ rule: "edge-label", path: "edges.0", message: "Edge 'a' has no label." }]);
    expect(p).toMatch(/breaks some of the visual pedagogy rules/);
    expect(p).toMatch(/edges.0: Edge 'a' has no label/);
  });
});
