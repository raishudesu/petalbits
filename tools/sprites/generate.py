"""Rebuild every sprite and public/sprites/manifest.json: python tools/sprites/generate.py"""
import json
from pathlib import Path

import accessories
import avatar
import wraps
from flowers import FILLERS, FLOWERS, GREENERY
from px import KEYS

OUT = Path(__file__).resolve().parents[2] / "public" / "sprites"

RAMPS = {
    "skin": [
        ("porcelain", "Porcelain", "#fff4e8 #ffdcc4 #f0a088 #401820"),
        ("peach", "Peach", "#ffe0b8 #ffc090 #e88058 #401818"),
        ("honey", "Honey", "#ffc880 #f0a050 #c06828 #381810"),
        ("caramel", "Caramel", "#e8a060 #c87838 #904818 #301410"),
        ("cocoa", "Cocoa", "#c88048 #a86030 #783818 #281010"),
        ("espresso", "Espresso", "#a06040 #7c4428 #542814 #1c0c0c"),
    ],
    "hair": [
        ("black", "Soft black", "#7070a0 #383858 #242440 #100c18"),
        ("brown", "Brown", "#c87838 #884018 #582408 #240c08"),
        ("ginger", "Ginger", "#ffb040 #f06810 #b03808 #380c08"),
        ("blonde", "Blonde", "#fff4a0 #ffd030 #e09010 #402008"),
        ("pink", "Pink", "#ffd0e8 #ff80b8 #d83888 #380c28"),
        ("lavender", "Lavender", "#e8d0ff #b080ff #7840d0 #200c40"),
        ("silver", "Silver", "#ffffff #d0d8e8 #8890b0 #202038"),
    ],
    "outfit": [
        ("rose", "Rose", "#ffa0b8 #f04070 #b01848 #300818"),
        ("cream", "Cream", "#ffffff #fff0d0 #e0b888 #382018"),
        ("lavender", "Lavender", "#e0c0ff #a870f8 #7038c8 #200c40"),
        ("sage", "Sage", "#b8f090 #58b850 #287840 #0c2818"),
        ("butter", "Butter", "#fff8a0 #ffd840 #e89818 #402008"),
        ("denim", "Denim", "#80b8ff #3870e0 #1c40a0 #0c1438"),
        ("cocoa", "Cocoa", "#d09058 #985830 #683418 #28100c"),
    ],
}

# Sprite centers: a sprite's top left is (x - w/2, y - h/2). Even numbers only.
SLOTS = (
    [{"x": x, "y": y, "accepts": ["greenery"], "flip": f} for x, y, f in ((68, 98, False), (92, 98, True), (46, 102, False), (114, 102, True))]
    + [{"x": x, "y": y, "accepts": ["flower", "filler"], "flip": False} for x, y in
       ((80, 98), (62, 100), (98, 100), (52, 110), (108, 110), (72, 110), (88, 110), (62, 120), (98, 120), (80, 122))]
)


def main():
    sprites = []

    def add(type_, id_, name, layers, recolor=None):
        files = {}
        for layer, s in layers.items():
            rel = f"{type_}/{id_}{'-' + layer if layer else ''}.png"
            (OUT / type_).mkdir(parents=True, exist_ok=True)
            s.image().save(OUT / rel)
            files[layer or "main"] = rel
        sprites.append({"id": id_, "type": type_, "name": name, "files": files, "width": s.w * 2, "height": s.h * 2, "recolor": recolor})

    for type_, group in (("flower", FLOWERS), ("filler", FILLERS), ("greenery", GREENERY)):
        for id_, name, draw in group:
            add(type_, id_, name, {"": draw()})
    for id_, name, draw in wraps.WRAPS:
        add("wrap", id_, name, dict(zip(("back", "front"), draw())))
    add("ribbon", "bow", "Bow", {"": wraps.bow()})
    add("avatar", "body", "Body", {"": avatar.body()}, "skin")
    add("avatar", "hands", "Hands", {"": avatar.hands()}, "skin")
    for id_, name, draw in avatar.FACES:
        add("face", id_, name, {"": draw()})
    for id_, name, draw in avatar.HAIR:
        add("hair", id_, name, dict(zip(("back", "front"), draw())), "hair")
    for id_, name, draw in avatar.OUTFITS:
        add("outfit", id_, name, dict(zip(("", "sleeves"), draw())), "outfit")

    for type_, group in (("glasses", accessories.GLASSES), ("hat", accessories.HATS)):
        for id_, name, draw in group:
            add(type_, id_, name, {"": draw()})

    manifest = {
        "version": 1,
        "canvas": {"width": 160, "height": 200},
        "layerOrder": ["hair.back", "avatar/body", "outfit.main", "face", "glasses", "hair.front", "hat", "wrap.back", "greenery", "blooms",
                       "wrap.front", "ribbon", "outfit.sleeves", "avatar/hands"],
        "recolorKeys": KEYS,
        "ramps": {k: [{"id": i, "name": n, "colors": c.split()} for i, n, c in v] for k, v in RAMPS.items()},
        "slots": SLOTS,
        "sprites": sprites,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
