#!/usr/bin/env python3
"""M415: the spend cap refuses a call past the cap (no network). run: python3 tools/awakened-repaint.test.py"""
import importlib.util, json, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("ar", os.path.join(HERE, "awakened-repaint.py"))
ar = importlib.util.module_from_spec(spec); spec.loader.exec_module(ar)
fails = 0
def ok(c, m):
    global fails
    print(("PASS " if c else "FAIL ") + m); fails += (not c)
with tempfile.TemporaryDirectory() as d:
    L = os.path.join(d, "ledger.jsonl")
    ok(ar.spent(L) == (0.0, 0), "empty ledger = $0")
    for i in range(8): ar.append({"form": f"f{i}", "prediction": f"p{i}", "usd": 0.04}, L)
    ok(ar.spent(L) == (0.32, 8), "8 calls = $0.32")
    ok(not ar.may_spend(0.32, L), "cap 0.32 at 0.32 spent: 9th call refused")
    ok(ar.may_spend(0.36, L), "cap 0.36: 9th call allowed (lands exactly on cap)")
    ok(not ar.may_spend(0.35, L), "cap 0.35: 9th call refused (would pass)")
    ok(ar.may_spend(ar.DEFAULT_CAP, L) and ar.DEFAULT_CAP == 18.50, "default cap $18.50")
    big = os.path.join(d, "big.jsonl")
    for i in range(462): ar.append({"form": "x", "prediction": "p", "usd": 0.04}, big)  # $18.48
    ok(ar.may_spend(18.50, big) is False, "at $18.48 the next $0.04 is refused under $18.50")
# end-to-end refusal on the REAL ledger with a fake cap: exit 3, no network (dry-run)
r = subprocess.run([sys.executable, os.path.join(HERE, "awakened-repaint.py"), "--cap", "0.00", "--dry-run",
                    "--out", tempfile.mkdtemp(), "vulnarkor"], capture_output=True, text=True)
ok(r.returncode == 3 and "REFUSED" in r.stdout, f"CLI refuses with fake cap $0.00 (rc={r.returncode})")
ok("Repaint this exact creature" in ar.prompt_for(ar.forms()["vulnarkor"]) and "(" not in ar.motif_clause(ar.forms()["vulnarkor"]), "prompt = house + motifs, parentheticals stripped")
print(f"{'ALL PASS' if not fails else str(fails)+' FAIL'}"); sys.exit(1 if fails else 0)
