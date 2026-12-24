# Quantity workflow exchange

The canonical example is [workflow.sample.json](workflow.sample.json). Imprint and Trial keep independent copies of [contract.py](contract.py). The two products exchange only data. No application imports another application's implementation. Trial can accept a file from any author that satisfies the same requirements.

Use `contract.loads(raw)` for an untrusted byte or string payload. It checks the 4 KiB size limit, requires UTF-8 and rejects duplicate keys at every depth, fractions, nonfinite numbers, invalid examples and extra fields. Use `contract.validate(obj)` only after an equivalent transport has already handled original bytes and duplicate detection. It returns an independent copy. In both cases the consumer must separately check the selected tenant before execution. A valid file supplies no identity or authority.

| Field | workflow.v1 | workflow.v2 |
| --- | --- | --- |
| schema | workflow.v1 | workflow.v2 |
| tenant | north or south | north or south |
| policy | two_way or three_way | two_way or three_way |
| tolerance | Integer 0 | Integer 0 through 20 |
| revision | Absent | Integer 1 through 1,000,000 within this lesson |
| preconditions | Absent | Exact ordered list of quantity.v1, single_line, same_unit, matched_price |
| permissions | Absent | Exact ordered list of line.read, quantity.record |
| effects | Absent | Exact ordered list containing quantity.decision.v1 |
| examples | Absent | Array of 1 through 12 distinct, consistent examples |

An example contains exactly `ordered`, `billed`, `received`, `returned` and `decision`. Order and bill are integers in 1 through 1,000,000. Received and returned are integers in 0 through 1,000,000 or JSON null. Known returns may not exceed known receipts. Booleans never count as integers. Decisions are `clear` or `hold`. Unique example inputs must agree with the proposed policy. They are evidence about what was taught, never an evaluation answer key.

Both policies hold missing inputs. Otherwise two_way clears only when the bill is no larger than order plus tolerance. Three_way additionally requires the bill to be no larger than gross receipt minus returns plus tolerance. These are absolute quantities. A clear is a quantity-check result in a local simulation. Neither policy can approve or pay anything.

In v2 the receiver must enforce the preconditions in its own sandbox. This contract cannot represent a full-delivery condition, a price exception, varying units, an aggregate of multiple lines or a partially consumed order. Reject or explicitly abstain on such inputs. A revision is local history within one lesson. It is neither an authorization nor a globally unique deployment identifier.

## Repeat the file exchange

From Imprint, create a fresh scripted North example.

```sh
python3 -B audit.py --export north.json
```

Copy it to Trial, or supply the exact path there.

```sh
python3 -B engine.py --workflow north.json --tenant north --gate
```

The original nine North decisions should all agree. A South destination for that same file must be rejected. This is a fixture check. A rollout requires a separate customer rubric, release-specific review and evidence beyond the teaching examples.
