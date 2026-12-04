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
PRICE = 0.04
DEFAULT_CAP = 18.50  # Alex topped Replicate to ~$19 (hub 12-04); was 9.50
MODEL = "black-forest-labs/flux-kontext-pro"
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


def may_spend(cap, path=SPEND):
    """True when one more PRICE call keeps the ledger total <= cap."""
    tot, _ = spent(path)
    return round(tot + PRICE, 2) <= round(cap, 2) + 1e-9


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


def run_one(name, lock, out, cap):
    import requests
    if not may_spend(cap):
        tot, n = spent()
        print(f"REFUSED {name}: ledger ${tot:.2f} ({n} calls) + ${PRICE:.2f} would pass cap ${cap:.2f}", flush=True)
        sys.exit(3)
    h = {"Authorization": f"Bearer {token()}", "Content-Type": "application/json"}
    body = {"input": {"prompt": prompt_for(lock), "input_image": data_uri(icon_path(name)),
                      "aspect_ratio": "1:1", "output_format": "png", "safety_tolerance": 2}}
    r = requests.post(f"https://api.replicate.com/v1/models/{MODEL}/predictions", headers=h, json=body, timeout=60)
    r.raise_for_status()
    p = r.json()
    entry = {"form": name, "prediction": p["id"], "usd": PRICE, "model": MODEL,
             "time": datetime.now(timezone.utc).isoformat(timespec="seconds"), "status": "created"}
    append(entry)  # counted from the moment it exists: conservative (failed runs are not billed)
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


def sheet(names, out, fl):
    from PIL import Image, ImageDraw
    S, L = 320, 22
    cols = ["grimoire today", "model icon (subject)", "new take"]
    W = Image.new("RGB", (S * 3, (S + L) * len(names) + L), (250, 247, 240))
    d = ImageDraw.Draw(W)
    for c, t in enumerate(cols):
        d.text((c * S + 8, 4), t, fill=(60, 50, 40))
    for i, n in enumerate(names):
        y = L + i * (S + L)
        d.text((8, y + 4), f"{fl[n]['name']}  ({fl[n]['spirit']} {fl[n]['element']} {fl[n]['branch']})", fill=(30, 30, 30))
        srcs = [old_portrait(fl[n]), icon_path(n), os.path.join(out, f"{n}.png")]
        for c, s in enumerate(srcs):
            if s and os.path.exists(s):
                W.paste(Image.open(s).convert("RGB").resize((S, S), Image.LANCZOS), (c * S, y + L))
    p = os.path.join(out, "sheet.png"); W.save(p); print("sheet", p)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("forms", nargs="*")
    ap.add_argument("--out", default=os.path.join(REPO, "docs/looks", f"m415-{datetime.now():%Y-%m-%d}"))
    ap.add_argument("--cap", type=float, default=DEFAULT_CAP)
    ap.add_argument("--dry-run", action="store_true", help="check the cap + inputs, no network")
    ap.add_argument("--sheet", action="store_true", help="only (re)build the side-by-side sheet")
    a = ap.parse_args()
    fl = forms()
    bad = [n for n in a.forms if n.lower() not in fl]
    if bad:
        raise SystemExit(f"not stage-3 forms: {bad}")
    names = [n.lower() for n in a.forms]
    os.makedirs(a.out, exist_ok=True)
    if a.sheet:
        return sheet(names, a.out, fl)
    for n in names:
        icon_path(n)
        if a.dry_run:
            if not may_spend(a.cap):
                tot, k = spent()
                print(f"REFUSED {n}: ledger ${tot:.2f} ({k} calls) + ${PRICE:.2f} would pass cap ${a.cap:.2f}")
                sys.exit(3)
            print(f"ok {n}: would spend ${PRICE:.2f} (ledger ${spent()[0]:.2f}, cap ${a.cap:.2f})")
            continue
        if os.path.exists(os.path.join(a.out, f"{n}.png")):
            print(f"  {n}: already in {a.out}, skipped (no spend)"); continue
        run_one(n, fl[n], a.out, a.cap)
        time.sleep(2)
    tot, k = spent()
    print(f"ledger: ${tot:.2f} over {k} calls (cap ${a.cap:.2f})")


if __name__ == "__main__":
    main()
