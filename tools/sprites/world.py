"""Rebuild the world art in public/world: python tools/sprites/world.py"""
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "public" / "world"
T = 16
INK = "#1c1420"
C = {
    "o": INK,
    "H": "#884018", "h": "#c87838", "n": "#582408",  # hair
    "S": "#f0a050", "p": "#ff78a8", "r": "#e82038",  # face
    "V": "#a870f8", "v": "#e0c0ff", "U": "#7038c8",  # dress
    "W": "#fcfcfc", "g": "#b8b8d8", "R": "#e82038", "D": "#980c30",
    "Y": "#ffd820", "A": "#f87800", "l": "#ffc0d8", "M": "#d82078",
    "k": "#fcd088", "K": "#dc9848", "j": "#a86028", "B": "#783818",
    "1": "#a4dc6c", "2": "#88cc58", "3": "#6cb448", "4": "#4c9440",  # grass
}


def rgba(c):
    return (int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16), 255)


class Art:
    def __init__(self, w, h):
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.w, self.h = w, h

    def dot(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.im.putpixel((x, y), rgba(C.get(c, c)))

    def rect(self, x, y, w, h, c):
        for j in range(y, y + h):
            for i in range(x, x + w):
                self.dot(i, j, c)
        return self

    def box(self, x, y, w, h, c):
        """A filled rectangle with an outline."""
        return self.rect(x, y, w, h, "o").rect(x + 1, y + 1, w - 2, h - 2, c)

    def rows(self, x, y, text):
        for j, row in enumerate(text.split()):
            for i, ch in enumerate(row):
                if ch != ".":
                    self.dot(x + i, y + j, ch)
        return self

    def blob(self, circles, light, base, dark, bumps=()):
        """Leafy shape: union of circles, lit from the top left, outlined."""
        inside = lambda x, y: any((x - a) ** 2 + (y - b) ** 2 < r * r for a, b, r in circles)
        for y in range(self.h):
            for x in range(self.w):
                if not inside(x, y):
                    continue
                edge = not all(inside(x + i, y + j) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                shade = dark if not inside(x + 3, y + 4) else light if not inside(x - 3, y - 4) else base
                self.dot(x, y, "o" if edge else shade)
        for x, y in bumps:  # small leaf clusters
            for i, j, c in ((0, 1, light), (1, 0, light), (2, 0, light), (3, 1, dark), (3, 2, dark), (1, 3, dark), (2, 3, dark)):
                self.dot(x + i, y + j, c)
        return self


# ---------- tiles ----------
def grass(kind):
    a = Art(T, T).rect(0, 0, T, T, "2")
    if kind == 1:
        a.rows(3, 5, "3..3 .33.").rows(10, 11, "1..1 .11.")
    if kind == 2:
        a.rows(9, 3, "3..3 .33.").rows(2, 11, "1.1 .1.")
    if kind in (3, 4, 5):
        petal, eye = {3: ("W", "Y"), 4: ("p", "Y"), 5: ("Y", "A")}[kind]
        for x, y in ((3, 3), (10, 9)):
            a.rows(x, y, f".{petal}. {petal}{eye}{petal} .{petal}. .4. 44.")
    return a


def terrain(mask, fill, rim, inset=2):
    """A tile that joins its matching neighbors and has a rounded grass edge on the other sides."""
    up, right, down, left = (mask & b for b in (1, 2, 4, 8))
    a = grass(0)

    def depth(x, y):
        d = 99
        if not up: d = min(d, y - inset)
        if not down: d = min(d, T - 1 - inset - y)
        if not left: d = min(d, x - inset)
        if not right: d = min(d, T - 1 - inset - x)
        for v, h, cx, cy in ((up, left, 0, 0), (up, right, 1, 0), (down, left, 0, 1), (down, right, 1, 1)):
            if not v and not h:
                i = (T - 1 - x if cx else x) - inset
                j = (T - 1 - y if cy else y) - inset
                if i + j < 3:
                    d = min(d, i + j - 3)
        return d

    for y in range(T):
        for x in range(T):
            d = depth(x, y)
            if d == 0:
                a.dot(x, y, rim)
            elif d > 0:
                a.dot(x, y, fill(x, y, d))
    return a


def path(mask):
    specks = {(4, 5), (5, 5), (11, 3), (9, 11), (10, 11), (3, 12), (13, 8)}
    return terrain(mask, lambda x, y, d: "#d8b078" if (x, y) in specks else "#ecd09c", "#c89c64", 1)


def water(mask):
    waves = {(3, 4), (4, 4), (5, 4), (10, 9), (11, 9), (12, 9), (6, 13), (7, 13)}
    return terrain(mask, lambda x, y, d: "#c8ecff" if d == 1 or (x, y) in waves else "#74bcf0", "#3c78b8", 1)


def soil(mask):
    return terrain(mask, lambda x, y, d: "#7c4828" if y % 5 == 3 else "#b87848" if y % 5 == 0 else "#9c6038", "#643820", 0)


def fence(mask):
    a = Art(T, T)
    if mask & 8: a.rect(0, 5, 6, 3, "K").rect(0, 5, 6, 1, "k").rect(0, 8, 6, 1, "o").rect(0, 10, 6, 2, "K").rect(0, 12, 6, 1, "o")
    if mask & 2: a.rect(10, 5, 6, 3, "K").rect(10, 5, 6, 1, "k").rect(10, 8, 6, 1, "o").rect(10, 10, 6, 2, "K").rect(10, 12, 6, 1, "o")
    if mask & 1: a.rect(6, 0, 4, 3, "K").rect(6, 0, 1, 3, "o").rect(9, 0, 1, 3, "o")
    if mask & 4: a.rect(6, 14, 4, 2, "K").rect(6, 14, 1, 2, "o").rect(9, 14, 1, 2, "o")
    return a.rows(5, 1, ".oooo. okkKjo okKKjo okKKjo okKKjo okKKjo okKKjo okKKjo okKKjo okKKjo okKKjo okKKjo okKKjo .oooo.")


def tiles():
    sheet = Image.new("RGBA", (16 * T, 5 * T), (0, 0, 0, 0))
    for i in range(6):
        sheet.paste(grass(i).im, (i * T, 0))
    for row, draw in enumerate((path, water, soil, fence), 1):
        for mask in range(16):
            sheet.paste(draw(mask).im, (mask * T, row * T))
    return sheet


# ---------- objects ----------
def tree(light, base, dark):
    a = Art(32, 42)
    a.rows(11, 29, """
        .oKjBBo...
        .oKjjBo...
        .oKjjBo...
        .oKjjBo...
        .oKjjBo...
        .oKjjBo...
        .oKjjBo...
        .oKjjBo...
        oKKjjBBo..
        oKjjjBBBo.
        oooooooo..
    """)
    return a.blob([(16, 11, 10), (8, 18, 8), (23, 18, 8), (12, 24, 8), (20, 24, 8)], light, base, dark,
                  [(9, 8), (18, 7), (5, 17), (14, 15), (23, 16), (10, 23), (19, 24)])


def bush():
    return Art(20, 16).blob([(6, 9, 5.5), (13, 9, 5.5), (10, 6, 5.5)], "#64b848", "#4ca040", "#2c7038", [(5, 6), (11, 7)]) \
        .rect(4, 10, 2, 2, "p").rect(12, 4, 2, 2, "p").rect(14, 11, 2, 2, "p")


def house(roof=("#ff8898", "#e84860", "D"), sign=False):
    a = Art(80, 84)
    light, base, dark = roof
    cream, seam, shade = "#fff0d0", "#ecd4a4", "#d8b484"
    a.box(8, 40, 64, 43, cream)
    for y in range(47, 80, 6):
        a.rect(9, y, 62, 1, seam)
    a.rect(9, 41, 62, 4, shade).rect(9, 78, 62, 4, "g").rect(9, 77, 62, 1, "o")
    # roof: a trapezoid of shingles
    for y in range(8, 43):
        left = max(3, 15 - (y - 8) // 3)
        for x in range(left, 80 - left):
            edge = x in (left, 79 - left) or y in (8, 42)
            row = (y - 9) // 5
            seam_x = (x + row % 2 * 4) % 8 == 0
            c = dark if (y - 9) % 5 == 4 or seam_x else light if (y - 9) % 5 == 0 else base
            a.dot(x, y, "o" if edge else c)
    a.box(56, 0, 11, 16, "#c08868").rect(57, 1, 9, 3, "#e8b090").rect(57, 8, 9, 1, "B").rect(61, 4, 1, 4, "B")
    # door
    a.box(32, 53, 16, 30, "j").rect(34, 55, 12, 27, "K").rect(34, 55, 2, 27, "k").rect(40, 55, 1, 27, "j")
    a.box(36, 58, 8, 8, "#74bcf0").rect(37, 59, 2, 2, "W").rect(43, 70, 2, 2, "Y")
    a.rect(30, 81, 20, 1, "g").rect(30, 82, 20, 1, "o")
    # windows with flower boxes
    for x in (13, 53):
        a.box(x, 52, 14, 14, "#74bcf0").rect(x + 1, 53, 12, 1, "W").rect(x + 6, 53, 2, 12, "W").rect(x + 1, 58, 12, 1, "W")
        a.rect(x + 2, 55, 2, 2, "#c8ecff").rect(x + 9, 55, 2, 2, "#c8ecff")
        a.box(x - 1, 67, 16, 6, "j").rect(x, 68, 14, 1, "K")
        for i, c in enumerate("RYpWR"):
            a.rect(x + i * 3, 65, 2, 2, c).rect(x + i * 3, 67, 2, 1, "4")
    if sign:  # a flower on a board above the door
        a.box(28, 26, 24, 22, "k").rect(29, 45, 22, 2, "K")
        a.rows(34, 30, """
            ....oooo....
            .ooopppoooo.
            opppplppppMo
            opplpYYpppMo
            oppppYYpppMo
            .opppMMpMMo.
            ..ooopMMoo..
            ....o43o....
            ..oo3433oo..
            .o33343334o.
            ..ooo43ooo..
            ....o43o....
            ....oooo....
        """)
    return a


def stall(light, dark):
    """A stand with a striped awning. The gap between awning and counter shows whoever stands behind it."""
    a = Art(44, 46)
    a.rect(3, 12, 3, 33, "o").rect(4, 12, 1, 32, "K").rect(38, 12, 3, 33, "o").rect(39, 12, 1, 32, "j")
    for x in range(44):  # awning with a scalloped edge
        stripe = light if x // 6 % 2 else dark
        bottom = 13 if x % 6 in (0, 5) else 14
        a.rect(x, 1, 1, bottom, "o").rect(x, 2, 1, bottom - 2, stripe)
        a.dot(x, 1, "o")
    a.rect(0, 1, 1, 13, "o").rect(43, 1, 1, 13, "o").rect(1, 9, 42, 1, "o")
    a.box(1, 31, 42, 15, "K").rect(2, 32, 40, 3, "k").rect(2, 35, 40, 1, "o").rect(2, 40, 40, 1, "j")
    for x, c in ((5, "p"), (11, "W"), (31, "Y"), (37, "R")):  # flower pots at the ends of the counter
        a.rect(x - 2, 26, 5, 4, "o").rect(x - 1, 26, 3, 3, c).rect(x - 1, 30, 3, 3, "j")
        a.dot(x, 27, "Y" if c != "Y" else "A")
    return a


def fountain():
    a = Art(48, 40)
    def oval(cx, cy, rx, ry, c):
        for y in range(a.h):
            for x in range(a.w):
                if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 < 1:
                    a.dot(x, y, c)
    oval(24, 27, 24, 13, "o"); oval(24, 26, 23, 12, "#c8c8dc"); oval(24, 25, 20, 9.5, "o"); oval(24, 25.5, 19, 8.5, "#74bcf0")
    a.rect(10, 27, 5, 1, "#c8ecff").rect(32, 24, 5, 1, "#c8ecff").rect(28, 31, 5, 1, "#c8ecff")
    a.box(21, 11, 6, 17, "#c8c8dc").rect(25, 12, 1, 15, "g")
    oval(24, 11, 11, 4.5, "o"); oval(24, 10.5, 10, 3.5, "#74bcf0")
    a.rect(23, 1, 2, 9, "#c8ecff").rect(20, 3, 2, 5, "#c8ecff").rect(26, 3, 2, 5, "#c8ecff")
    for x in (14, 33):
        a.rect(x, 12, 1, 9, "#c8ecff")
    return a


def lamp():
    a = Art(10, 34)
    a.rect(4, 11, 3, 22, "o").rect(5, 11, 1, 21, "g").rect(2, 31, 7, 3, "o")
    return a.box(1, 2, 9, 10, "Y").rect(2, 3, 3, 4, "W").rect(3, 0, 5, 3, "o")


def mailbox():
    a = Art(14, 22)
    a.rect(5, 10, 4, 12, "o").rect(6, 10, 2, 11, "K")
    a.box(0, 2, 13, 10, "p").rect(1, 3, 11, 2, "l").rect(1, 9, 11, 2, "M").rect(3, 6, 5, 3, "W").dot(5, 7, "R")
    return a.rect(10, 0, 3, 3, "R")


def crate():
    a = Art(18, 17).box(0, 3, 18, 14, "K")
    a.rect(1, 4, 16, 2, "k").rect(1, 9, 16, 1, "j").rect(1, 13, 16, 1, "j").rect(3, 6, 2, 10, "j").rect(13, 6, 2, 10, "j")
    for x, c in ((2, "p"), (6, "Y"), (10, "W"), (13, "p")):
        a.box(x - 1, 0, 5, 5, c)
    return a


def watering_can():
    """Two 16x16 frames: held level, and tilted to pour."""
    level = Art(16, 16).rows(0, 0, """
        .......oooo.....
        ......oo..oo....
        ooo...o....oooo.
        oYlo.ooooooooooo
        oYplooWlpppMo.oo
        .ooplolppppMo.oo
        ...oplppppMMoooo
        ....oplpppMMooo.
        .....olpppMMo...
        .....olppMMMo...
        .....oooooooo...
    """)
    sheet = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
    sheet.paste(level.im, (0, 3))
    for x in range(16):  # sliding the columns tilts it and keeps the pixels square
        sheet.paste(level.im.crop((x, 0, x + 1, 11)), (16 + x, (15 - x) // 4))
    return sheet


def shovel():
    return Art(16, 16).rows(0, 0, """
        ............ooo.
        ...........oKKKo
        ..........oKooKo
        ...........oKKKo
        ..........oKKoo.
        .........oKjo...
        ........oKjo....
        ..oo...oKjo.....
        .oWgooooKo......
        oWggggogo.......
        oWggggggo.......
        oWgggggo........
        oWgggggo........
        oWggggo.........
        oWgooo..........
        .oo.............
    """)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tiles().save(OUT / "tiles.png")
    watering_can().save(OUT / "watering-can.png")
    for name, art in {
        "tree": tree("#64b848", "#4ca040", "#2c7038"),
        "cherry": tree("#ffe0ec", "#ffb0cc", "#e878a4"),
        "bush": bush(), "house": house(), "mailbox": mailbox(), "crate": crate(), "shovel": shovel(),
        "shop": house(("#a8d0ff", "#5088d8", "#28509c"), sign=True), "fountain": fountain(), "lamp": lamp(),
        "stall-rose": stall("W", "#e84860"), "stall-blue": stall("W", "#5088d8"), "stall-green": stall("W", "#4ca040"),
        "stall-gold": stall("W", "#f0b020"),
    }.items():
        art.im.save(OUT / f"{name}.png")


if __name__ == "__main__":
    main()
