"""Regression test for the Mortgage Strategy Review XLSX template.

The workbook and the skill must reach the same answer:

- Refinance figures are measured over the planned holding period, the way
  `md_calc` -> `refinance` measures them (payments made over the hold plus
  the balance still owed at the end, closing costs on the refi side).
- Pay down vs invest taxes only the investment leg unless the user
  itemizes; a non-itemizer gets no deduction for mortgage interest, so
  prepaying saves the full rate.

Template defaults:
    current_balance        $380,000 at 6.75%, 27 years left
    refi                   5.50%, 30 years, $6,500 costs
    holding_months         84
    alt_invest_return      7%, marginal tax rate 24%, itemizes = 0

Expected refinance numbers come from `md_calc` -> `refinance` with the same
inputs: P&I $2,552.08 -> $2,157.60, break-even 17 months, hold-period
cost $550,015 vs $525,239 (saving $24,776).
"""
from __future__ import annotations

import pytest

from conftest import load_template


@pytest.fixture
def spec():
    return load_template("real-estate-investor", "mortgage-strategy-review")


def _set(spec, name, value):
    ref = next(r["ref"] for r in spec["named_ranges"] if r["name"] == name)
    cell = ref.split("!")[1].replace("$", "")
    for c in spec["sheets"][0]["cells"]:
        if c["ref"] == cell:
            c["value"] = value
            return
    raise KeyError(name)


@pytest.fixture
def evaluate(build_workbook, tmp_xlsx_path, recalc):
    def _eval(spec):
        return recalc(build_workbook(spec, tmp_xlsx_path))
    return _eval


def test_refinance_matches_the_calculator(spec, evaluate):
    get = evaluate(spec)
    assert get("Inputs", "B14") == pytest.approx(2552.08, abs=0.01)   # current P&I
    assert get("Inputs", "B15") == pytest.approx(2157.60, abs=0.01)   # refi P&I
    assert get("Summary", "B6") == 17                                  # break-even, rounded up
    assert get("Inputs", "B20") == pytest.approx(550015, abs=1)
    assert get("Inputs", "B21") == pytest.approx(525239, abs=1)
    assert get("Summary", "B8") == pytest.approx(24776, abs=1)         # net benefit over the hold


def test_short_hold_caps_the_benefit(spec, evaluate):
    _set(spec, "holding_months", 12)
    get = evaluate(spec)
    # 12 months: costs are not recovered, so the hold-period benefit is negative.
    assert get("Summary", "B8") < 0


def test_non_itemizer_pays_down_at_the_full_rate(spec, evaluate):
    get = evaluate(spec)
    assert get("Summary", "B9") == pytest.approx(0.0675)               # itemizes = 0 -> no deduction
    assert get("Summary", "B10") == pytest.approx(0.07 * 0.76)         # 5.32% after tax
    # 6.75% guaranteed beats 5.32% expected -> "Pay down" (the old cell said "Invest").


def test_itemizer_nets_the_deduction(spec, evaluate):
    _set(spec, "itemizes", 1)
    get = evaluate(spec)
    assert get("Summary", "B9") == pytest.approx(0.0675 * 0.76)        # 5.13%
