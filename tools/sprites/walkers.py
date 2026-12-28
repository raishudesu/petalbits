"""Rebuild the avatar layers of the small walker in public/world/walker: python tools/sprites/walkers.py

Pass a file path to also save a contact sheet there.
Rows: down, up, side (facing right). Columns: standing, left step, right step.
Draw order, back to front: body, outfit, glasses, hair, hat.
"""
import sys

from PIL import Image

from world import C, OUT, rgba

W, H = 16, 24
VIEWS = ("down", "up", "side")
KEYS = {  # light, mid, dark, outline: the digits 1-4 in the grids. The game swaps these colors.
    "body": ("#ff0001", "#cc0001", "#990001", "#660001"),
    "hair": ("#00ff01", "#00cc01", "#009901", "#006601"),
    "outfit": ("#0001ff", "#0001cc", "#000199", "#000166"),
}
COLORS = C | {"G": "#40b830", "F": "#107040", "b": "#3068f0", "d": "#1c40a0", "s": "#80c0ff",
              "e": "#484878", "L": "#c8ecff"}  # wire and lens


def cell(layer, *parts):
    """One 16x24 frame. Each part is (first row, grid)."""
    colors = COLORS | dict(zip("1234", KEYS.get(layer, ())))
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for y0, grid in parts:
        for y, row in enumerate(grid.split(), y0):
            assert len(row) == W, (layer, y, row)
            for x, ch in enumerate(row):
                if ch != ".":
                    im.putpixel((x, y), rgba(colors[ch]))
    return im


def sheet(draw):
    im = Image.new("RGBA", (3 * W, 3 * H), (0, 0, 0, 0))
    for r, view in enumerate(VIEWS):
        for f in range(3):
            im.paste(draw(view, f), (f * W, r * H))
    return im


# ---------- body ----------
SKULL = """
    ................
    .....444444.....
    ...4422222244...
    ..412222222224..
    .41222222222234.
    .41222222222234.
    .41222222222234.
    .41222222222234.
"""
HEAD = {
    "down": SKULL + """
        4212Wo2222Wo2324
        4312oo2222oo2334
        .41pp22rr22pp34.
        ..422222222224..
        ...4444444444...
    """,
    "up": SKULL + """
        4212222222222324
        4312222222222334
        .41222222222234.
        ..422222222234..
        ...4444444444...
    """,
    "side": """
        ................
        .....444444.....
        ...4422222244...
        ..4122222222224.
        ..4122222222224.
        ..4122222222224.
        ..4122222222224.
        ..4122222222224.
        ..41231322Wo224.
        ..41223222oo224.
        ..4122222pp22r4.
        ...422222222224.
        ....4444444444..
    """,
}
TORSO_FRONT = """
    .....422224.....
    ...4222222224...
    ..424222222424..
    ..424222222424..
    ...4422222244...
    ....42222224....
    ....42222224....
    ....42222224....
"""
TORSO = {"down": TORSO_FRONT, "up": TORSO_FRONT, "side": """
    .....422224.....
    ....42222224....
    ....42222224....
    ....42222224....
    ....42222224....
    .....422224.....
    .....422224.....
    .....422224.....
"""}
BARE_LEGS = ("....42244224.... ....42244224.... ....44444444....",
             "....42244224.... ....44444224.... ........4444....",
             "....42244224.... ....42244444.... ....4444........")
BARE_STEP = "...422444224.... ...4224.4224.... ...4444..444...."
BARE_SIDE = (".....42224...... .....42224...... .....44444......", BARE_STEP, BARE_STEP)


def body(view, f):
    legs = (BARE_SIDE if view == "side" else BARE_LEGS)[f]
    return cell("body", (21, legs), (13, TORSO[view]), (f > 0, HEAD[view]))


# ---------- outfits ----------
# L is the leg (sock, cuff or trousers), X the shoe
LEGS = ("....oLLooLLo.... ....oXXooXXo.... ....oooooooo....",
        "....oXXooLLo.... ....ooooXXXo.... .......ooooo....",
        "....oLLooXXo.... ....oXXXoooo.... ....ooooo.......")
STEP = "...oLLoooLLo.... ...oXXXooXXXo... ...ooooo.oooo..."
SIDE_LEGS = (".....oLLLo...... .....oXXXXo..... .....oooooo.....", STEP, STEP)

DRESS_FRONT = """
    ...422....224...
    ..412222222234..
    ....42222224....
    ....41222234....
    ....41222234....
    ...4122222234...
    ..412222222234..
    ..444444444444..
"""
SWEATER_FRONT = """
    ...4213131324...
    ..412222222234..
    ..424122223424..
    ....41222234....
    ....41222234....
    ...4131313134...
    ...4444444444...
    ....obbbbbbo....
"""
OUTFITS = {  # torso per view, leg color, shoe color
    "overalls": ({
        "down": """
            ...oWW....WWo...
            ..oWW2WWWW2WWo..
            ..oWo122223oWo..
            ....41Y22Y34....
            ....41222234....
            ....41222234....
            ....41244234....
            ....41244234....
        """,
        "up": """
            ...oWWWWWWWWo...
            ..oWW2WWWW2WWo..
            ..oWoW2WW2WoWo..
            ....oWW22Wgo....
            ....41222234....
            ....41222234....
            ....41244234....
            ....41244234....
        """,
        "side": """
            .....oWWWWo.....
            ....oWW22WWo....
            ....412oWo34....
            ....4124.434....
            ....41224234....
            .....412234.....
            .....412234.....
            .....412234.....
        """}, "1", "Y"),
    "dress": ({
        "down": DRESS_FRONT,
        "up": DRESS_FRONT.replace("....2", "22222", 1),
        "side": """
            .....422224.....
            ....41222234....
            ....4124.434....
            ....4124.434....
            ....41224234....
            ...4122222234...
            ...4122222234...
            ...4444444444...
        """}, "W", "R"),
    "sweater": ({
        "down": SWEATER_FRONT,
        "up": SWEATER_FRONT,
        "side": """
            .....413134.....
            ....41222234....
            ....41242434....
            ....4124.434....
            ....41224234....
            ....41313134....
            ....44444444....
            .....obbbbo.....
        """}, "b", "B"),
}


def outfit(name):
    torso, leg, shoe = OUTFITS[name]

    def draw(view, f):
        legs = (SIDE_LEGS if view == "side" else LEGS)[f].replace("L", leg).replace("X", shoe)
        rows = torso[view].split()
        skip = int(f > 0)  # the chin moves down over the first row of the torso
        return cell("outfit", (21, legs), (13 + skip, "\n".join(rows[skip:])))
    return draw


# ---------- hair ----------
CROWN = """
    ....44444444....
    ..442222222244..
    .42111222222224.
    .42112222222224.
"""
SIDE_CROWN = """
    ....44444444....
    ..442222222244..
    .42211122222224.
    .42111222222224.
"""
CURLS = ("1223", "2223", "3233")


def curls(mask):
    """Fill the x's of a mask with rows of small curls, each row shifted by half a curl. Only the top left shines."""
    def texture(x, y):
        c = CURLS[y % 3][(x + y // 3 % 2 * 2) % 4]
        return "2" if c == "1" and x + y > 16 else c

    return "\n".join(
        "".join(texture(x, y) if ch == "x" else ch for x, ch in enumerate(row))
        for y, row in enumerate(mask.split()))


HAIR = {
    "bob": {
        "down": CROWN + """
            4222222222222224
            4222232222322224
            4233333333333324
            423..........324
            423..........324
            423..........324
            423..........324
            423..........324
            .44..........44.
        """,
        "up": CROWN + """
            4222222222222224
            4222222222222224
            4222222222222224
            4222222222222234
            4222222222222234
            4223222322232234
            4223222322232234
            4333333333333334
            .44444444444444.
        """,
        "side": SIDE_CROWN + """
            422222222222224.
            422222222223224.
            422222223333334.
            42222223........
            42222223........
            42222223........
            42222223........
            42222233........
            .4444444........
        """,
    },
    "long": {
        "down": CROWN + """
            4222222332222224
            4222223..3222224
            42223......32224
            4223........3224
            423..........324
            423..........324
            423..........324
            423..........324
            423..........324
            423..........324
            423..........324
            424..........424
            424..........424
            434..........434
            .4............4.
        """,
        "up": CROWN + """
            4222222222222224
            4222222222222224
            4222222222222234
            4222222222222234
            4222222222222234
            4223222322232234
            4223222322232234
            4223222322232234
            4223222322232234
            4223222322232234
            4223222322232234
            4223222322232234
            4223222322232234
            4333433343334334
            .444.444.444.44.
        """,
        "side": SIDE_CROWN + """
            422222222222224.
            4222222222233...
            42222222233.....
            4222222223......
            42222223........
            42222223........
            42222223........
            42222223........
            4222223.........
            422223..........
            422234..........
            422324..........
            422324..........
            433434..........
            .44.44..........
        """,
    },
    "short": {
        "down": """
            ....44.44.44....
            ..442242242244..
            .42111222222224.
            ..411222222224..
            .42222222222234.
            4222222222222234
            4223222322232234
            .43.323..323.34.
        """,
        "up": """
            ....44.44.44....
            ..442242242244..
            .42111222222224.
            ..411222222224..
            .42222222222234.
            4222222222222234
            4222222222222234
            .42222222222234.
            ..222222222223..
            ..232223222323..
            ...3.323.323....
        """,
        "side": """
            ....44.44.44....
            ..442242242244..
            .42211122222224.
            ..421112222224..
            .42222222222234.
            4222222222222234
            .42222222322324.
            4222222323..3...
            .42223..........
            ..4223..........
            ..433...........
        """,
    },
    "curly": {
        "down": curls("""
            .....444444.....
            ..444xxxxxx444..
            .4xxxxxxxxxxxx4.
            .4xxxxxxxxxxxx4.
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            .4xx.xx..xx.xx4.
            4xx..........xx4
            4xx..........xx4
            .4x..........x4.
            4xx..........xx4
            4xx..........xx4
            .44..........44.
        """),
        "up": curls("""
            .....444444.....
            ..444xxxxxx444..
            .4xxxxxxxxxxxx4.
            .4xxxxxxxxxxxx4.
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            .4xxxxxxxxxxxx4.
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            .4xxxxxxxxxxxx4.
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            .44.444..444.44.
        """),
        "side": curls("""
            .....444444.....
            ..444xxxxxx444..
            .4xxxxxxxxxxxx4.
            .4xxxxxxxxxxxx4.
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            4xxxxxxxxxxxxxx4
            .4xxxxxxx.xx.x4.
            4xxxxxxx........
            4xxxxxxx........
            .4xxxxx.........
            4xxxxxxx........
            4xxxxxxx........
            .44.444.........
        """),
    },
}

# ---------- hats ----------
# Beanie, straw hat and cap cover the hair completely down to row 4.
BEANIE = """
    ....ooWWWgoo....
    ..oRRDRooRDRDo..
    .oRpRDRRRRDRRDo.
    .oRRRDRRRRDRRDo.
    oWWgWWgWWgWWgWgo
    oooooooooooooooo
"""
STRAW = """
    ....oooooooo....
    ..ookkkKKKKKoo..
    .okkKKkKKkKKKjo.
    .oRRRRRRRRRRDDo.
    okkkkkkkkkkkkkKo
    okKooooooooooKjo
    ooo..........ooo
"""
CROWN_HAT = """
    ..ooo.oooo.ooo..
    ..oYYooYYooYYo..
    ..oYYYoYYoYYAo..
    ..oYRYYRRYYRAo..
    ..oAAAAAAAAAAo..
    ..oooooooooooo..
"""
GARLAND = """
    ................
    ....oooooooo....
    oooopppGGpppoooo
    WWWGpYpGGpYpGWWW
    WYWGpppFFpppGWYW
    WWWFooooooooFWWW
    ooo..........ooo
"""
HATS = {
    "beanie": dict.fromkeys(VIEWS, BEANIE),
    "straw-hat": dict.fromkeys(VIEWS, STRAW),
    "cap": {
        "down": """
            ....oooooooo....
            ..oossbWWbbboo..
            .ossbbWYYWbbbdo.
            .osbbbbWWbbbbdo.
            obbooooooooooddo
            ooossssssssbbooo
            ...oooooooooo...
        """,
        "up": """
            ....oooooooo....
            ..oossbbbbbboo..
            .ossbbbbbbbbbdo.
            .osbbbbbbbbbbdo.
            obbbbbbbbbbbbddo
            oooooooooooooooo
        """,
        "side": """
            ....oooooooo....
            ..oossbbbbbboo..
            .ossbbbbbbbbbdo.
            .osbbbbbbbbbbdo.
            obbbbbbbbboooooo
            oooooooooossssso
            ..........oooooo
        """,
    },
    "flower-crown": {
        "down": GARLAND,
        "up": GARLAND,
        "side": """
            ................
            ................
            .ooo..ooo..ooo..
            opppGGWWWGGpppo.
            opYpFGWYWFGpYpo.
            opppFFWWWFFpppo.
            .ooo..ooo..ooo..
        """,
    },
    "cat-ears": {
        "down": """
            .oo..........oo.
            .oWo........oWo.
            .oWpo......opgo.
            .oWppo....oppgo.
            .oooooo..oooooo.
        """,
        "up": """
            .oo..........oo.
            .oWo........oWo.
            .oWWo......oWgo.
            .oWWWo....oWWgo.
            .oooooo..oooooo.
        """,
        "side": """
            .....oo.........
            ....oWWo........
            ....oWpWo.......
            ...oWpppWo......
            ...ooooooo......
        """,
    },
    "crown": {"down": CROWN_HAT, "up": CROWN_HAT.replace("R", "Y"), "side": CROWN_HAT},
}

# ---------- glasses, from row 7 ----------
GLASSES = {
    "round": {
        "down": """
            ....ee....ee....
            ...e..eeee..e...
            ...e..e..e..e...
            ....ee....ee....
        """,
        "side": """
            ...........ee...
            ........eee.Le..
            ..........e.Le..
            ...........ee...
        """,
    },
    "square": {
        "down": """
            ...RRRR..RRRR...
            ...R..RDDR..R...
            ...R..R..R..R...
            ...DDDD..DDDD...
        """,
        "side": """
            ..........RRRR..
            ........RRR.LR..
            ..........R.LR..
            ..........DDDD..
        """,
    },
    "sunglasses": {
        "down": """
            ..oooooooooooo..
            ...osoo..osoo...
            ...oooo..oooo...
            ....oo....oo....
        """,
        "side": """
            ........oooooo..
            ..........osoo..
            ..........oooo..
            ...........oo...
        """,
    },
    "hearts": {
        "down": """
            ..RR.RR..RR.RR..
            ..RlRRDooRlRRD..
            ...RRD....RRD...
            ....D......D....
        """,
        "side": """
            ..........RR.RR.
            ........ooRlRRD.
            ...........RRD..
            ............D...
        """,
    },
}


def on_head(layer, views, y=0):
    return lambda view, f: cell(layer, (y + (f > 0), views.get(view, "")))


def layers():
    return {"body": sheet(body)} \
        | {f"outfit-{n}": sheet(outfit(n)) for n in OUTFITS} \
        | {f"glasses-{n}": sheet(on_head("glasses", v, 7)) for n, v in GLASSES.items()} \
        | {f"hair-{n}": sheet(on_head("hair", v)) for n, v in HAIR.items()} \
        | {f"hat-{n}": sheet(on_head("hat", v)) for n, v in HATS.items()}


def check(art):
    """Sizes, alpha, recolor keys only in their own layer type, and nothing poking out where it should be covered."""
    solid = lambda im, box: {i for i, a in enumerate(im.crop(box).getchannel("A").tobytes()) if a}
    whole = (0, 0, 3 * W, 3 * H)
    for name, im in art.items():
        kind = name.split("-")[0]
        assert im.size == (48, 72) and im.mode == "RGBA", name
        assert set(im.getchannel("A").tobytes()) <= {0, 255}, name
        used = {c for _, c in im.getcolors() if c[3]}
        for owner, keys in KEYS.items():
            assert (owner == kind) == bool(used & set(map(rgba, keys))), (name, owner)
        if kind == "glasses":
            assert not solid(im, (0, H, 3 * W, 2 * H)), name
        if kind == "hat":  # eyes are in rows 8-9, one lower in the step frames
            assert not any(solid(im, (0, r * H + 8, 3 * W, r * H + 11)) for r in range(3)), name
    for hat in ("beanie", "straw-hat", "cap"):
        for hair in HAIR:
            for r in range(3):
                box = (0, r * H, W, r * H + 5)
                assert solid(art[f"hair-{hair}"], box) <= solid(art[f"hat-{hat}"], box), (hat, hair, r)
    for name in OUTFITS:  # no bare feet
        for r in range(3):
            box = (0, r * H + 18, 3 * W, r * H + H)
            assert solid(art["body"], box) <= solid(art[f"outfit-{name}"], box), name
    assert solid(art["body"], whole)


# ---------- contact sheet ----------
RAMPS = {  # samples of petalbit's manifest.json
    "body": {"honey": "#ffc880 #f0a050 #c06828 #381810", "porcelain": "#fff4e8 #ffdcc4 #f0a088 #401820",
             "cocoa": "#c88048 #a86030 #783818 #281010", "espresso": "#a06040 #7c4428 #542814 #1c0c0c"},
    "hair": {"brown": "#c87838 #884018 #582408 #240c08", "pink": "#ffd0e8 #ff80b8 #d83888 #380c28",
             "ginger": "#ffb040 #f06810 #b03808 #380c08", "black": "#7070a0 #383858 #242440 #100c18",
             "blonde": "#fff4a0 #ffd030 #e09010 #402008", "silver": "#ffffff #d0d8e8 #8890b0 #202038"},
    "outfit": {"lavender": "#e0c0ff #a870f8 #7038c8 #200c40", "sage": "#b8f090 #58b850 #287840 #0c2818",
               "denim": "#80b8ff #3870e0 #1c40a0 #0c1438", "butter": "#fff8a0 #ffd840 #e89818 #402008"},
}


def dressed(art, names, ramps):
    """The named layers stacked in draw order. ramps: body, hair and outfit ramp names."""
    swap = {rgba(k): rgba(c) for (kind, keys), ramp in zip(KEYS.items(), ramps)
            for k, c in zip(keys, RAMPS[kind][ramp].split())}
    out = Image.new("RGBA", (3 * W, 3 * H), (0, 0, 0, 0))
    for name in names:
        im = art[name].copy()
        for y in range(im.height):
            for x in range(im.width):
                p = im.getpixel((x, y))
                im.putpixel((x, y), swap.get(p, p))
        out.alpha_composite(im)
    return out


def contact(art, path):
    """Columns: hair styles. Rows: outfits, hats, glasses. Each entry: down, up, side, one step of down and side."""
    looks = (("bob", ("honey", "brown", "lavender")), ("long", ("espresso", "pink", "sage")),
             ("short", ("porcelain", "ginger", "denim")), ("curly", ("cocoa", "black", "butter")))
    extras = [(o, None) for o in OUTFITS] + [(None, n) for n in art if n.startswith(("hat", "glasses"))]
    frames = ((0, 0), (0, 1), (0, 2), (1, 0), (2, 2))
    step, left = 17, 5 * 17 + 6
    page = Image.new("RGBA", (4 * left + 4, len(extras) * 27 + 4), rgba("#88cc58"))
    for row, (clothes, extra) in enumerate(extras):
        for col, (hair, ramps) in enumerate(looks):
            names = ["body", f"outfit-{clothes or list(OUTFITS)[(row + col) % 3]}", f"hair-{hair}"]
            if extra:
                names.insert(2 if extra.startswith("glasses") else 3, extra)
            im = dressed(art, names, ramps)
            for i, (f, r) in enumerate(frames):
                page.alpha_composite(im.crop((f * W, r * H, f * W + W, r * H + H)), (4 + col * left + i * step, 3 + row * 27))
    page.resize((page.width * 5, page.height * 5), Image.Resampling.NEAREST).save(path)


def main():
    art = layers()
    check(art)
    out = OUT / "walker"
    out.mkdir(parents=True, exist_ok=True)
    for name, im in art.items():
        im.save(out / f"{name}.png")
    if len(sys.argv) > 1:
        contact(art, sys.argv[1])


if __name__ == "__main__":
    main()
