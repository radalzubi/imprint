# Receiving dock

Open **Try different answers** below the proof or append `#experiment` to the page URL. The proof compares unknown and zero allowances in [a direct test](test_editorial.py).

Open `lab/index.html` directly with a modern browser. All scripts, styles and geometry are local. For direct handoff, place the contents of Trial's `lab/` in a sibling folder named `trial/` and this lab in `imprint/`. For example, from this repository with Trial checked out next door, run the following in a fresh shell.

```sh
d=$(mktemp -d)
cp -R lab "$d/imprint"
cp -R ../trial/lab "$d/trial"
python3 -m http.server 8700 --bind 127.0.0.1 --directory "$d"
```

Visit http://127.0.0.1:8700/imprint/. An individual copy can still export a file. All records are fictional. A direct transfer puts the validated workflow in a URL fragment, visible in browser history. Keep real records out of this sandbox.

## Reproduce a lesson

1. At $25 each, clearing 32 of 96 would release $800. All 42 rules accept that first bill, so paying for 32 rules out none of them. Holding the bill conflicts with all 42. “It depends” pauses the lesson.
2. Choose Pay now, then Hold on the 96-unit bill with 95 received. At zero allowance, only the order rule would clear. Holding selects the receipt gate. With an allowance of t units the witness instead receives 95 − t. That puts the bill one above the strict limit for every supported setting.
3. Try Full pallet and Return. A single return puts $25 of the bill above net receipts. Missing evidence holds. A price of $26 flags manual review outside the rule. Only matched-price quantities go into the actual contract. A probe never silently becomes a teaching example.
4. Choose **Approve rule for testing** and **Download rule**. Check the file with Python using the command below, replacing the example path as necessary. Trial can read the file or open a direct link. No real approval or accounting write occurs.

```sh
python3 -c 'import contract,pathlib,sys; print(contract.loads(pathlib.Path(sys.argv[1]).read_bytes()))' workflow.v2.json
python3 -B -S -m unittest discover -q
python3 -B -S audit.py
```

Node 20+ enables the additional browser contract test. It compares 20 valid and failing inputs with Python, then verifies 84 generated exports covering both policies, both tenants and all 21 allowances. The full Python audit separately exercises synthesis and the local portal. This guided two-question lesson uses the closed-form witness above. For arbitrary demonstrations, search, rollback and portal repair use the existing Python studio.

## Boundaries and replays

The 42 rules combine two checks and 21 allowances. None requires the entire order to arrive. The user sets an allowance explicitly. The decision at the chosen allowance can be unique while several other allowances still fit. For example, holding at +0 after 95 arrived isolates net receipts with zero allowance. Holding at +4 after 91 arrived leaves five allowances. Try **96 billed, 32 here**, then **Request a corrected bill**. The new invoice covers 32 units. The sandbox cannot partially settle an outstanding 96-unit bill. The flip button changes only billed units to the nearest opposite decision at the fixed allowance.

**Share this example** selects a URL with the customer, taught policy, allowance and probe. Opening it rebuilds the lesson and requires approval again. The link never sends a message. Switching customers clears the lesson, approval, saved-link fields and allowance. The new lesson starts at +0. The [cross-repository check](https://github.com/radalzubi/trial/blob/main/lab_check.py) exercises this reset after approval at +20.

For cross-browser-size regression checks, see [Trial's integration script](https://github.com/radalzubi/trial/blob/main/lab_check.py). With complete sibling checkouts, Chromium and Python Playwright installed, run `python ../trial/lab_check.py`. The run uses in-memory assets with network disabled. On this shared Linux host Chromium 156 took 10.90 ms median at 58f07ef and 4.60 ms after these additions for alternating 95/96-carton SVG render plus layout at 1440 px. Each series drops five warmups and uses 20 samples. Scheduling and JIT variance are large. This single run does not establish a speedup or end-to-end latency.

The allowance inspector enumerates two exportable policies and all 21 unit allowances. At +4, holding a 96-carton invoice after 91 arrived allows receipt tolerances 0 to 4. Paying instead admits all 21 order-only rules plus receipt allowances 5 to 20. A different full-delivery policy would need a contract extension.

## Drag, teach, contradict

Drag vertically on the pallet, press arrows or Page Up/Down on it, or adjust the labeled ranges. Arrivals cap returns. Choose a whole bill from 1–117 units. These limits span the maximum 96+20 order allowance and one unit beyond. The separate probe still accepts larger bills and missing receipts. Editing a range changes a proposed observation. Only Pay now or Hold records evidence. In probe mode the same controls affect a test line only.

The two rows represent order-only and net receipts. Columns run from +0 through +20, with the chosen allowance outlined. Marks preview the pending answer among surviving rules. A new decision removes inconsistent policies. Edit previews the search with the edited example withheld. Contradict adds a deliberately opposite answer on the same quantities. A missing question, contradiction or duplicate blocks export. Undo removes the last answer. Select Edit to change a prior one. Shared links restore the evidence and probe without approval. Previously saved links with two examples still work.

The [search](lab/lesson.js) enumerates all 42 candidates after each answer. The first guided split keeps the original one-carton witness. Later splits minimize the absolute difference between counts predicting clear and hold. For a bill b and net receipt n, the minimum passing allowances are b − 96 and b − n. Clamping to 0…21 preserves every decision. Each pair g ≤ h in that range is realizable by billing 96+g and receiving 96+g−h. This covers all partitions because n ≤ 96. For conflicting lessons the search tests subsets from smallest to largest. It highlights the first shortest conflict in answer order. Other conflicts may coexist. A single unsupported answer also suffices to reject every policy.

The [tests](test_lab.py) recover every target from a partial delivery in at most eight scripted answers, including the first. Only two policy families are supported. A unique match at your chosen allowance need not identify a unique rule across all allowances. Tolerance is a quantity assumption. Prices, currencies and partial settlements remain outside the exported effect.

## Two individually valid invoices

The probe compares INV-A and INV-B against the same 32 delivered cartons. Each 32-carton bill costs $800. Any exported policy accepts each line independently. The contract carries no prior invoices. The separate Trial race serializes the reservations and waits for a second delivery before releasing the other 32. The usual approved workflow handoff continues to send exactly the validated workflow.v2 to Trial’s holdout.

## Independent evidence checks

Run `python3 -B -S -m unittest test_reference -v` with Node 20+ installed. The [interval check](test_reference.py) intersects a lower bound from each clear with an upper bound from each hold. It compares the surviving sets, duplicate handling, eligibility for export and minimal conflict witnesses across 600 generated lessons using seed 960032. On 16 splittable examples it also compares the proposed question with every combination of 97 net receipts and 117 positive bills. The starting 32-of-96 walkthrough deliberately uses a one-carton witness.

**Try again** removes the conflicting or duplicate answer identified by the check. A later unrelated answer survives. Use **Next** under a probe to cycle the test cases without retraining. Source and test links use pinned revisions. They require a connection, while all decision logic remains local.

## Try to break your own decision

Leave North and zero allowance selected. Press **Pay now** twice, then **Test & export** and **Find the first failure**. Order-only accepts the first mismatch. All 96 arrived but one returned. Billing $2,400 exceeds North’s net limit by $25. The proposed repair changes answer #2. **Revise & recheck** creates revision 2, reruns the same case and the whole domain, and clears approval. **Restore my rule** undoes that revision before further edits. Reapprove to send the actual revision to Trial.

The [search](lab/sweep.js) covers 4,753 pairs of known arrivals (96 down to 0) and returns (0 through arrivals), then bills from 1 to 117. Both quantity rules have monotone decisions in billed quantity. Binary search through the real workflow engine locates each last accepted bill. The difference from the target threshold counts exactly how many bills fail in that pair, including when no positive bill clears. The first disagreement is one above the smaller threshold. These 556,101 synthetic combinations have no frequency weights. The result says nothing about absent receipts, unmatched prices, multiple bills or future accuracy.

North requires net receipts and South uses the order, both at zero allowance. Choosing another benchmark leaves your customer unchanged. The alternative target permits 105% of net rounded down. No fixed allowance can meet that target. Try 84 on 80 and 43 on 40. A proposed exact repair lists every changed label. If the revised labels no longer distinguish the policy families it also proposes 96 billed on 95 received. At the 12-answer cap, free a slot explicitly or leave the lesson unchanged.

Run `python3 -B -S -m unittest test_sweep -v` with Node. The independent check enumerates all 117 bills at each possible net quantity with multiplicity 97 minus net. It compares both signed counts and the first case for all 42 rules and three targets. The browser round trip lives in [Trial](https://github.com/radalzubi/trial/blob/main/test_adversarial_browser.py).

## How many answers actually identify the rule?

The allowance is chosen explicitly. With +0, paying both initial bills picks order-only. Yet **41 of the 42 combinations** still explain the two answers when the allowance is unknown. Holding a 97-unit bill against all 96 received rules out every remaining alternative. The explanation under **Your answers and the rules they allow** shows a shortest check. **Teach another** loads the next proposed quantities. Only your own answer becomes evidence. **Find a bill where rules disagree** still chooses a balanced question. The 12-answer limit still applies.

The [search](lab/specificity.js) includes the supplied rule and every other combination that agrees on all saved answers. For each possible follow-up it computes which rivals make the same decision. A single question works when no rival agrees. If none works, a pair works when no rival agrees twice. In the example above, the search already knows the answer on 96 billed against 95 received. For a different lesson where nothing is known, two questions always suffice.

- To identify order-only +t, clear a bill of 96+t on 75+t received. All net-receipt rules and smaller order allowances hold. When t is below 20, hold a bill of 97+t with all 96 received to exclude larger order allowances.
- To identify net receipts +t, hold a bill of 96 on 95−t received. All order-only policies and larger receipt allowances would clear. When t is positive, clear 96 on 96−t received to exclude smaller allowances.

These are existence proofs. The displayed check can use a different equally short set. For an arbitrary complete line, clamp the minimum passing allowance for each family to 0…21. The receipt requirement is at least the order requirement even for overdelivery. Every possible pair occurs on the 96-carton pallet. Unknown counts make every policy hold and cannot separate two rules.

Three different minimum claims have different scopes. The shipment sweep reports the first mismatch **in the documented order**, with the lowest failing bill at those quantities. A repair changes the fewest labels while keeping all quantities and applying the named benchmark at +0. Every changed answer is forced. The editor adds one example only when needed for its two-answer minimum or to distinguish the two families at +0. The optional shortest check asks how many extra predictions distinguish the exact allowance too.

Run `python3 -B -S -m unittest test_specificity test_sweep -v`. An independent [oracle](test_specificity.py) checks 336 synthetic workflow.v2 lessons across both tenants, including missing quantities and the 12-answer cap. It tries all 11,349 net-receipt and bill pairs for single-question minimality and verifies that each proposed set leaves exactly one rule. Conflict checks compare all smaller subsets and tie order. The [repair checks](test_sweep.py) also cover non-96 orders, one-row lessons and an existing distinguishing bill. Only the bounded 96-carton editor can be reopened from Trial.
