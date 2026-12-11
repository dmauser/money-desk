// md_facts serves one table per tax year. Skills and calculators name topics
// by their 2026 keys, so every later year's file must carry the same topics and
// keys, and the loader must pick the right year for a given date.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
    DATA_DIR,
    factsYears,
    defaultFactsYear,
    canonicalFactsTopic,
    loadFacts,
    getFactsTopic,
    FactsYearError,
} from "../extensions/money-desk/registry.mjs";
import { CALCULATORS, runCalculator } from "../extensions/money-desk/calculators.mjs";

const read = (y) => JSON.parse(readFileSync(join(DATA_DIR, `facts-${y}.json`), "utf8"));
const base = read(2026);

test("bundled years are discovered and 2026 is the baseline", () => {
    assert.ok(factsYears().includes(2026));
    assert.deepEqual([...factsYears()].sort(), factsYears());
});

test("default year follows the calendar and never runs ahead of it", () => {
    const years = factsYears();
    const last = years[years.length - 1];
    assert.equal(defaultFactsYear(new Date("2026-06-15")), 2026);
    assert.equal(defaultFactsYear(new Date(`${last}-01-01T12:00:00`)), last);
    assert.equal(defaultFactsYear(new Date(`${last + 3}-06-15`)), last, "past the last bundled year: newest table");
    assert.equal(defaultFactsYear(new Date("2020-06-15")), years[0], "before the first bundled year: oldest table");
});

test("topic names map back to the canonical 2026 names", () => {
    assert.equal(canonicalFactsTopic("medicare_2027", 2027), "medicare_2026");
    assert.equal(canonicalFactsTopic("fafsa_and_education_2027_28", 2027), "fafsa_and_education_2026_27");
    assert.equal(canonicalFactsTopic("irs_contribution_limits", 2027), "irs_contribution_limits");
    assert.equal(canonicalFactsTopic("medicare_2026", 2026), "medicare_2026");
});

for (const year of factsYears().filter((y) => y !== 2026)) {
    const raw = read(year);

    test(`facts-${year}.json has the same topics and keys as facts-2026.json`, async () => {
        const facts = await loadFacts(year);
        assert.equal(facts._meta.tax_year, year);
        for (const topic of Object.keys(base).filter((k) => !k.startsWith("_"))) {
            assert.ok(facts[topic], `${year}: missing topic ${topic}`);
            const want = Object.keys(base[topic]).filter((k) => !k.startsWith("_"));
            const have = new Set(Object.keys(facts[topic]));
            const missing = want.filter((k) => !have.has(k));
            assert.deepEqual(missing, [], `${year}: ${topic} is missing keys`);
        }
    });

    test(`facts-${year}.json: every null value is listed as not yet published, and nothing else is`, () => {
        const listed = new Set(Object.keys(raw._meta.not_yet_published ?? {}));
        const nulls = new Set();
        for (const [topic, block] of Object.entries(raw)) {
            if (topic.startsWith("_")) continue;
            for (const [k, v] of Object.entries(block)) if (v === null) nulls.add(`${topic}.${k}`);
        }
        assert.deepEqual([...nulls].sort(), [...listed].sort());
    });

    test(`facts-${year}.json: labels and topic names carry the year`, () => {
        for (const [topic, block] of Object.entries(raw)) {
            if (topic.startsWith("_")) continue;
            assert.ok(!/2026/.test(topic), `${topic} still named for 2026`);
            if (block._label) assert.ok(!/2026/.test(block._label), `${topic} label still says 2026`);
        }
    });

    test(`brackets for ${year} are contiguous and above the prior year's`, async () => {
        const facts = await loadFacts(year);
        const prev = await loadFacts(year - 1);
        for (const key of ["brackets", "brackets_single", "brackets_hoh", "brackets_mfs"]) {
            const rows = facts.income_tax_brackets_mfj_2026[key];
            assert.equal(rows.length, 7);
            rows.forEach((b, i) => {
                assert.equal(b.min, i === 0 ? 0 : rows[i - 1].max, `${key} row ${i} min`);
                if (i < 6) assert.ok(b.max > prev.income_tax_brackets_mfj_2026[key][i].max, `${key} row ${i} did not rise`);
            });
            assert.equal(rows[6].max, null);
        }
    });

    test(`federal_income_tax runs on the ${year} table and reports the year`, async () => {
        const facts = await loadFacts(year);
        const out = runCalculator("federal_income_tax", { filing_status: "single", taxable_income_usd: 100000 }, facts);
        const parsed = JSON.parse(out.split("```json")[1].split("```")[0]);
        assert.equal(parsed.facts_tax_year, year);
        assert.equal(parsed.result.tax_year, year);
        assert.ok(Number.isFinite(parsed.result.tax_usd));
        // The source tag names the table actually used, not always 2026.
        assert.equal(parsed.result.source, `[IRS ${year} brackets via md_facts income_tax_brackets_mfj_${year}]`);
    });

    test(`rmd cites the ${year} facts topic`, async () => {
        const facts = await loadFacts(year);
        const out = runCalculator("rmd", { birth_year: 1951, age_at_year_end: 75, accounts: [{ name: "IRA", type: "traditional_ira", prior_year_end_balance_usd: 100000 }] }, facts);
        const parsed = JSON.parse(out.split("```json")[1].split("```")[0]);
        assert.equal(parsed.result.source, `[IRS Pub 590-B Table III via md_facts rmd_and_qcd_${year}]`);
    });
}

test("md_facts states the year, offers the other years, and flags unpublished values", async () => {
    const years = factsYears();
    const last = years[years.length - 1];
    const dec = await getFactsTopic("irs_contribution_limits", undefined, new Date("2026-12-09"));
    assert.match(dec, /Tax year:\*\* 2026/);
    if (years.includes(2027)) {
        assert.match(dec, /tax_year: 2027/, "late in the year, next year's table is offered");
        const feb = await getFactsTopic("social_security_2026", undefined, new Date("2027-02-01"));
        assert.match(feb, /Tax year:\*\* 2027/);
        assert.match(feb, /2026 return/, "in filing season, last year's table is offered");
        assert.match(feb, /\[SSA 2027\]/);
        const own = await getFactsTopic("social_security_2027", 2027, new Date("2027-02-01"));
        assert.match(own, /Tax year:\*\* 2027/, "the year's own topic name is accepted");
    }
    const stale = await getFactsTopic("medicare_2026", undefined, new Date(`${last + 1}-03-01`));
    assert.match(stale, new RegExp(`No table is bundled for ${last + 1}`));
    const none = await getFactsTopic("medicare_2026", 1999);
    assert.match(none, /No facts table is bundled for tax year 1999/);
    await assert.rejects(() => loadFacts(1999), FactsYearError);
});

test("every calculator still names an existing facts topic", async () => {
    // Guard: calculators read `facts.<topic>` by canonical name; the loader must supply each for every year.
    const src = readFileSync(new URL("../extensions/money-desk/calculators.mjs", import.meta.url), "utf8");
    const topics = new Set([...src.matchAll(/facts\??\.([a-z0-9_]+)/g)].map((m) => m[1]).filter((t) => t !== "_meta"));
    assert.ok(Object.keys(CALCULATORS).length > 0);
    for (const year of factsYears()) {
        const facts = await loadFacts(year);
        for (const t of topics) assert.ok(facts[t], `${year}: calculators need topic ${t}`);
    }
});
