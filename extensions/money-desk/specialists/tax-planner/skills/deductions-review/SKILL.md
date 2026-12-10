# Deductions Review

description: Compare itemized vs standard deduction; identify above-the-line deductions and credits the user may be missing. Outputs a year-end action list to maximize legal deductions before Dec 31. Use during tax planning or end-of-year tax moves.

## When to use

- November/December tax-move planning.
- After a major life event (home purchase, marriage, large medical year, big charitable gift).
- The user asks "am I leaving money on the table?"

## Inputs needed

- Tax year, filing status, AGI estimate.
- State (some itemized items vary by state, esp. SALT cap effects).
- For each potential itemized category: rough total YTD (mortgage interest, property tax, SALT income tax, charitable, medical).
- Pre-tax retirement / HSA contributions YTD.
- Major life events (home, marriage, kids, education).

## Workflow

1. **Compute current-year standard deduction** for filing status (`md_facts` → `income_tax_brackets_mfj_2026.standard_deduction_*`).
2. **Sum potential itemized deductions:**
   - Mortgage interest (1098).
   - State + local income/sales tax + property tax — capped at the SALT cap after its income phase-down: `effective_salt_cap = max(salt_cap_floor, salt_cap − salt_cap_phase_down_rate × max(0, MAGI − salt_cap_phase_down_magi_start))` (MFS: use the `_mfs` / `salt_cap_married_filing_separately` keys), all keys under `md_facts` → `mortgage_and_real_estate_2026`.
   - Charitable contributions (cash & non-cash; non-cash >$500 requires Form 8283). From 2026 only the amount above the AGI floor (`md_facts` → `income_tax_brackets_mfj_2026.charitable_itemized_floor_rate_of_agi` × AGI) is deductible; non-itemizers get a small cash-gift deduction instead (Determinism rules).
   - Medical expenses above 7.5% of AGI.
   - Casualty losses (federally declared disaster only).
3. **Verdict.** If itemized > standard, recommend itemizing. If within 10% below standard (Decision rule 4), look for year-end moves that tip the scale (bunching charitable into one year, prepaying property tax where allowed, charity-via-DAF lump).
4. **Above-the-line (always available even with standard deduction):**
   - HSA contributions (if HDHP).
   - Traditional IRA (subject to income limits if covered by workplace plan).
   - SE retirement (SEP-IRA, Solo 401(k)) for 1099 income.
   - Student-loan interest (up to $2,500, with phase-outs).
   - Educator expenses, SE health insurance, etc.
   - Deductions available with or without itemizing for tax years 2025–2028 (OBBBA): the senior deduction (age 65+), qualified tips, qualified overtime, and interest on a loan for a new US-assembled personal vehicle — amounts and phase-outs per Determinism rules.
5. **Credits often missed:**
   - Saver's Credit (low/mid AGI + retirement contributions).
   - Child & Dependent Care Credit (separate from CTC).
   - Lifetime Learning / American Opportunity (education).
   - Residential Clean Energy / Energy Efficient Home Improvement — repealed for property placed in service or spending after Dec 31, 2025: tax years ≤ 2025 only (later years: carryforwards only).
   - EV / clean vehicle — repealed for vehicles acquired after Sep 30, 2025: tax years ≤ 2025 only.
6. **Bunching analysis.** If the Determinism-rules bunching test shows a positive benefit and the user gives regularly, suggest a 2-year bunch (giving 2 years' worth in one tax year via DAF, taking standard the other year).
7. **Year-end checklist.** Specific actions with deadlines (most must complete by Dec 31; IRA + HSA have until tax-filing day).

## Required citations

- Each deduction amount cites a source doc (1098, charity letter, property-tax bill, HSA statement).
- Limits and phase-outs cite the tax year explicitly.

## Deliverable shape

- Markdown report `./money-desk/tax-planner/deductions-review-<YEAR>.md`:
  - **Itemize vs Standard verdict.**
  - **Itemized buildup** — line by line with cited amounts.
  - **Above-the-line summary** — what's claimed, what's available.
  - **Credit checklist** — eligible / not eligible / verify.
  - **Year-end action list** — bunching, DAF, prepayment, HSA top-up, IRA contribution.

## Notes

- Limits change yearly. Confirm with IRS docs for the working tax year.
- Roth IRA contributions are NOT deductible (they're not in scope here, but flag if the user conflates them).
- Charitable contributions to non-qualified orgs (e.g. individuals via GoFundMe) are NOT deductible.
- Donor-advised funds (DAF) let users bunch a multi-year charitable plan into one tax year while granting to charities over time.
- "Not professional tax advice — informational only."

## Determinism rules

### Input keys

- `tax_year` — integer
- `filing_status` — `single` | `mfj` | `mfs` | `hoh`
- `agi_estimate_usd` — number
- `magi_estimate_usd` — number; modified AGI for the SALT phase-down and the OBBBA deduction phase-outs; default = `agi_estimate_usd`
- `state` — two-letter code
- `age_65_or_blind_count` — integer 0–4 (one per taxpayer or spouse who is 65+, plus one per taxpayer or spouse who is blind); default 0
- `age_65_plus_count` — integer 0–2 (taxpayer and spouse aged 65+ at year end, for the senior deduction); default 0
- `qualified_tips_usd`, `qualified_overtime_premium_usd`, `car_loan_interest_usd` — numbers; default 0 (overtime = the premium part of FLSA overtime pay; car loan = interest on a loan for a new US-assembled personal vehicle)
- `mortgage_interest_usd` — number; Form 1098 interest on acquisition debt
- `mortgage_principal_usd` — number; average acquisition-debt balance (for the interest cap)
- `state_local_income_or_sales_tax_usd` — number
- `property_tax_usd` — number
- `charitable_cash_usd` — number; to qualified 501(c)(3) organizations
- `charitable_noncash_usd` — number; fair market value
- `medical_expenses_usd` — number; unreimbursed
- `casualty_loss_federal_disaster_usd` — number; default 0
- `planned_annual_giving_usd` — number; typical yearly giving (for bunching); default = `charitable_cash_usd + charitable_noncash_usd`
- `hsa_contrib_ytd_usd`, `ira_contrib_ytd_usd`, `se_retirement_contrib_ytd_usd`, `student_loan_interest_usd`, `se_health_premiums_usd` — numbers; default 0
- `hdhp_coverage` — `none` | `self_only` | `family`
- `age` — integer (catch-up eligibility)
- `life_events` — list of strings (home purchase, marriage, birth, education, etc.)

### Assumptions

| Assumption | If the user doesn't supply it | Tag |
|---|---|---|
| Itemizable amounts per category | Treated as $0 and listed as "not provided" | `[USER-PROVIDED]` |
| AGI estimate, filing status | **Ask — no default** | — |
| Standard deduction | `md_facts` → `income_tax_brackets_mfj_2026.standard_deduction_mfj` / `standard_deduction_single` / `standard_deduction_hoh` (MFS = single) | `[IRS 2026 brackets]` |
| Additional standard deduction (65+/blind) | `md_facts` → `income_tax_brackets_mfj_2026.additional_standard_deduction_age_65_or_blind_mfj_per_qualifier` (MFJ/MFS) or `additional_standard_deduction_age_65_or_blind_unmarried` (single/HoH) | `[IRS 2026 brackets]` |
| SALT cap | `md_facts` → `mortgage_and_real_estate_2026.salt_cap`, `.salt_cap_phase_down_magi_start`, `.salt_cap_phase_down_rate`, `.salt_cap_floor` (MFS: `_mfs` keys) | `[FHFA / IRS RE 2026]` |
| Mortgage-interest debt cap | `md_facts` → `mortgage_and_real_estate_2026.mortgage_interest_deduction_cap_post_tcja` | `[FHFA / IRS RE 2026]` |
| Medical AGI floor | 7.5% of AGI (statutory) | — |
| Charitable floor, non-itemizer cash deduction, top-bracket value cap (tax years 2026+) | `md_facts` → `income_tax_brackets_mfj_2026.charitable_itemized_floor_rate_of_agi`, `.charitable_non_itemizer_cash_deduction_mfj` / `.charitable_non_itemizer_cash_deduction_other`, `.itemized_deduction_value_cap_rate_top_bracket` | `[IRS 2026 brackets]` |
| Senior deduction (age 65+, tax years 2025–2028) | `md_facts` → `income_tax_brackets_mfj_2026.senior_deduction_per_person_age_65_plus`, `.senior_deduction_phaseout_start_mfj` / `.senior_deduction_phaseout_start_other`, `.senior_deduction_phaseout_rate`; not available MFS | `[IRS 2026 brackets]` |
| Qualified tips / overtime deductions (tax years 2025–2028) | `md_facts` → `income_tax_brackets_mfj_2026.qualified_tips_deduction_max`, `.qualified_overtime_deduction_max_mfj` / `.qualified_overtime_deduction_max_other`, `.tips_overtime_phaseout_start_mfj` / `.tips_overtime_phaseout_start_other`; reduced by `.tips_overtime_phaseout_per_1000_over` dollars per $1,000 of MAGI above the start; not available MFS | `[IRS 2026 brackets]` |
| Car-loan interest deduction (tax years 2025–2028) | `md_facts` → `income_tax_brackets_mfj_2026.car_loan_interest_deduction_max`, `.car_loan_interest_phaseout_start_mfj` / `.car_loan_interest_phaseout_start_other`; reduced by `.car_loan_interest_phaseout_per_1000_over` dollars per $1,000 of MAGI above the start | `[IRS 2026 brackets]` |
| Energy and clean-vehicle credits | Repealed: home-energy credits for property / spending after Dec 31, 2025; clean-vehicle credits for vehicles acquired after Sep 30, 2025 (OBBBA) | — |
| HSA limits | `md_facts` → `irs_contribution_limits.hsa_self_only` / `hsa_family` / `hsa_catchup_age_55_plus` | `[IRS 2026 limits]` |
| IRA limits | `md_facts` → `irs_contribution_limits.ira_traditional_or_roth` / `ira_catchup_age_50_plus` | `[IRS 2026 limits]` |
| IRA deductibility phase-outs, Child Tax Credit, Saver's Credit (MFJ / HoH) | `md_facts` → `credits_and_ira_phaseouts_2026` (`credits_and_ira_phaseouts_2026.traditional_ira_deduction_phaseout_covered_single_hoh` / `_covered_mfj` / `_spouse_of_covered_mfj`, `.child_tax_credit_*`, `.savers_credit_agi_limit_mfj` / `_hoh`) | `[IRS credits & IRA phase-outs 2026]` |
| Student-loan-interest phase-outs, single-filer Saver's Credit limit, education / energy credit limits | Not in md_facts — look up via `md_sources`, else tag `[UNSOURCED]` and mark the item "verify" | `[UNSOURCED]` |
| Marginal federal rate | Bracket containing `agi_estimate_usd − chosen deduction` from `md_facts` → `income_tax_brackets_mfj_2026.brackets` (MFJ), `.brackets_single`, `.brackets_hoh` or `.brackets_mfs` | `[IRS 2026 brackets]` |

### Calculation method

> **Calculator:** `md_calc` → `federal_income_tax` for ordinary tax, marginal rate and bracket headroom. Use the calculator's numbers verbatim, tagged `[CALCULATED]`, instead of mental arithmetic.

Compute in cents; report whole dollars.

1. **Standard deduction** `std = base(filing_status) + age_65_or_blind_count × additional_amount`.
2. **Itemized buildup**, each line capped before summing:
   1. Mortgage interest: if `mortgage_principal_usd > cap`, `mi = mortgage_interest_usd × cap / mortgage_principal_usd`, else full.
   2. SALT: `salt = min(state_local_income_or_sales_tax_usd + property_tax_usd, effective_salt_cap)` where `effective_salt_cap = max(salt_cap_floor, salt_cap − salt_cap_phase_down_rate × max(0, MAGI − salt_cap_phase_down_magi_start))` (MFS: use the `_mfs` / `salt_cap_married_filing_separately` keys). MAGI = `magi_estimate_usd`; if neither it nor AGI is known, ask; do not assume it is below the phase-down start.
   3. Charitable: `cash ≤ 60% × AGI`, `noncash ≤ 30% × AGI` (public charities; statutory per IRS Pub 526); excess listed as carryforward. For tax years 2026+ allowed charitable = `max(0, capped cash + capped noncash − charitable_itemized_floor_rate_of_agi × AGI)`.
   4. Medical: `max(0, medical_expenses_usd − 0.075 × agi_estimate_usd)`.
   5. Casualty: federal-disaster amount as provided (net of the statutory floors — mark "verify with preparer").
   6. `itemized = sum(1–5)`.
3. **Margin** `margin = itemized − std`. If `margin ≤ 0` (standard deduction) and the tax year is 2026+: `nonitem = min(charitable_cash_usd, non-itemizer limit for the filing status)` is deducted on top of the standard deduction (cash to public charities only, not to a DAF).
4. **Bunching test** (two-year view, giving held constant at `g = planned_annual_giving_usd`, other categories held constant). `base = itemized − allowed charitable`; `f = charitable_itemized_floor_rate_of_agi × AGI` (0 before 2026).
   - No bunching: `total_no = 2 × max(std, base + max(0, g − f))`.
   - Bunching (two years of giving in year 1, none in year 2): `total_bunch = max(std, base + max(0, 2g − f)) + max(std, base)` (apply the 60%-of-AGI cash cap to `2g`).
   - `bunch_benefit = total_bunch − total_no` (deduction dollars); tax value = `bunch_benefit × marginal_rate`.
5. **Above-the-line headroom** for each item: `headroom = limit − ytd` (floored at 0). HSA only if `hdhp_coverage ≠ none`. IRA headroom is shown with deductibility "verify" if covered by a workplace plan. Then the deductions available with or without itemizing (tax years 2025–2028 only; MAGI = `magi_estimate_usd`; each floored at 0; listed in the Above-the-line summary):
   - Senior: `age_65_plus_count × max(0, senior amount − senior phase-out rate × max(0, MAGI − start))` (0 if MFS).
   - Tips: `min(qualified_tips_usd, tips max) − 100 × ceil(max(0, MAGI − start) / 1000)` (0 if MFS).
   - Overtime: `min(qualified_overtime_premium_usd, overtime max) − 100 × ceil(max(0, MAGI − start) / 1000)` (0 if MFS).
   - Car-loan interest: `min(car_loan_interest_usd, car-loan max) − 200 × ceil(max(0, MAGI − start) / 1000)`.
6. **Credit checklist** in this fixed order: Child Tax Credit, Child & Dependent Care, American Opportunity, Lifetime Learning, Saver's Credit, Residential Clean Energy, Energy Efficient Home Improvement, Clean Vehicle. Status per credit: `eligible` (all user facts satisfy the rule), `not eligible` (a user fact fails the rule), `verify` (missing fact or limit not in md_facts). For `tax_year ≥ 2026` the last three are always `not eligible` (repealed — carryforwards only).
7. **Tax value** of each action = deduction dollars × marginal rate (credits dollar-for-dollar). For itemized deductions in tax years 2026+, use the md_facts value-cap rate in place of the marginal rate when the marginal rate is the top bracket rate. The marginal rate is read at `agi_estimate_usd − chosen deduction − nonitem − the step-5 senior / tips / overtime / car-loan deductions`. Rank the year-end action list by tax value descending; tie → earlier deadline first → A–Z.
8. **Deadlines:** itemized and charitable actions by Dec 31; IRA and HSA by the filing deadline (no extensions).

### Decision rules

Evaluate top to bottom; the first match wins.

| # | Condition | Recommendation |
|---|---|---|
| 1 | Filing status or AGI missing | No verdict — ask |
| 2 | `margin > 0` | Itemize; list the year-end moves that raise `itemized` further |
| 3 | `margin ≤ 0` and `bunch_benefit > 0` and `planned_annual_giving_usd > 0` | Standard this year **or** bunch two years of giving (DAF) into one year — show the tax value of each |
| 4 | `margin ≤ 0` and `margin ≥ −10% × std` | Standard deduction; flag as "close" and list moves that could tip it (prepay property tax where allowed, bunch charitable) |
| 5 | Otherwise | Standard deduction; skip itemized-doc collection |

Above-the-line headroom items, the step-5 senior / tips / overtime / car-loan deductions, the non-itemizer cash deduction (rows 3–5) and eligible credits are listed under every row.

### Output template

```markdown
# Deductions Review — {tax_year}, {filing_status}

## Itemize vs standard verdict
**{Itemize|Standard|Bunch}** — itemized ${itemized} vs standard ${std} (margin ${margin}). Decision rule #{n}.

## Itemized buildup
| Category | Claimed amount | Cap / floor applied | Allowed | Source |
|---|---|---|---|---|

## Bunching analysis
{two-year comparison table, or "Not applicable — no planned giving"}

## Above-the-line summary
| Item | Limit (md_facts key) | YTD | Headroom | Deadline |
|---|---|---|---|---|

## Credit checklist
| Credit | Status (eligible / not eligible / verify) | Reason |
|---|---|---|

## Year-end action list
| Rank | Action | Est. tax value | Deadline |
|---|---|---|---|

## Assumptions & flags
- {[ASSUMPTION] / [UNSOURCED] items, SALT-cap verification note}
```

## Report Quality

Deliver this skill's report as markdown inline in chat; do NOT auto-write files. Afterwards, offer PDF / DOCX / XLSX / HTML and produce them only if the user accepts. Before any user-facing deliverable call `md_report_quality` and follow it: it is authoritative for file names and folders, brand styling, the standard sections, table hygiene, citation tags, and self-verification.
