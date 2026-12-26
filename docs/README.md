# Index of documents

Purpose of the project: a lightweight sketch tool for UI modeling (mobile + webpage) — draw fast, add descriptions, output Markdown that an AI agent can build from. Details: "Overview" in [`../CLAUDE.md`](../CLAUDE.md), "Scope" in [`../README.md`](../README.md).

The only index. When you add a document, add a line here.

| File | Contents |
| --- | --- |
| [../CLAUDE.md](../CLAUDE.md) | Overview, rules of this project |
| [design.md](design.md) | Design decisions, data model and the rule for tests. Read it before changing code |
| [../README.md](../README.md) | For users: scope, usage, features, output format, MCP server, tests |
| [../examples/README.md](../examples/README.md) | The three complete examples (sketch, export, implementation) |
| [tasks.md](tasks.md) | Task ledger: the source of truth for state, dependencies and acceptance |
| [ledger-format.md](ledger-format.md) | Format of the ledger |
| [tasks-archive.md](tasks-archive.md) | Finished tasks moved out of the ledger |
| [handoff.md](handoff.md) | Entry point for resuming a session. How to find the state, not the state itself |
| [review-profile.md](review-profile.md) | Values of this project that a review needs. The user decides them |
| [../AGENTS.md](../AGENTS.md) | Entry point for agents other than Claude Code; points to the rules |
| [../.claude/rules/work.md](../.claude/rules/work.md) | Rules of work, from the project template |
| [../memory/MEMORY.md](../memory/MEMORY.md) | Index of the auto-memory: lessons learned |
| [../pending-decision/](../pending-decision/) | Every question (`T-*.md`) and report (`report-*.md`) now waiting for the user; how to write them: [README.md](../pending-decision/README.md) |
| [../reference/README.md](../reference/README.md) | Inventory of the material to read |
| [../third_party/README.md](../third_party/README.md) | Inventory of external code and how to treat it |

## Where to put things

- `docs/` holds design and operation documents. Keep it flat; a project that had folders before keeps them, and lists each folder or its own index above.
- When procedures or plans multiply, add a folder per kind and list it above.
- Material to read goes to `../reference/`, external code to `../third_party/`.
- Raw answers from outside research go to `research/` (list it above when created). Only what was verified moves into a document.
