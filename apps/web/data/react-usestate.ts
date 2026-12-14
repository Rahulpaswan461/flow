import type { Diagram } from "@flow-diagram/schema";

/** Template: a code flow. Same content as packages/mcp-server/examples/react-usestate.json. */
export const reactUseStateDiagram: Diagram = {
  "schemaVersion": "1.0",
  "meta": {
    "title": "What happens when you call setCount in React",
    "summary": "Calling a state setter doesn't change the variable right away. React queues an update, re-runs your component, diffs the result and commits only what changed to the DOM.",
    "domainTag": "react",
    "diagramType": "flowchart"
  },
  "nodes": [
    {
      "id": "click",
      "label": "Button click",
      "nodeType": "start",
      "description": "The user clicks; React's event system calls `handleClick`."
    },
    {
      "id": "handler",
      "label": "handleClick",
      "nodeType": "process",
      "payload": {
        "kind": "code",
        "language": "tsx",
        "file": "src/Counter.tsx",
        "lineNumbers": {
          "start": 4,
          "end": 8
        },
        "highlightLines": [
          6
        ],
        "snippet": "export function Counter() {\n  const [count, setCount] = useState(0);\n  const handleClick = () => setCount((c) => c + 1);\n  return <button onClick={handleClick}>{count}</button>;\n}"
      }
    },
    {
      "id": "queue",
      "label": "Update queue",
      "nodeType": "data",
      "description": "The updater function is queued on the hook, not applied yet."
    },
    {
      "id": "render",
      "label": "Re-render Counter",
      "nodeType": "process",
      "description": "React calls `Counter()` again; `useState` returns the new value."
    },
    {
      "id": "diff",
      "label": "Reconcile",
      "nodeType": "decision",
      "payload": {
        "kind": "markdown",
        "notes": "React compares the new element tree with the previous one and marks only the text node inside the button as changed."
      }
    },
    {
      "id": "commit",
      "label": "Commit to DOM",
      "nodeType": "end",
      "description": "One DOM text update: `0` becomes `1`."
    }
  ],
  "edges": [
    {
      "id": "e1",
      "source": "click",
      "target": "handler",
      "dataFlowType": "event",
      "label": "onClick"
    },
    {
      "id": "e2",
      "source": "handler",
      "target": "queue",
      "dataFlowType": "data",
      "label": "c => c + 1"
    },
    {
      "id": "e3",
      "source": "queue",
      "target": "render",
      "dataFlowType": "control",
      "label": "schedules"
    },
    {
      "id": "e4",
      "source": "render",
      "target": "diff",
      "dataFlowType": "data",
      "label": "new tree"
    },
    {
      "id": "e5",
      "source": "diff",
      "target": "commit",
      "dataFlowType": "control",
      "label": "1 change"
    }
  ],
  "steps": [
    {
      "stepNumber": 1,
      "title": "Click",
      "activeNodeIds": [
        "click",
        "handler"
      ],
      "activeEdgeIds": [
        "e1"
      ],
      "narration": "The click runs handleClick.",
      "stateSnapshot": {
        "count": 0,
        "queued": 0,
        "domWrites": 0
      }
    },
    {
      "stepNumber": 2,
      "title": "Queue update",
      "activeNodeIds": [
        "handler",
        "queue"
      ],
      "activeEdgeIds": [
        "e2"
      ],
      "narration": "setCount does not change count right now. It queues the updater function.",
      "stateSnapshot": {
        "count": 0,
        "queued": 1,
        "domWrites": 0
      }
    },
    {
      "stepNumber": 3,
      "title": "Re-render",
      "activeNodeIds": [
        "queue",
        "render"
      ],
      "activeEdgeIds": [
        "e3"
      ],
      "narration": "React re-runs Counter. This time useState applies the queue and returns 1.",
      "stateSnapshot": {
        "count": 1,
        "queued": 0,
        "domWrites": 0
      }
    },
    {
      "stepNumber": 4,
      "title": "Diff and commit",
      "activeNodeIds": [
        "render",
        "diff",
        "commit"
      ],
      "activeEdgeIds": [
        "e4",
        "e5"
      ],
      "narration": "Only the button text differs, so React makes a single DOM update.",
      "stateSnapshot": {
        "count": 1,
        "queued": 0,
        "domWrites": 1
      }
    }
  ]
};
