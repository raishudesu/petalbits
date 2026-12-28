"""Art-pixel helpers. Everything is drawn at half size, one character per pixel, and saved at 2x."""
from PIL import Image

PALETTE = {
    "o": "#1c1420",  # ink
    "W": "#fcfcfc", "g": "#b8b8d8", "c": "#fce8c0",
    "R": "#e82038", "D": "#980c30",
    "l": "#ffc0d8", "p": "#ff78a8", "M": "#d82078",
    "Y": "#ffd820", "A": "#f87800", "B": "#783818",
    "k": "#fcd088", "K": "#dc9848", "j": "#a86028",
    "v": "#c898ff", "V": "#8840e0", "U": "#5020a0",
    "s": "#80c0ff", "b": "#3068f0",
    "G": "#40b830", "F": "#107040",
    "t": "#70e0b0", "T": "#209880",
}
KEYS = {
    "skin":   ("#ff0001", "#cc0001", "#990001", "#660001"),
    "hair":   ("#00ff01", "#00cc01", "#009901", "#006601"),
    "outfit": ("#0001ff", "#0001cc", "#000199", "#000166"),
}


def rgba(c):
    return (int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16), 255)


class Sprite:
    """Characters: '.' is empty, 1-4 are the recolor keys from light to outline, the rest is PALETTE.
    '<' is 1 on the left half and 2 on the right, '>' is 2 and 3: light comes from the left.
    A row that ends in ' xN' is drawn N times."""

    def __init__(self, w=80, h=100, key=None):
        self.w, self.h, self.px = w, h, {}
        self.colors = PALETTE | (dict(zip("1234", KEYS[key])) if key else {})

    def draw(self, x0, y0, rows, mirror=False):
        y = y0
        for row in rows.split("\n"):
            row, _, times = row.strip().partition(" x")
            if not row:
                continue
            for _ in range(int(times or 1)):
                for x, ch in enumerate(row, x0):
                    if ch != ".":
                        self.px[x, y] = self.colors[{"<": "1", ">": "2"}.get(ch, ch)]
                        if mirror:
                            self.px[self.w - 1 - x, y] = self.colors[{"<": "2", ">": "3"}.get(ch, ch)]
                y += 1
        return self

    def both(self, x0, y0, rows):
        return self.draw(x0, y0, rows, mirror=True)

    def soften(self):
        """Turn outlines inside the shape into the shadow tone, so only the silhouette keeps them."""
        near = lambda x, y: {(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)}
        inner = [p for p, c in self.px.items() if c == self.colors["4"] and near(*p) <= self.px.keys()]
        self.px.update(dict.fromkeys(inner, self.colors["3"]))

    def below(self, y0):
        """Keep only the rows from y0 down."""
        self.px = {p: c for p, c in self.px.items() if p[1] >= y0}
        return self

    def image(self):
        im = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        for p, c in self.px.items():
            im.putpixel(p, rgba(c))
        return im.resize((self.w * 2, self.h * 2), Image.Resampling.NEAREST)
