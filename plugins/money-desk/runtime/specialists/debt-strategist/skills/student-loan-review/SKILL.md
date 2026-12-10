# Student Loan Review

description: Review federal and private student loans — repayment plan choice (IDR variants), PSLF eligibility, refinance trade-offs, and aggressive payoff vs invest-the-difference. Federal-vs-private framing is central. Use for any student-loan question.

## When to use

- Recent grad enrolling in a repayment plan.
- Working in qualifying public-service employment (PSLF candidate).
- Considering refinancing federal loans to private.
- Lump-sum decision (bonus → loans or → invest?).

## Inputs needed

- Per loan: lender (federal servicer or private), balance, rate, type (Direct Sub/Unsub, Grad PLUS, Parent PLUS, Perkins, FFEL, private), current repayment plan, months remaining.
- Total federal vs private split.
- Income, family size (drives IDR payment calc).
- Employer type (qualifying nonprofit / government for PSLF).
- Career horizon (likelihood of staying in qualifying employment for 120 payments).

## Workflow

1. **Separate federal from private.** Federal loans have unique protections (IDR, PSLF, deferment, forbearance, death/disability discharge) that should NOT be given up lightly.
2. **Federal repayment plan selection.**
   - Standard — fastest, total interest typically lowest unless forgiveness applies. Loans first disbursed before July 1, 2026: 10 years. Loans first disbursed on or after July 1, 2026: the Tiered Standard plan (fixed term of 10–25 years set by balance — look up the term on StudentAid.gov; do not assume 120 months).
   - Graduated / Extended — niche.
   - **Repayment Assistance Plan (RAP)** — available from July 1, 2026 (P.L. 119-21) and the only income-driven plan for loans first disbursed on or after that date. Payment = 1%–10% of total AGI (not discretionary income), less $50/month per dependent, minimum $10/month; remaining balance forgiven after 360 qualifying payments (30 years). Parent PLUS loans are not eligible.
   - Legacy IDR plans (IBR, PAYE, ICR) — existing loans only; payment = % of discretionary income. SAVE has ended and PAYE / ICR are being wound down — verify current plan terms and transition deadlines at StudentAid.gov for the working date.
3. **PSLF qualification.** Direct Loans only (FFEL, Perkins and Parent PLUS loans must first be consolidated into a Direct Consolidation Loan — verify plan access for consolidated Parent PLUS at StudentAid.gov), working at qualifying employer (501(c)(3), gov't), on a qualifying plan (RAP, a legacy IDR plan, or 10y standard — the Tiered Standard plan does not qualify), making 120 qualifying payments. Track via PSLF Help Tool. If on path → minimize payments (IDR), do NOT prepay.
4. **Refinance decision (federal → private).**
   - Pros: lower rate (if credit + income strong).
   - Cons: lose IDR, PSLF, death/disability discharge, deferment options.
   - Strong refi case: high-income borrower, no PSLF intent, large balance with high rate.
   - Weak refi case: any PSLF possibility, lower income, uncertain employment.
5. **Payoff vs invest the difference.** Compare loan rate (after any tax benefit) to expected real after-tax return. Rate ≥ 7% → pay aggressively. Rate ≤ 5% → minimum + invest the surplus. 5–7% → split extra cash 50/50. Loans on a PSLF / IDR-forgiveness path are never prepaid (Determinism rules table B).
6. **Tax interaction.** Student loan interest deduction up to $2,500/yr (IRC § 221); the income phase-out range is year-specific and not in `md_facts` — look it up via `md_sources` (IRS Pub. 970) or tag `[UNSOURCED]`. IDR / RAP forgiveness discharged in 2026 or later is generally federal taxable income (the American Rescue Plan exclusion ended December 31, 2025 — IRS Taxpayer Advocate Service); PSLF, Teacher Loan Forgiveness and death / disability discharges stay tax-free, and insolvency (Form 982) can reduce the tax. State treatment varies — flag it.
7. **Action list.** Specific plan name to enroll in, employment certification cadence (annual for PSLF), refi quotes to gather if applicable.

## Required citations

- Loan terms cite the most recent statement / NSLDS export.
- IDR formula cites StudentAid.gov for the current plan rules.
- PSLF rules cite the PSLF Help Tool / StudentAid.gov.

## Deliverable shape

- Markdown report `./money-desk/debt-strategist/student-loan-review-<YYYYMMDD>.md`:
  - **Inventory** — federal vs private split, balances, rates.
  - **Recommended path** — Standard / IDR / PSLF / Refi — with reasoning.
  - **Projected total paid** under recommended path.
  - **Risks / decisions to revisit** — career change, family size change, policy change.
  - **Action list** — enrollment, certifications, quotes.

## Notes

- Policy on IDR plans (SAVE etc.) has changed multiple times in recent years. Always verify against StudentAid.gov for the working date.
- "Don't refi federal loans to private without a clear-eyed read of what you're giving up."
- "Not professional financial or legal advice."

## Determinism rules

### Input keys

- `loans` — list of `{ name, servicer, federal (bool), type (direct_sub | direct_unsub | grad_plus | parent_plus | perkins | ffel | private), balance_usd, rate_pct, current_plan, months_remaining, qualifying_pslf_payments_made (integer, federal only), disbursed_on_or_after_2026_07_01 (bool, federal only) }`
- `agi_usd` — number; most recent adjusted gross income
- `household_size` — integer
- `dependents_claimed` — integer; dependents claimed on the tax return (RAP reduction)
- `marginal_federal_rate_pct` — number; rate applied to a taxable forgiven balance (optional)
- `state` — two-letter code
- `filing_status` — `mfj` | `mfs` | `single` | `hoh`
- `employer_type` — `government` | `501c3` | `other_nonprofit` | `for_profit`
- `years_expected_in_qualifying_employment` — number
- `income_growth_pct` — number (optional)
- `extra_cash_monthly_usd` — number (optional; for payoff vs invest)
- `private_refi_quote` — `{ rate_pct, term_months }` (optional)
- `income_stable` — bool (user's own assessment)

### Assumptions

| Assumption | If the user doesn't supply it | Tag |
|---|---|---|
| Loan details, AGI, household size, employer type | **Ask — no default** (NSLDS export / statements) | — |
| RAP terms | 1%–10% of AGI by $10,000 band, −$50/month per dependent, $10/month minimum, forgiveness after 360 payments — statutory (P.L. 119-21; CRS IF13075); unpaid-interest and principal-match rules per StudentAid.gov | P.L. 119-21 |
| Legacy plans still open (IBR / PAYE / ICR), their payment % and poverty-line multiple, forgiveness periods, transition deadlines; Tiered Standard term for the balance | Not in `md_facts` — verify current plan terms at StudentAid.gov via `md_sources` for the working date; if unreachable, that plan's math is not run and the figures are `[UNSOURCED]` | `[UNSOURCED]` |
| Marginal rate on taxable forgiveness | **Ask — no default**; without it the forgiven balance is shown with "tax not estimated" and rule A2 is not applied | — |
| Poverty guideline | `md_facts` → `federal_poverty_level_2026_48_states.household_size_to_fpl` (48 states + DC; AK / HI via `md_sources`) | `[HHS FPL 2026]` |
| Income growth | `md_facts` → `behavioral_assumptions_safe_defaults.long_term_inflation_rate` (flat real income) | `[ASSUMPTION]` |
| Student-loan interest deduction limit and phase-out | Not in `md_facts` — look up via `md_sources` (IRS Pub. 970), else `[UNSOURCED]` | `[UNSOURCED]` |
| Tax treatment of IDR / RAP forgiveness | Federally taxable for discharges in 2026 or later, except PSLF, Teacher Loan Forgiveness, death / disability (IRS Taxpayer Advocate Service, "What to know about student loan forgiveness and your taxes", 2026); state treatment via `md_sources` | IRS TAS 2026 |

### Calculation method

> **Calculator:** `md_calc` → `loan_amortization` for every fixed-rate loan payment, balance and payoff time. Use the calculator's numbers verbatim, tagged `[CALCULATED]`, instead of mental arithmetic.

1. **Split** loans into federal and private; totals and balance-weighted average rate for each (2 decimals).
2. **Standard** per federal loan: `term` = 120 months if `disbursed_on_or_after_2026_07_01` = false; else the Tiered Standard term for the borrower's balance, sourced from StudentAid.gov (if not sourced, show 120 months tagged `[UNSOURCED]`). Amortize `balance` over `term` at `rate_pct/100/12`; total paid = payment × `term` (last payment adjusted to the cent).
3. **Income-driven** — run the branch that applies to each loan; project 12-month steps with AGI grown by `income_growth_pct`; balance accrues interest at the weighted rate (unpaid-interest rules per the sourced plan); stop at payoff or at the plan's forgiveness month. Total paid = Σ payments; forgiven = balance at that month; `forgiveness_tax = forgiven × marginal_federal_rate_pct/100` when the forgiveness year is 2026 or later and the path is not PSLF, else 0.
   - **RAP** (any eligible loan; the only branch when `disbursed_on_or_after_2026_07_01` = true; never `parent_plus`): `pct = 0` if `agi_usd ≤ 10,000`, else `min(10, ceil(agi_usd ÷ 10,000) − 1)`; `monthly = max(10, pct/100 × agi_usd ÷ 12 − 50 × dependents_claimed)`; forgiveness month = 360 qualifying payments.
   - **Legacy IDR** (loans disbursed before July 1, 2026, only with sourced plan parameters): `discretionary = max(0, agi_usd − multiple × FPL(household_size))`; `monthly = pct/100 × discretionary ÷ 12`, capped where the plan caps it.
   - `filing_status` = `mfs`: which spouse's income counts differs by plan — verify at StudentAid.gov and state the treatment used.
4. **PSLF:** `remaining = 120 − qualifying_pslf_payments_made`; on track if the loan `type` ∈ {direct_sub, direct_unsub, grad_plus} (a Direct Loan) and `employer_type` ∈ {government, 501c3} and `years_expected_in_qualifying_employment × 12 ≥ remaining`. `ffel`, `perkins` and `parent_plus` loans → "not currently qualifying — consolidate into a Direct Consolidation Loan first". PSLF total paid = Σ income-driven payments (step 3) for `remaining` months.
5. **Private refi** (if quote): new payment by amortization; total paid; interest saving vs the current path.
6. **Payoff vs invest** for each loan: compare `rate_pct` with the thresholds in Decision table B.
7. **Rounding:** compute in cents; report whole dollars; rates 2 decimals.

### Decision rules

**A. Path for federal loans** — evaluate top to bottom; first match wins.

| # | Condition | Path |
|---|---|---|
| A1 | PSLF on track (step 4) | PSLF via the lowest-payment qualifying IDR plan; minimum payments only; annual employment certification |
| A2 | Income-driven math run (step 3) and income-driven total paid + `forgiveness_tax` ≤ 90% of Standard total paid | Income-driven — name the plan (RAP or the legacy plan) |
| A3 | No PSLF track, `income_stable` = true, private quote ≥ 1.00 pp below the federal weighted rate | Refinance quote is valid — present the protections lost (IDR, PSLF, deferment, death/disability discharge); user decides |
| A4 | Otherwise | Standard (10-year, or Tiered Standard for loans disbursed on or after July 1, 2026) — or the user's current plan if it pays off sooner |

**B. Extra cash** (per loan) — evaluate top to bottom.

| # | Condition | Extra cash goes to |
|---|---|---|
| B1 | Loan is on PSLF or IDR-forgiveness path | Invest / other goals — do not prepay |
| B2 | `rate_pct` ≥ 7.00 | Prepay this loan (highest rate first) |
| B3 | `rate_pct` ≤ 5.00 | Minimum payment; invest the surplus |
| B4 | Otherwise (5–7%) | Split 50 / 50 between prepaying and investing |

**C. Private loans** — a refi quote ≥ 1.00 pp below the loan's rate → refinance (private-to-private loses no federal protection; confirm fees via Refinance Analysis); otherwise rate ≥ 7.00 → prepay per B2; otherwise keep.

### Output template

```markdown
# Student Loan Review — {YYYY-MM-DD}

## Inventory
| Loan | Federal / private | Type | Balance | Rate | Current plan | Months remaining |
|---|---|---|---|---|---|---|
| **Federal total** | | | | {weighted} | | |
| **Private total** | | | | {weighted} | | |

## Recommended path
**{PSLF / Income-driven ({plan}) / Standard ({term}) / Refinance (private)}** — rule {A#}: {reason}.

## Projected total paid
| Path | Monthly (first year) | Total paid | Forgiven | Tax on forgiveness | Payoff / forgiveness date |
|---|---|---|---|---|---|
| Standard ({term} months) | | | | | |
| Income-driven ({plan}) | {or "Not applicable — plan parameters not sourced"} | | | | |
| PSLF | {or "Not applicable — not on track / not a Direct Loan"} | | | | |
| Private refi | {or "Not applicable — no quote"} | | | | |

## Extra cash
| Loan | Rate | Rule | Action |
|---|---|---|---|

## Tax notes
{interest deduction (sourced), forgiveness taxability (sourced) — or [UNSOURCED] flags}

## Risks / decisions to revisit
- {career change, family-size change, policy change}

## Action list
- {plan enrollment, PSLF certification cadence, refi quotes}
```

## Report Quality

Deliver this skill's report as markdown inline in chat; do NOT auto-write files. Afterwards, offer PDF / DOCX / XLSX / HTML and produce them only if the user accepts. Before any user-facing deliverable call `md_report_quality` and follow it: it is authoritative for file names and folders, brand styling, the standard sections, table hygiene, citation tags, and self-verification.
