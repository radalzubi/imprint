# Receiving dock

Open `lab/index.html` directly with a modern browser. All scripts, styles and geometry are local. For direct handoff, place the contents of Trial's `lab/` in a sibling folder named `trial/` and this lab in `imprint/`. For example, from this repository with Trial checked out next door, run the following in a fresh shell.

```sh
d=$(mktemp -d)
cp -R lab "$d/imprint"
cp -R ../trial/lab "$d/trial"
python3 -m http.server 8700 --bind 127.0.0.1 --directory "$d"
```

Visit http://127.0.0.1:8700/imprint/. An individual copy can still export a file. All records are fictional. A direct transfer puts the validated workflow in a URL fragment, visible in browser history. Keep real records out of this sandbox.

## Reproduce a lesson

1. At $25 each, clearing 32 of 96 would release $800. Holding that first bill or answering “It depends” blocks export.
2. Choose Pay now, then Hold on the 96-unit bill with 95 received. At zero allowance, only the order rule would clear. Holding selects the receipt gate. With an allowance of t units the witness instead receives 95 − t. That puts the bill one above the strict limit for every supported setting.
3. Try Full pallet and Return. A single return puts $25 of the bill above net receipts. Missing evidence holds. A price of $26 flags manual review outside the rule. Only matched-price quantities go into the actual contract. A probe never silently becomes a teaching example.
4. Approve and export. Check the file with Python using the command below, replacing the example path as necessary. Trial can read the file or open a direct link. No real approval or accounting write occurs.

```sh
python3 -c 'import contract,pathlib,sys; print(contract.loads(pathlib.Path(sys.argv[1]).read_bytes()))' workflow.v2.json
python3 -B -S -m unittest discover -q
python3 -B -S audit.py
```

Node 20+ enables the additional browser contract test. It compares 20 valid and failing inputs with Python, then verifies 84 generated exports covering both policies, both tenants and all 21 allowances. The full Python audit separately exercises synthesis and the local portal. This guided two-question lesson uses the closed-form witness above. For arbitrary demonstrations, search, rollback and portal repair use the existing Python studio.

## Boundaries and replays

The candidate display separates a possible full-order requirement from the two exportable checks. The user sets an allowance explicitly. The questions narrow policies at that allowance and cannot identify the allowance from two answers. Try **96 billed, 32 here**, then **Request a corrected bill**. The new invoice covers 32 units. The sandbox cannot partially settle an outstanding 96-unit bill. The flip button changes only billed units to the nearest opposite decision at the fixed allowance.

**Share this example** selects a URL with the customer, taught policy, allowance and probe. Opening it rebuilds the lesson and requires approval again. The link never sends a message.

For cross-browser-size regression checks, see [Trial's integration script](https://github.com/radalzubi/trial/blob/main/lab_check.py). With complete sibling checkouts, Chromium and Python Playwright installed, run `python ../trial/lab_check.py`. The run uses in-memory assets with network disabled. On this shared Linux host Chromium 156 took 10.90 ms median at 58f07ef and 4.60 ms after these additions for alternating 95/96-carton SVG render plus layout at 1440 px. Each series drops five warmups and uses 20 samples. Scheduling and JIT variance are large. This single run does not establish a speedup or end-to-end latency.

The allowance inspector enumerates two exportable policies and all 21 unit allowances. At +4, holding a 96-carton invoice after 91 arrived allows receipt tolerances 0 to 4. Paying instead admits all 21 order-only rules plus receipt allowances 5 to 20. A different full-delivery policy would need a contract extension.
