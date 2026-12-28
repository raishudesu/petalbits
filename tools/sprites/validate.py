"""Check public/sprites against docs/ASSET_SPEC.md: python tools/sprites/validate.py"""
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / "public" / "sprites"
KEYS = {
    "skin": ["#ff0001", "#cc0001", "#990001", "#660001"],
    "hair": ["#00ff01", "#00cc01", "#009901", "#006601"],
    "outfit": ["#0001ff", "#0001cc", "#000199", "#000166"],
}
FULL = (160, 200)
SPEC = {
    "flower": ((24, 24), {"main"}, "rose tulip sunflower daisy peony lily hydrangea carnation"),
    "filler": ((16, 16), {"main"}, "babys-breath lavender waxflower"),
    "greenery": ((24, 32), {"main"}, "eucalyptus fern"),
    "wrap": (FULL, {"back", "front"}, "kraft pink-paper"),
    "ribbon": (FULL, {"main"}, "bow"),
    "avatar": (FULL, {"main"}, "body hands"),
    "face": (FULL, {"main"}, "happy shy wink"),
    "hair": (FULL, {"back", "front"}, "bob long short curly"),
    "outfit": (FULL, {"main", "sleeves"}, "overalls dress sweater"),
    "glasses": (FULL, {"main"}, "round square sunglasses hearts"),
    "hat": (FULL, {"main"}, "beanie straw-hat cap flower-crown cat-ears crown"),
}
# Colors besides the recolor keys. Clothes add a shirt, a trim and shoes to their four keys.
MAX_COLORS = {"flower": 4, "filler": 4, "greenery": 4, "wrap": 4, "ribbon": 4, "face": 4, "avatar": 0, "hair": 0, "outfit": 4,
              "glasses": 5, "hat": 5}
RECOLOR = {("avatar", "body"): "skin", ("avatar", "hands"): "skin", "hair": "hair", "outfit": "outfit"}


def main():
    errors, palette, solid, listed = [], set(), {}, set()

    def check(ok, message):
        if not ok:
            errors.append(message)

    m = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    ids = [(s["type"], s["id"]) for s in m["sprites"]]
    check(len(ids) == len(set(ids)), "duplicate sprite in manifest")
    for t, (_, _, names) in SPEC.items():
        for n in names.split():
            check((t, n) in ids, f"missing sprite {t}/{n}")

    for s in m["sprites"]:
        t, name = s["type"], f"{s['type']}/{s['id']}"
        if t not in SPEC:
            errors.append(f"{name}: unknown type")
            continue
        size, layers, _ = SPEC[t]
        key = RECOLOR.get(t) or RECOLOR.get((t, s["id"]))
        check(bool(s["name"]), f"{name}: no display name")
        check(s["recolor"] == key, f"{name}: recolor should be {key}")
        check((s["width"], s["height"]) == size, f"{name}: manifest size is not {size}")
        check(set(s["files"]) == layers, f"{name}: layers should be {sorted(layers)}")
        used = set()
        for layer, rel in s["files"].items():
            listed.add(rel)
            check(rel == f"{t}/{s['id']}{'' if layer == 'main' else '-' + layer}.png", f"{name}: unexpected path {rel}")
            if not (ROOT / rel).is_file():
                errors.append(f"{rel}: file missing")
                continue
            im = Image.open(ROOT / rel)
            check(im.format == "PNG" and im.mode == "RGBA", f"{rel}: not an RGBA PNG")
            check(im.size == size, f"{rel}: size {im.size}, expected {size}")
            im = im.convert("RGBA")
            px = im.load()
            at = {(x, y): px[x, y] for x in range(im.width) for y in range(im.height) if px[x, y][3]}
            check(all(p[3] == 255 for p in at.values()), f"{rel}: partial alpha")
            check(bool(at), f"{rel}: empty image")
            check(all(px[x, y] == px[x // 2 * 2, y // 2 * 2] for x in range(im.width) for y in range(im.height)),
                  f"{rel}: not made of uniform 2x2 blocks")
            solid[t, s["id"], layer] = set(at)
            used |= {"#%02x%02x%02x" % p[:3] for p in at.values()}
        for k, colors in KEYS.items():
            check(k == key or not used & set(colors), f"{name}: contains {k} key colors")
        if key:
            check(set(KEYS[key]) <= used, f"{name}: does not use all four {key} keys")
        used -= {c for v in KEYS.values() for c in v}
        check(len(used) <= MAX_COLORS[t], f"{name}: {len(used)} colors, limit {MAX_COLORS[t]}")
        palette |= used

    check(len(palette) <= 24, f"palette has {len(palette)} colors, limit 24")
    check("#000000" not in palette, "pure black used")
    on_disk = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*.png")}
    check(on_disk == listed, f"manifest and disk differ: {sorted(on_disk ^ listed)}")

    check(m["recolorKeys"] == KEYS, "recolor keys differ from the spec")
    for k, least in (("skin", 5), ("hair", 6), ("outfit", 6)):
        ramps = m["ramps"][k]
        check(len(ramps) >= least, f"{k}: needs {least} ramps")
        check(len({r["id"] for r in ramps}) == len(ramps), f"{k}: duplicate ramp id")
        check(all(len(r["colors"]) == 4 for r in ramps), f"{k}: a ramp does not have 4 colors")

    # nothing that draws after the face may cover it
    face = set().union(*(v for k, v in solid.items() if k[0] == "face"))
    for k, v in solid.items():
        if k[0] in ("wrap", "ribbon", "hat") or k[1] == "hands" or k[2] == "sleeves":
            check(not v & face, f"{k} covers the face")
    # the bare torso must never show around clothes
    torso = {p for p in solid.get(("avatar", "body", "main"), ()) if 100 <= p[1] <= 165}
    for (t, i, layer), v in solid.items():
        if t == "outfit" and layer == "main":
            check(torso <= v | solid.get((t, i, "sleeves"), set()), f"{t}/{i} leaves torso skin uncovered")
    order = [("greenery" not in s["accepts"], s["y"]) for s in m["slots"]]
    check(bool(order) and order == sorted(order), "slots are not sorted back to front")
    for s in m["slots"]:
        check(s["x"] % 2 == 0 and s["y"] % 2 == 0, f"slot {s['x']},{s['y']} is off the art-pixel grid")
        for (t, i, _), v in solid.items():
            if t in s["accepts"]:
                (w, h), _, _ = SPEC[t]
                at = {((w - 1 - x if s["flip"] else x) + s["x"] - w // 2, y + s["y"] - h // 2) for x, y in v}
                check(not at & face, f"{t}/{i} covers the face in slot {s['x']},{s['y']}")
                check(all(0 <= x < 160 and 0 <= y < 200 for x, y in at), f"{t}/{i} leaves the canvas in slot {s['x']},{s['y']}")

    for e in errors:
        print("FAIL", e)
    print(f"{'FAILED' if errors else 'OK'}: {len(m['sprites'])} sprites, {len(listed)} files, {len(palette)} palette colors, "
          f"{len(m['slots'])} slots, {len(errors)} errors")
    return bool(errors)


if __name__ == "__main__":
    sys.exit(main())
