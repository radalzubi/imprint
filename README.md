# Imprint

**[Run Imprint](https://radalzubi.github.io/radalzubi/imprint/index.html)** · [Watch the rule change · 0:42](https://radalzubi.github.io/radalzubi/previews/?project=imprint) · [Portfolio](https://radalzubi.github.io/radalzubi/)

A supplier delivers 32 of 96 cartons and bills $800 for those 32. All 42 rules allow payment. What should happen when the supplier bills for 96 and only 95 arrive?

Open [the receiving dock](https://radalzubi.github.io/radalzubi/imprint/index.html#experiment). Choose **Pay now** on the first bill, then **Hold** on the second. That $25 shortage identifies a rule that checks both the order and the delivery, with no extra cartons allowed.

[![After two decisions, one rule fits. Check the order and the delivery, subtracting returns.](docs/receiving-dock.jpg)](https://radalzubi.github.io/radalzubi/imprint/index.html#experiment)

## Why one lesson takes two answers and another takes three

Imprint considers two checks, each with 21 possible allowances from 0 to 20 cartons. The table counts every rule that still fits the answers, across **all** allowances. Both lessons start with 96 ordered and no returns.

| Received / billed | Interactive dock | Rules left | Printed example | Rules left |
| --- | --- | ---: | --- | ---: |
| 32 / 32 | Pay now | 42 | Pay now | 42 |
| 95 / 96 | Hold | 1 | Pay now | 41 |
| 96 / 97 | Already identified | 1 | Hold | 1 |

Only a strict receipt check holds the second bill. Paying it instead rules out just that one check. In the printed example, holding the third bill rules out every allowance of one or more cartons. Only the order check with zero allowance survives.

Run both [lessons](examples/teach.cjs) offline with Node 20+. The second command exports the rule in the screenshot. Use `printed` in place of `dock` to export the other rule.

```sh
node examples/teach.cjs
node examples/teach.cjs dock > receipt-rule.json
```

[Replay those rules in Trial](https://github.com/radalzubi/trial#replay-an-imprint-rule-offline). On 24 fictional invoices, the receipt check matches all 24 of North’s decisions and 16 of South’s. Imprint checks one line at a time. Trial’s [two-invoice experiment](https://radalzubi.github.io/radalzubi/trial/index.html#reserveLedger) shows why a shared delivery needs its own balance. Use fictional records only.

[Run locally and review limits](LAB.md) · [Rule search](lab/lesson.js) · [Interval checks](test_reference.py) · [Checks across 556,101 possible bills](test_sweep.py)

[![Verify](https://github.com/radalzubi/imprint/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/radalzubi/imprint/actions/workflows/check.yml)

## Original studio and local portal

**[Open the original Imprint demo](https://rad-alzubi.snugcactus.chatgpt.site/imprint/)**

Teach a check in the browser, then export the rule to [Trial](https://rad-alzubi.snugcactus.chatgpt.site/trial/). Browser writes use temporary memory. [Four scripted lessons](vendor_lessons.py) feed a [separate check against public invoice examples](https://github.com/radalzubi/trial/blob/main/EXTERNAL.md).

**You cleared a line with 96 units ordered, 96 received and 96 billed. What would you do if only 95 arrived?**

Show a quantity check once. Imprint replays the decision, finds the closest invoice where two plausible rules disagree, and asks which outcome you want. A receiving slip draws one cell per unit for small invoices. When the last cell turns yellow, you can see exactly which fact changed. The approved rule can run in the local portal or travel as a [versioned data file](workflow.sample.json) to [Trial](https://github.com/radalzubi/trial).

Everything runs on fictional records in a local sandbox. There is no connection to an ERP, permission to approve invoices, screen capture, global input capture or model download.

![The same bill with one unit missing. Order-only and receipt-aware rules now disagree.](docs/desktop.jpg)

[Phone layout](docs/mobile.jpg) · [Browser checks](#browser-checks)

## Start locally

Use Python 3.10 or newer with SQLite. From this directory, run the following command.

```sh
python3 -B app.py
```

Open [Imprint on this computer](http://127.0.0.1:8714/). Use Tab to move, Enter or Space to activate buttons, and Escape to close a dialog. Stop the server with Control-C. The Python application requires only the standard library. Both the standalone lesson and file export work offline.

## A minute with the operator

1. Start with North and zero tolerance. Choose **Record this check**, then **Clear quantity**. The two recorded actions play back. No other application is observed.
2. Only 95 arrived. Choose **Hold**. Checking only the order would have allowed the line. Checking the receipt too would have stopped it. **It depends** and **Neither rule** leave the choice unresolved.
3. Read the partial shipment example. If the entire purchase order must arrive before any billing, choose **I require the full delivery**. Approval and export will be blocked. Otherwise choose **Approve for sandbox testing**.
4. Choose **Check 5 edge cases** and select **One unit returned**. Check the predicted hold. Choose **Run sandbox** on the renamed layout, then **Test suggested repair**. A quantity result is written to isolated SQLite and read back. **Export workflow.json** creates a local data file suitable for Trial.
5. Change the layout to **Button saves the wrong decision** and rerun. The write rolls back. **Customer changed the tolerance** revokes approval and requires a new demonstration.

For another lesson choose **New lesson**, select South, change the allowance and edit the line. A zero receipt is known. Select **Receipt unknown** to see how a missing value differs. **Edit trace** changes the recorded observation, clears any previous answer and approval, and generates a new question. A local file already downloaded stays under your control.

## Try to break a rule

**Check 5 edge cases** runs the approved evaluator on fictional lines with an order of 96. Each row explains the decision and loads that line into the receiving slip. A prediction never writes to the portal. **Run sandbox** tests what the control actually saves. This distinction matters when a button says the correct thing and records the wrong outcome.

| Case | Inputs | Order and receipt, zero allowance | Order only, zero allowance |
| --- | --- | --- | --- |
| Partial delivery | 32 received and billed | Clear | Clear |
| One unit returned | 96 received and billed, 1 returned | Hold | Clear |
| Missing receipt | 96 billed, receipt unknown | Hold | Hold |
| At the allowance | 96 received and billed | Clear | Clear |
| One above the allowance | 96 received, 97 billed | Hold | Hold |

Try a new lesson with a **two-unit allowance**. The last two bills become 98 and 99. The returned unit now fits the stricter rule because 95 net units plus two covers the bill of 96. An unknown receipt still forces a hold. If the partial shipment is unacceptable, choose **I require the full delivery** to revoke approval and block export.

The preview uses the current lesson, owner and version. Selecting a line cancels any pending repair before changing the slip. It leaves the teaching examples unchanged. These probes exercise the learned policy. Independent scoring belongs in a separate evaluation with customer-adjudicated labels.

## Verify without opening a port

```sh
python3 -B -m unittest discover -q && python3 -B audit.py
```

The command runs unit and adversarial checks and prints raw JSON. [The reference run](checks/audit.json) includes every case, timing sample, seed and failure ID. To create the scripted North demonstration file in a fresh location, use `python3 -B audit.py --export north.json`. It refuses to overwrite a file. This script simulates a user answering Hold and approving the rule. For a human-authored example use the interface.

The optional DOM integration test uses Node and an existing developer installation of jsdom 25.0.1. Run `node test_dom.cjs` where Node can resolve that package. It executes local UI code against the Python dispatcher over a pipe. With axe-core and @napi-rs/canvas available, run `DOM_AXE=1 node test_dom.cjs` to include accessibility checks on the lesson, edge cases and repaired result. This exercise excludes live browser layout, contrast and touch behavior.

Legacy launch-kit commands remain available.

```sh
python3 -B engine.py
python3 -B engine.py --answer hold --export legacy-north.json
```

The legacy CLI exports only workflow.v1 and keeps the original radius-six search. The web studio and the audit export workflow.v2. [The integration contract](CONTRACT.md) explains both.

## What the engine can infer

An integer bill may exceed the order by the configured allowance. The stricter candidate also checks the bill against received units less returns plus the same allowance. The allowance is an explicit per-lesson customer choice, from zero through twenty whole units. Both rules hold missing quantities. The model assumes one invoice line, identical units and a matched price. It uses the cumulative received and returned quantities on that line. Other invoices against the same order, price changes, conversions, approvals and tax are outside its scope.

An order-only rule and an order-plus-receipt rule can agree on a successful demonstration. A demonstration that already separates them still gets a follow-up. Imprint asks for the nearest decision reversal under the remaining rule as a consistency check. It always requires explicit approval. A missing observation, contradiction, unresolved answer or unsupported full-order requirement prevents approval.

### Why the question is minimal

The distance is the sum of absolute changes to the order, bill and gross receipt. Documented returns stay fixed. Among equal distances, preserve the order first, then the bill. Quantities have integer bounds up to one million.

For a trial bill `b` and allowance `t`, the order gate passes at `ordered >= b - t`. The receipt gate passes at `received >= b - t + returned`. The complement of each inequality ends one integer before its threshold. For a fixed bill, the nearest admissible order and receipt are independent projections onto these integer intervals.

The resulting distance is a sum of absolute and positive-part terms. It is affine between consecutive breakpoints. The tie-breakers are also affine on those intervals. Checking the feasible endpoints and strict integer offsets suffices. The exact search in [synthesis.py](synthesis.py) visits at most ten candidate bill values across four pass/fail combinations. It can resolve large differences where the starter reports no witness. Exhaustive enumeration on small domains checked 10,584 combinations of source, allowance and candidate set, including cases with no feasible reversal.

## What went wrong, and what changed

The scripted operator study uses `imprint.quantity.challenge.1`. It tests six rule and tolerance combinations and one extra full-order requirement. The following counts describe synthetic fixtures. No human accuracy claim follows.

| Customer assumptions | Decisions | Always order only | Always require receipts | Taught rule |
| --- | ---: | ---: | ---: | ---: |
| Two supported policies at 0, 1 or 2 units of tolerance | 78 | 8 errors | 8 errors | 0 errors |
| Full order must arrive first | 13 | 7 errors | 2 errors | 2 errors |

One clarification question separated the two supported rules in these lessons. Requiring full delivery makes exactly the same choice on both teaching examples as ordinary three-way matching. Yet a 32-unit bill against 32 received on a 96-unit order would be wrongly cleared. Replay `complete-0-partial` and `complete-0-returned_partial` in the JSON. This finding led to the separate partial-shipment example shown at approval. If the operator flags the issue, the studio blocks both approval and export. If they overlook it, the two errors remain possible. Three deliberate abstentions cover missing evidence, context dependence and rejection of both rules.

The controlled portal uses two buttons with versioned business semantics and independently wired downstream effects. Its layout fixtures change labels, order and behavior. It suggests a repair only for a unique matching intent. A person must test it before any local write. All 13 moved-button trials saved the intended decision. All 13 miswired actions rolled back. Ambiguous controls and changed terms made zero writes in 26 more trials. This exercises a small instrumented portal. It does not automate arbitrary websites.

**Debugging story.** An independent reviewer changed the test line after a repair suggestion. The old Hold prompt remained on a new 32-unit line that should clear. The server had correctly preserved its original request, but the interface paired that result with the wrong line. Saving an edit now discards the pending action server-side, increments the version and clears the visual result. Rendering and acceptance also require an exact line and layout match. The DOM test and API suite repeat this sequence.

### Local measurements

The saved run used Python 3.14.3 on Darwin arm64. The search workload uses seed 8123, six receipt margins and 72 paired inputs. Profiling showed that the starter spent the most self time in its shell-enumeration generator. Timings below exclude profiling. The implementations alternated execution order. All 72 witnesses agreed.

| Workload | Median | 95th percentile |
| --- | ---: | ---: |
| Original bounded search | 102.833 μs | 530.000 μs |
| Integer projection | 9.021 μs | 12.125 μs |
| Consent through approval, playback and export via Python dispatch, 40 trials | 299.709 μs | 334.250 μs |

The median search ratio in that run was 11.4×. One warmed dispatch flow peaked at 10,479 bytes of Python allocations tracked by tracemalloc. These figures exclude HTTP, browser time, user decisions and native SQLite memory. Real operator time and monetary impact remain unmeasured.

## Boundary and retention

The server listens only on loopback. Requests require a same-origin JSON POST with an issued session cookie. A random lesson ID, server-owned client scope and increasing version protect reads and changes. The demonstration lets a local user start fresh fictional North or South lessons. It has no real identity provider or production tenant directory. A session owns at most 16 lessons and the process holds at most 256. No uploaded traces, account text, arbitrary destinations, credentials or executable workflows are accepted.

Access expires after 30 minutes or earlier if the server session ends. Expired lessons are removed on the next request or process exit. **New lesson** erases the current object. Closing the tab loses the local handle. The server keeps no request log. Each portal attempt uses a fresh in-memory database that is closed immediately. Downloaded JSON includes quantities and decisions. Use fictional values and delete local copies when finished. Revocation in the studio cannot retract existing exports.

## Why test this with an integrator

[Oracle's matching documentation](https://docs.oracle.com/cd/A60725_05/html/comnls/us/ap/point04.htm) distinguishes order and receipt checks. [Mayer et al.](https://www.microsoft.com/en-us/research/publication/user-interaction-models-disambiguation-programming-example/) investigated directed example questions. [PLDI 2026 research](https://pldi26.sigplan.org/details/pldi-2026-papers/36/Choose-Don-t-Label-Multiple-Choice-Query-Synthesis-for-Program-Disambiguation) motivates explicit choices when intent is ambiguous. [Sola](https://www.sola.ai/articles/world-model-generator/figures-research.html) already demonstrates broad workflow simulation. The narrower hypothesis here is that a consultant will value a portable explanation of the exact customer exception that makes an otherwise plausible automation unsafe.

The cheapest test is one supervised session on two de-identified historical rollouts with different receipt policies. Ask an ERP implementation partner to teach each one, mark missing assumptions, then compare Trial's findings to their previous release checklist. Record questions, elapsed review time, client-confirmed mistakes and false alarms. Ask whether they would pay for the same check at the next release. No partner demand has been validated.

## Browser checks

Chrome records the 96-unit demonstration, chooses Hold for 95 received, tries a return, validates a repaired write and compares the downloaded rule with the shared v2 fixture.

Run `python3 -B -S browser_check.py` in an isolated checkout with Chrome and a matching ChromeDriver on your path. Stop any previous instance first. The test starts its own loopback process, checks 1440 and 390 pixel viewports and saves captures under `dist/browser/`. A phone viewport in headless Chrome does not establish physical device compatibility.
