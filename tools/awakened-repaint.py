#!/usr/bin/env python3
"""M415: repaint awakened (stage-3) grimoire portraits off each form's LOCKED MODEL ICON.

Subject  = public/open/spirits/<name>-icon.png (the locked 3D model's render; every one of the 160
           stage-3 forms has one). Upscaled to 1024 before upload: the icons are 160 px.
Style    = the locked house watercolour (style target assets/stage2/001-vulnara.png, the same HOUSE
           prompt that produced every locked stage-2/3 portrait: athernyx assets/stage3/gen_awakened.py).
           Kontext Pro takes ONE input image, so the style is carried by that prompt, not a 2nd image.
Model    = black-forest-labs/flux-kontext-pro on Replicate ($0.04/image, commercial output).
           NEVER flux-dev, never anything under akatskii-web/public (non-commercial).
Canon    = the ledger's own `canon_motifs` line, parentheticals stripped (positive phrasing only).

SPEND LEDGER: every paid call appends one JSON line (form, prediction id, usd, time, status) to
docs/looks/m415-spend-ledger.jsonl the moment Replicate hands back a prediction id. Before every
call the ledger total + PRICE is checked against the cap (default $18.50, --cap to override);
past it the script REFUSES and exits 3 without touching the network.

METHODS (--method, default "portrait" since the 12-04 v2 slice): icon | multi | portrait | flux2,
each booked at its own usd; --run-cap caps what ONE run may add to the ledger (exit 3 past it).

usage:
  python3 tools/awakened-repaint.py --out docs/looks/m415-pilot-2026-12-04 vulnarkor arcvex ...
  python3 tools/awakened-repaint.py --cap 0.32 --dry-run vulnarkor      # cap test, no network
Outputs: <out>/<name>.png (+ <out>/sheet.png via --sheet).
The token is read from /root/guardia-core/.env at call time; never printed.
"""
import argparse, base64, io, json, os, re, sys, time
from datetime import datetime, timezone

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEDGER_ST3 = "/root/athernyx/assets/stage3/grimoire-ledger-stage3.json"
ICONS = os.path.join(REPO, "public/open/spirits")
GRIMOIRE = os.path.join(REPO, "public/spirits/grimoire")
SPEND = os.path.join(REPO, "docs/looks/m415-spend-ledger.jsonl")
PRICE = 0.04  # kontext-pro, the pilot method
DEFAULT_CAP = 18.50  # Alex topped Replicate to ~$19 (hub 12-04); was 9.50
MODEL = "black-forest-labs/flux-kontext-pro"
STAGE3 = "/root/athernyx/assets/stage3"
# METHODS (v2 slice 12-04). usd = what the ledger books per call: the listed price, rounded UP where
# the model also bills compute seconds (multi-image app) or per megapixel in+out (flux-2-pro).
METHODS = {
    "icon":      {"model": MODEL, "usd": 0.04, "doc": "pilot: Kontext Pro off the model icon only"},
    "multi":     {"model": "flux-kontext-apps/multi-image-kontext-pro", "usd": 0.05,
                  "doc": "(a) img1 = painted portrait (style), img2 = model icon (subject)"},
    "portrait":  {"model": MODEL, "usd": 0.04,
                  "doc": "(b) Kontext Pro ON the painted portrait, prompted with the canon changes"},
    "flux2":     {"model": "black-forest-labs/flux-2-pro", "usd": 0.05,
                  "doc": "(c) FLUX.2 pro, input_images = [portrait, model icon]"},
    "fix":       {"model": MODEL, "usd": 0.04,
                  "doc": "redo: Kontext Pro ON the current take in --out, a targeted canon fix (eyes, mane)"},
}
# REDO (final slice 12-04): the current take is edited in place; each earlier take is kept as
# <name>.take<N>.png, and a form gets at most MAX_REDOS fixes (hub brief: max 2 redos per form).
MAX_REDOS = 2
EYES_FIX = ("Recolour the creature's eyes: both irises a clear saturated violet purple "
            "(amethyst), the same violet as its brow gem; no teal, no cyan, no blue, no brown in the eyes.")
FIXES = {  # extra per-form fix, from the ledger's canon_motifs (no new design)
    "vulnarcelle": ("Give it its canon round crystal mane: a full ring of large pointed ice-crystal "
                    "shards standing out all round the head and over the shoulders like a lion's mane, "
                    "pale ice blue and cream-white, clearly visible against the background, with small "
                    "cyan lightning bolts running through the mane. The shard ring is big and bold: it "
                    "frames the whole face and spills down over the neck, chest and both shoulders. The face stays open, head held high, "
                    "tail plume up."),
}
# v2 WINNER (12-04 method slice, sheet docs/looks/m415-v2-2026-12-04/sheet-v2.jpg): "portrait".
# multi returned image 1 almost untouched (drums kept on Vulnarceth); flux2 blended but drifted the
# palette/background and painted a fake signature on Mesathar; icon (pilot) = washed 3D facets.
# A form whose ledger row names no canon change keeps its locked portrait: no call, no spend.
DEFAULT_METHOD = "portrait"
FORBIDDEN = ("/root/akatskii-web/public",)

HOUSE = (
    "Repaint this exact creature as a soft painterly storybook illustration in watercolour and "
    "coloured pencil on warm cream paper. Keep the creature's design completely unchanged: the "
    "same pose, the same anatomy, the same proportions, the same colours, and every marking, "
    "gem, crest, tail and glow exactly where it already is. Change only the painting style "
    "and the background. Set it on a plain warm butter-cream watercolour wash with soft paper "
    "grain showing through, and put a single soft-edged shadow pool beneath the creature in a "
    "muted tint of its own colour. Paint the body in soft luminous watercolour with visible "
    "brush strokes and pencil linework, matte hand-painted surface, colour soaking into the "
    "paper, gentle painted edges, warm and hand-made. Keep every glowing part glowing, but "
    "painted as soft luminous washes of colour. The creature stays exactly as powerful and as "
    "fierce as it already is, centred and filling most of the picture."
)


def spent(path=SPEND):
    if not os.path.exists(path):
        return 0.0, 0
    tot, n = 0.0, 0
    for line in open(path):
        line = line.strip()
        if line:
            tot += float(json.loads(line)["usd"]); n += 1
    return round(tot, 2), n


def may_spend(cap, path=SPEND, price=PRICE):
    """True when one more `price` call keeps the ledger total <= cap."""
    tot, _ = spent(path)
    return round(tot + price, 2) <= round(cap, 2) + 1e-9


def run_may_spend(run_spent, run_cap, price=PRICE):
    """Per-RUN cap: True when this run's spend + one more call stays <= run_cap (None = no run cap)."""
    return run_cap is None or round(run_spent + price, 2) <= round(run_cap, 2) + 1e-9


def append(entry, path=SPEND):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "a") as f:
        f.write(json.dumps(entry) + "\n")


def forms():
    d = json.load(open(LEDGER_ST3))
    return {l["name"].lower(): l for l in d["locks"]}


def motif_clause(lock):
    m = lock.get("canon_motifs") or ""
    m = re.sub(r"\s*\([^)]*\)", "", m).strip().rstrip(".")
    return f" Its canon look, keep all of it: {m}." if m else ""


def prompt_for(lock):
    return HOUSE + motif_clause(lock)


def icon_path(name):
    p = os.path.join(ICONS, f"{name}-icon.png")
    if any(p.startswith(r) for r in FORBIDDEN):
        raise SystemExit(f"refuse: {p} is non-commercial source")
    if not os.path.exists(p):
        raise SystemExit(f"no locked model icon for {name}: {p}")
    return p


def token():
    for line in open("/root/guardia-core/.env"):
        if line.startswith("REPLICATE_API_TOKEN="):
            return line.split("=", 1)[1].strip().strip('"')
    raise SystemExit("REPLICATE_API_TOKEN missing")


def data_uri(path):
    from PIL import Image
    im = Image.open(path).convert("RGB").resize((1024, 1024), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "PNG")
    return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()


def style_ref(lock):
    """The form's locked PAINTED portrait (full-res, athernyx stage3): its own `file`, or for the
    model-locked foxes the painted riff named in `method` ('painted riff X stays private reference')."""
    f = lock.get("file", "")
    m = re.search(r"painted riff (\S+\.png)", lock.get("method", ""))
    cand = f if f.endswith(".png") and "/" not in f else (m.group(1) if m else None)
    if not cand:
        return None
    p = os.path.join(STAGE3, cand)
    return p if os.path.exists(p) else None


STYLE_WORDS = (
    "a soft painterly storybook illustration in watercolour and coloured pencil on warm cream "
    "paper: visible brush strokes, pencil linework, paper grain, soft diffuse lighting, colour "
    "soaking into the paper, matte hand-painted surfaces, never a 3D render, no hard facets, "
    "no plastic shine"
)


def method_prompt(method, lock):
    mot = re.sub(r"\s*\([^)]*\)", "", lock.get("canon_motifs") or "").strip().rstrip(".")
    if method == "icon":
        return prompt_for(lock)
    if method in ("multi", "flux2"):
        a, b = ("image 1", "image 2") if method == "multi" else ("the first image", "the second image")
        return (f"{a} is the canonical painted portrait of this creature; {b} is a 3D model of the "
                f"same creature. Paint ONE new picture of the creature as {STYLE_WORDS}, matching "
                f"{a}'s painting style, paper texture, brushwork, light and warm cream background "
                f"exactly. Take the creature's colours, materials, markings, glow and fur or shell "
                f"texture from {a}; take its body shape, proportions, pose and silhouette from {b}. "
                f"Full body, centred, filling most of the picture, one soft shadow pool beneath it."
                + (f" Its canon look: {mot}." if mot else ""))
    if method == "fix":
        return (EYES_FIX + " " + FIXES.get(lock["name"].lower(), "") +
                " Keep everything else in this painting exactly as it is: the same creature, pose, "
                "palette, watercolour and coloured pencil style, paper grain and background.").replace("  ", " ")
    if method == "portrait":
        if not mot:
            return None  # the portrait IS the canon: nothing to change, keep it (no spend)
        return ("Edit this painting so the creature matches its final canon design: " + mot + ". "
                "Wherever the creature or its props differ from that design, change them: replace "
                "any object the design does not name with the one it does, and add every named "
                "feature that is missing, clearly visible. "
                "Keep the painting itself unchanged: the same watercolour and coloured pencil style, "
                "brushwork, paper grain, soft light, warm cream background and framing. Change only "
                "what the design needs; it stays the same species, same character, same palette.")
    raise SystemExit(f"unknown method {method}")


def method_input(method, lock, name):
    icon, ref = data_uri(icon_path(name)), style_ref(lock)
    if method == "icon":
        return {"input_image": icon, "safety_tolerance": 2}
    if method == "fix":
        return {"input_image": data_uri(FIX_SRC[name]), "safety_tolerance": 2}
    if not ref:
        raise SystemExit(f"{name}: no painted portrait for method {method}")
    if method == "multi":
        return {"input_image_1": data_uri(ref), "input_image_2": icon, "safety_tolerance": 2}
    if method == "portrait":
        return {"input_image": data_uri(ref), "safety_tolerance": 2}
    if method == "flux2":
        return {"input_images": [data_uri(ref), icon], "resolution": "1 MP", "safety_tolerance": 2}


RUN = {"spent": 0.0}
FIX_SRC = {}  # name -> the take being fixed (set by main for --method fix)


def redos(out, name):
    """Earlier takes of <name> kept in out as <name>.take<N>.png = redos already done."""
    return sorted(f for f in os.listdir(out) if re.fullmatch(re.escape(name) + r"\.take\d+\.png", f))


def run_one(name, lock, out, cap, method=DEFAULT_METHOD, run_cap=None):
    import requests
    M = METHODS[method]; price = M["usd"]
    if not may_spend(cap, price=price) or not run_may_spend(RUN["spent"], run_cap, price):
        tot, n = spent()
        print(f"REFUSED {name}: ledger ${tot:.2f} ({n} calls), this run ${RUN['spent']:.2f}; + ${price:.2f} "
              f"would pass cap ${cap:.2f} / run cap {run_cap}", flush=True)
        sys.exit(3)
    prompt = method_prompt(method, lock)
    if prompt is None:
        print(f"  {name}: method {method}: no canon change on a locked portrait, keep it (no spend)"); return None
    h = {"Authorization": f"Bearer {token()}", "Content-Type": "application/json"}
    body = {"input": {"prompt": prompt, "aspect_ratio": "1:1", "output_format": "png",
                      **method_input(method, lock, name)}}
    r = requests.post(f"https://api.replicate.com/v1/models/{M['model']}/predictions", headers=h, json=body, timeout=60)
    if r.status_code >= 400:
        print(f"  {name}: HTTP {r.status_code} {r.text[:300]}", flush=True); r.raise_for_status()
    p = r.json()
    entry = {"form": name, "prediction": p["id"], "usd": price, "model": M["model"], "method": method,
             "time": datetime.now(timezone.utc).isoformat(timespec="seconds"), "status": "created"}
    append(entry)  # counted from the moment it exists: conservative (failed runs are not billed)
    RUN["spent"] = round(RUN["spent"] + price, 2)
    t0 = time.time()
    while p["status"] not in ("succeeded", "failed", "canceled") and time.time() - t0 < 300:
        time.sleep(3)
        p = requests.get(p["urls"]["get"], headers=h, timeout=60).json()
    if p["status"] != "succeeded":
        print(f"  {name}: {p['status']} {p.get('error')}", flush=True)
        return None
    url = p["output"] if isinstance(p["output"], str) else p["output"][0]
    img = requests.get(url, timeout=180); img.raise_for_status()
    dest = os.path.join(out, f"{name}.png")
    open(dest, "wb").write(img.content)
    print(f"  {name}: saved {dest} ({len(img.content)//1024} KB) pred {p['id']}", flush=True)
    return dest


def old_portrait(lock):
    """The portrait the grimoire ships today for this form: public/spirits/grimoire/<sp>-<el>-<br>.webp."""
    suffix = f"-{lock['element']}-{lock['branch']}.webp"
    hits = [f for f in os.listdir(GRIMOIRE) if f.endswith(suffix)]
    # species folder key is the build's species id; match by the form's icon-derived name is not
    # possible, so match on the ledger analog / spirit id appearing in the file key.
    an = lock.get("analog", "")
    # sheet-only lookup; the dewbear ledger analog says tardigrade where the build says water-bear
    for key in (an, {"tardigrade": "water-bear"}.get(an, an), lock["spirit"]):
        for f in hits:
            if f.startswith(f"{key}-"):
                return os.path.join(GRIMOIRE, f)
    return None


def sheet(names, out, fl, pilot=None):
    """v2 sheet: grimoire today | pilot take (icon method) | v2 (out/<n>.png, else the kept portrait)."""
    from PIL import Image, ImageDraw
    S, L = 320, 22
    cols = ["grimoire today", "pilot (model icon)", "v2 (painted portrait + canon edit)"]
    W = Image.new("RGB", (S * 3, (S + L) * len(names) + L), (250, 247, 240))
    d = ImageDraw.Draw(W)
    for c, t in enumerate(cols):
        d.text((c * S + 8, 4), t, fill=(60, 50, 40))
    for i, n in enumerate(names):
        y = L + i * (S + L)
        new = os.path.join(out, f"{n}.png")
        kept = not os.path.exists(new)
        d.text((8, y + 4), f"{fl[n]['name']}  ({fl[n]['spirit']} {fl[n]['element']} {fl[n]['branch']})"
               + ("   v2 = portrait KEPT (no canon change, $0)" if kept else ""), fill=(30, 30, 30))
        srcs = [old_portrait(fl[n]), os.path.join(pilot, f"{n}.png") if pilot else None,
                style_ref(fl[n]) if kept else new]
        for c, s in enumerate(srcs):
            if s and os.path.exists(s):
                W.paste(Image.open(s).convert("RGB").resize((S, S), Image.LANCZOS), (c * S, y + L))
    p = os.path.join(out, "sheet-v2.jpg"); W.save(p, quality=88); print("sheet", p)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("forms", nargs="*")
    ap.add_argument("--out", default=os.path.join(REPO, "docs/looks", f"m415-{datetime.now():%Y-%m-%d}"))
    ap.add_argument("--cap", type=float, default=DEFAULT_CAP)
    ap.add_argument("--run-cap", type=float, default=None, help="max $ THIS run may add to the ledger")
    ap.add_argument("--method", choices=sorted(METHODS), default=DEFAULT_METHOD)
    ap.add_argument("--dry-run", action="store_true", help="check the cap + inputs, no network")
    ap.add_argument("--sheet", action="store_true", help="only (re)build the side-by-side sheet")
    ap.add_argument("--pilot", default=os.path.join(REPO, "docs/looks/m415-pilot-2026-12-04"))
    a = ap.parse_args()
    fl = forms()
    bad = [n for n in a.forms if n.lower() not in fl]
    if bad:
        raise SystemExit(f"not stage-3 forms: {bad}")
    names = [n.lower() for n in a.forms]
    os.makedirs(a.out, exist_ok=True)
    if a.sheet:
        return sheet(names, a.out, fl, a.pilot)
    for n in names:
        icon_path(n)
        if a.dry_run:
            price = METHODS[a.method]["usd"]
            if not may_spend(a.cap, price=price) or not run_may_spend(RUN["spent"], a.run_cap, price):
                tot, k = spent()
                print(f"REFUSED {n}: ledger ${tot:.2f} ({k} calls), run ${RUN['spent']:.2f} + ${price:.2f} "
                      f"would pass cap ${a.cap:.2f} / run cap {a.run_cap}")
                sys.exit(3)
            RUN["spent"] = round(RUN["spent"] + price, 2)  # dry-run books it against the run cap only
            print(f"ok {n}: would spend ${price:.2f} via {a.method} (ledger ${spent()[0]:.2f}, cap ${a.cap:.2f})")
            continue
        cur = os.path.join(a.out, f"{n}.png")
        if a.method == "fix":
            if not os.path.exists(cur):
                print(f"  {n}: no take in {a.out} to fix, skipped"); continue
            k = len(redos(a.out, n))
            if k >= MAX_REDOS:
                print(f"  {n}: already {k} redos (max {MAX_REDOS}), skipped (no spend)"); continue
            keep = os.path.join(a.out, f"{n}.take{k}.png")
            os.rename(cur, keep); FIX_SRC[n] = keep
            if run_one(n, fl[n], a.out, a.cap, a.method, a.run_cap) is None and not os.path.exists(cur):
                os.rename(keep, cur)  # failed: the old take stays current
            time.sleep(2); continue
        if os.path.exists(cur):
            print(f"  {n}: already in {a.out}, skipped (no spend)"); continue
        run_one(n, fl[n], a.out, a.cap, a.method, a.run_cap)
        time.sleep(2)
    tot, k = spent()
    print(f"ledger: ${tot:.2f} over {k} calls (cap ${a.cap:.2f})")


if __name__ == "__main__":
    main()
