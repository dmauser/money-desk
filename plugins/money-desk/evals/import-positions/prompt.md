---
description: Parses the pasted positions with md_import and quotes its totals
tags: [import]
runs: 3
max_turns: 25
timeout_seconds: 600
allowed_tools: [Skill]
disallowed_tools: [AskUserQuestion]
---

These are the positions in my taxable brokerage account. What is the total value, each fund's weight, and my unrealized gain?

Symbol,Description,Quantity,Price,Market Value,Cost Basis
AAA,EXAMPLE TOTAL STOCK FUND,200,$250.00,"$50,000.00","$38,000.00"
BBB,EXAMPLE BOND FUND,300,$70.00,"$21,000.00","$22,500.00"
CCC,EXAMPLE INTL FUND,250,$60.00,"$15,000.00","$13,000.00"

I can't answer follow-up questions right now: if something else is needed, state the assumption and continue.
