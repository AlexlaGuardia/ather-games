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
# v2 (12-04): methods, per-run cap, the winning default
ok(ar.run_may_spend(0.0, None, 0.05) and ar.run_may_spend(2.45, 2.50, 0.05), "run cap: none = open; 2.45+0.05 lands on 2.50")
ok(not ar.run_may_spend(2.46, 2.50, 0.05), "run cap: 2.46+0.05 refused under 2.50")
ok(ar.DEFAULT_METHOD == "portrait" and ar.METHODS["portrait"]["usd"] == 0.04 and ar.METHODS["multi"]["usd"] >= 0.04 and ar.METHODS["flux2"]["usd"] >= 0.045, "default = portrait; per-method prices booked")
fl = ar.forms()
ok(ar.method_prompt("portrait", fl["mesathar"]) is None, "portrait method on a form with no canon change = keep it (no call)")
pv = ar.method_prompt("portrait", fl["vulnarceth"]) or ""
ok("six-sided storm-crystal discs" in pv and "(" not in pv and "Keep the painting itself unchanged" in pv, "portrait prompt carries the canon motifs, parentheticals stripped")
ok(ar.style_ref(fl["vulnarceth"]).endswith("vulnarc-enigma_01.png") and ar.style_ref(fl["mesathar"]).endswith("049-mesathar.png"), "style ref = painted riff for the foxes, own portrait otherwise")
r = subprocess.run([sys.executable, os.path.join(HERE, "awakened-repaint.py"), "--run-cap", "0.05", "--dry-run", "--method", "multi",
                    "--out", tempfile.mkdtemp(), "vulnarkor", "arcvex"], capture_output=True, text=True)
ok(r.returncode == 3 and r.stdout.count("ok ") == 1 and "REFUSED arcvex" in r.stdout, f"CLI run cap $0.05 allows 1 multi call then refuses (rc={r.returncode})")
# final slice (12-04): the redo method edits the current take, keeps earlier takes, max 2 redos per form
pf = ar.method_prompt("fix", fl["vulnalys"])
ok("violet" in pf and "no teal" in pf and "crystal mane" not in pf, "fix prompt = violet eyes (no mane on a form that has none)")
ok("round crystal mane" in ar.method_prompt("fix", fl["vulnarcelle"]), "vulnarcelle fix carries its canon round crystal mane")
ok(ar.MAX_REDOS == 2 and ar.METHODS["fix"]["usd"] == 0.04, "max 2 redos, fix booked at $0.04")
with tempfile.TemporaryDirectory() as d:
    for f in ("arcvex.png", "arcvex.take0.png", "arcvex.take1.png", "vulnarok.take0.png"): open(os.path.join(d, f), "w").close()
    ok(len(ar.redos(d, "arcvex")) == 2 and len(ar.redos(d, "vulnarok")) == 1 and ar.redos(d, "vulnarkor") == [], "redos counted per form from <name>.take<N>.png")
    r = subprocess.run([sys.executable, os.path.join(HERE, "awakened-repaint.py"), "--method", "fix", "--cap", "0.00",
                        "--out", d, "arcvex"], capture_output=True, text=True)
    ok(r.returncode == 0 and "already 2 redos" in r.stdout and ar.spent(os.path.join(d, "x"))[0] == 0, f"a 3rd redo is skipped before any network (rc={r.returncode})")
print(f"{'ALL PASS' if not fails else str(fails)+' FAIL'}"); sys.exit(1 if fails else 0)
