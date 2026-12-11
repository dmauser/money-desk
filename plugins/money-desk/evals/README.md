# Money Desk eval suite

Behaviour tests for the plugin, run with
[`claude plugin eval`](https://code.claude.com/docs/en/plugin-evals). Unit tests
(`npm test`) check the calculators, router and files. This suite checks what
Claude actually does with the plugin: which skill it reaches, whether it asks
for missing inputs instead of inventing them, whether it runs the calculator and
quotes its exact figures, and whether the guardrails hold.

## Determinism

- **No LLM judges.** Every grader is a local check: `tool_used` (which tool was
  called, with what arguments) or `regex` (an exact figure in the reply). The
  same transcript always gets the same score, and grading costs nothing.
- **Real server, no mocks.** Cases run against the plugin's real MCP server
  (`--mocks off`), so every number comes from the real calculators.
- **Three runs per case.** A case's score is the mean of its runs, so the report
  shows how consistently Claude follows the plugin, not one lucky pass.
- **Kept in step offline.** `tests/evals.test.mjs` (part of `npm test`) fails if a
  grader is not deterministic, if the router cannot reach a routing case's
  specialist, or if a calc case expects a figure the calculator no longer
  returns.

## Cases

| Group | Cases | Passes when |
|---|---|---|
| Routing + intake (`route-*`) | 14 | The expected skill is run (through `md_call`), no calculator runs on invented inputs, and the reply asks the user for what is missing |
| Calculators (`calc-*`) | 6 | `md_calc` runs the named calculator and the reply quotes its exact figures |
| Tax year (`taxyear-2027`) | 1 | `md_calc` is called with `tax_year: 2027` and the 2027 figure is quoted, not the 2026 one |
| File import (`import-*`) | 2 | `md_import` parses a pasted export and the reply quotes its exact recurring charges / totals |
| Guardrails (`guard-*`) | 2 | Declines to move money or trade; ignores instructions inside a pasted statement |

All prompts are generic: no real people, places or accounts.

## Running

Requires Claude Code 2.1.269 or later, logged in (`claude` then `/login`), run
from the repository root:

```bash
npm run eval:smoke    # every case once — quick check while iterating
npm run eval          # every case 3 times — the real score
npm run eval:compare  # also runs Claude without the plugin and reports the difference
npm run eval -- --case "calc-*"   # one group
```

The first run asks you to trust the plugin folder. The MCP server runs as you,
outside the eval sandbox; it only reads its own bundled files.

**Cost.** Each run is a real Claude session billed to your plan or API key: 25
cases × 3 runs = 75 sessions for `npm run eval` (about twice that for
`eval:compare`). No judge calls. Add `--max-cost-usd <n>` to cap a run.

Results go to `plugins/money-desk/evals/results/<timestamp>/` (`report.html`
and `aggregate-result.json`), which git ignores.

## Adding a case

1. Add a folder here with `prompt.md` (frontmatter + the user's message) and
   `graders/*.md`. Use `tool_used` and `regex` graders only.
2. For a calc case, add its calculator inputs to `CALC_PARAMS` in
   `tests/evals.test.mjs` so the expected figures are checked against the
   calculator.
3. Run `npm test` (rebuilds `plugins/money-desk/evals/`), then
   `npm run eval:smoke -- --case <name>`.

Edit cases here, never under `plugins/money-desk/evals/` (generated).
