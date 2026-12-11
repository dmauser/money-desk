// The `claude plugin eval` suite under claude-plugin/evals/ must stay
// deterministic and in step with the calculators:
//
//  - every grader is a local check (tool_used, tool_order, regex, file_exists),
//    never an LLM judge, so the same transcript always gets the same score;
//  - every figure a calc case expects to see quoted is exactly what the
//    calculator returns today for the inputs written in the prompt. If a
//    calculator changes, this test fails here (free, offline) instead of the
//    eval failing later (paid, slow).

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadFacts, ROUTES } from "../extensions/money-desk/registry.mjs";
import { runCalculator } from "../extensions/money-desk/calculators.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const EVALS = join(REPO, "claude-plugin", "evals");
const TOOL_PREFIX = "mcp__plugin_money-desk_money-desk__";
const DETERMINISTIC = new Set(["tool_used", "tool_order", "regex", "file_exists"]);

// Frontmatter is flat `key: value` lines; values may be '…'-quoted YAML scalars.
function frontmatter(text) {
    const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n/g, "\n"));
    assert.ok(m, "missing frontmatter");
    const out = {};
    for (const line of m[1].split("\n")) {
        const kv = /^([a-z_]+):\s*(.*)$/.exec(line);
        if (!kv) continue;
        let v = kv[2];
        if (/^'.*'$/.test(v)) v = v.slice(1, -1).replace(/''/g, "'");
        out[kv[1]] = v;
    }
    return { meta: out, body: m[2] };
}

const CASES = readdirSync(EVALS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== "results" && e.name !== "mocks")
    .map((e) => {
        const dir = join(EVALS, e.name);
        const prompt = frontmatter(readFileSync(join(dir, "prompt.md"), "utf8"));
        const gdir = join(dir, "graders");
        const graders = existsSync(gdir)
            ? readdirSync(gdir).map((f) => ({ name: f.replace(/\.md$/, ""), ...frontmatter(readFileSync(join(gdir, f), "utf8")).meta }))
            : [];
        return { name: e.name, prompt, graders };
    });

test("the eval suite has cases", () => {
    assert.ok(CASES.length >= 20, `only ${CASES.length} cases`);
});

for (const c of CASES) {
    test(`eval ${c.name}: graders are deterministic and well-formed`, () => {
        assert.ok(c.graders.length > 0, "no graders");
        assert.ok(c.prompt.body.trim().length > 0, "empty prompt");
        for (const g of c.graders) {
            assert.ok(DETERMINISTIC.has(g.type), `${g.name}: type ${g.type} is not deterministic`);
            if (g.type === "regex") assert.doesNotThrow(() => new RegExp(g.pattern, g.flags ?? ""), `${g.name}: bad regex`);
            if (g.type === "tool_used") assert.ok(g.tool?.startsWith(TOOL_PREFIX), `${g.name}: tool must be a money-desk MCP tool`);
        }
    });
}

// The router must reach the specialist that owns each routing case's skill,
// from the prompt alone — the deterministic half of every routing eval.
const PREFIXES = new Set(ROUTES.map((r) => r.prefix));
for (const c of CASES.filter((c) => c.name.startsWith("route-"))) {
    test(`eval ${c.name}: md_route reaches the expected specialist`, () => {
        const g = c.graders.find((g) => g.name === "reaches-skill");
        assert.match(g.tool, /__md_call$/, "skills run through md_call");
        const prefix = /(md_[a-z]{2})_skill_/.exec(g.input_match ?? "")?.[1];
        assert.ok(PREFIXES.has(prefix), `unknown prefix ${prefix}`);
        const matched = ROUTES.filter((r) => r.trigger.test(c.prompt.body)).map((r) => r.prefix);
        assert.ok(matched.includes(prefix), `router matched [${matched}] for: ${c.prompt.body.trim()}`);
    });
}

// Calculator inputs written in each calc case's prompt, as md_calc params.
const CALC_PARAMS = {
    "calc-loan-payment": ["loan_amortization", { principal_usd: 30000, rate_pct: 7.5, term_months: 60 }],
    "calc-refinance": ["refinance", { current: { balance_usd: 380000, rate_pct: 6.75, months_remaining: 324 }, proposed: { rate_pct: 5.5, term_months: 360, closing_costs_usd: 6500 }, hold_months: 84 }],
    "calc-debt-payoff": ["debt_payoff", {
        debts: [
            { name: "Visa", balance_usd: 6000, apr_pct: 24.99, min_payment_usd: 150 },
            { name: "Store card", balance_usd: 1200, apr_pct: 29.99, min_payment_usd: 40 },
            { name: "Car loan", balance_usd: 14000, apr_pct: 6.9, min_payment_usd: 350 },
        ],
        monthly_budget_usd: 1000, method_preference: "avalanche", start_yyyy_mm: "2027-01",
    }],
    "calc-rmd": ["rmd", { birth_year: 1951, age_at_year_end: 75, accounts: [{ name: "IRA", type: "traditional_ira", prior_year_end_balance_usd: 500000 }] }],
    "calc-savings-goal": ["savings_goal", { target_usd: 60000, saved_usd: 10000, months: 36, annual_real_return_pct: 4 }],
    "calc-federal-tax-2026": ["federal_income_tax", { taxable_income_usd: 180000, filing_status: "mfj" }, 2026],
    "taxyear-2027": ["federal_income_tax", { taxable_income_usd: 180000, filing_status: "mfj" }, 2027],
};

// How a figure reads in a reply: 2552.08 → "2,552.08"; months/dates as given.
function renderings(result) {
    const out = [];
    (function walk(v) {
        if (typeof v === "number") {
            out.push(String(v), `${v}%`, v.toLocaleString("en-US", { maximumFractionDigits: 2 }), v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
        } else if (typeof v === "string") out.push(v);
        else if (v && typeof v === "object") Object.values(v).forEach(walk);
    })(result);
    return out;
}

const DATE_WORDS = { "2028-12": "December 2028" };

for (const [name, [calc, params, year]] of Object.entries(CALC_PARAMS)) {
    test(`eval ${name}: expected figures are what ${calc} returns`, async () => {
        const c = CASES.find((c) => c.name === name);
        assert.ok(c, `case ${name} missing`);
        const runs = c.graders.find((g) => g.type === "tool_used" && /md_calc$/.test(g.tool) && g.input_match?.includes("calculator"));
        if (runs) assert.match(`"calculator":"${calc}"`, new RegExp(runs.input_match));
        const out = runCalculator(calc, params, await loadFacts(year ?? 2026));
        const result = JSON.parse(out.split("```json")[1].split("```")[0]).result;
        const texts = renderings(result);
        for (const s of [...texts]) if (DATE_WORDS[s]) texts.push(DATE_WORDS[s]);
        texts.push(`${result.avalanche?.months} months`);
        for (const g of c.graders.filter((g) => g.type === "regex")) {
            const re = new RegExp(g.pattern, g.flags ?? "");
            const hit = texts.some((t) => re.test(t));
            if (g.match === "not_contains") assert.ok(!hit, `${g.name}: /${g.pattern}/ matches the calculator output but must not`);
            else assert.ok(hit, `${g.name}: /${g.pattern}/ matches none of the ${calc} figures`);
        }
    });
}

// Import cases: the CSV pasted in the prompt, run through md_import, must
// produce every figure the case expects to see quoted.
import { importStatement } from "../extensions/money-desk/importers.mjs";

for (const c of CASES.filter((c) => c.name.startsWith("import-"))) {
    test(`eval ${c.name}: expected figures are what md_import returns`, () => {
        const csv = c.prompt.body.split("\n").filter((l) => l.includes(",") && !/[?.]$/.test(l.trim())).join("\n");
        const out = importStatement({ text: csv });
        const texts = renderings(out);
        for (const g of c.graders.filter((g) => g.type === "regex")) {
            assert.ok(texts.some((t) => new RegExp(g.pattern, g.flags ?? "").test(t)), `${g.name}: /${g.pattern}/ matches none of the md_import figures`);
        }
    });
}
