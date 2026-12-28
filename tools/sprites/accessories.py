"""Hats sit on top of every hair style. Glasses sit on the face, under the hair."""
from px import Sprite


# ---------- glasses ----------
def lenses(rows):
    """The same lens over each eye, so the glint stays on the left."""
    s = Sprite()
    return s.draw(28, 25, rows).draw(42, 25, rows)


def round_glasses():
    return lenses("""
        ...oooo...
        .oo....oo.
        .oW.....o.
        o........o x3
        .o......o.
        .oo....oo.
        ...oooo...
    """).both(25, 28, "ooo").draw(38, 28, "oooo")


def square():
    return lenses("""
        RRRRRRRRRR
        RW.......R
        R........R x6
        DDDDDDDDDD
    """).both(25, 27, "DDD").draw(38, 27, "DDDD")


def sunglasses():
    return lenses("""
        ..........
        oooooooooo
        ooWgoooooo
        oWgooooooo
        ogoooooooo
        oooooooooo
        .oooooooo.
        ..oooooo..
    """).both(25, 27, "ooo").draw(38, 26, "oooo x2")


def hearts():
    return lenses("""
        .ooo..ooo.
        opppooppMo
        oWppppppMo
        oWppppppMo
        opppppppMo
        .oppppMMo.
        ..oppMMo..
        ...oMMo...
        ....oo....
    """).both(25, 28, "ooo").draw(38, 28, "oooo")


GLASSES = [("round", "Round glasses", round_glasses), ("square", "Square glasses", square),
           ("sunglasses", "Sunglasses", sunglasses), ("hearts", "Heart glasses", hearts)]


# ---------- hats ----------
def beanie():
    return Sprite().both(17, 2, """
        ...........oooooooooooo
        .........ooRRRRRRRRRRRR
        .......ooRRRRRRRRRRRRRR
        ......oRDRRRRRDRRRRRDRR
        .....oRRDRRRRRDRRRRRDRR
        ....oRRRDRRRRRDRRRRRDRR
        ...oRRRRDRRRRRDRRRRRDRR
        ..oRRRRRDRRRRRDRRRRRDRR x4
        .oooooooooooooooooooooo
        oWWWgWWWgWWWgWWWgWWWgWW x4
        .oooooooooooooooooooooo
    """).draw(35, 0, """
        .oooooooo.
        oWWWWWWWWo
        oWWWWWWWgo
        oWWWWWWggo
        .oggggggo.
        ..oooooo..
    """)


def straw_hat():
    return Sprite().both(17, 1, """
        ...........oooooooooooo
        .........ooKKKKKKKKKKKK
        .......ooKKKkKKKkKKKkKK
        ......oKKKKKKKKKKKKKKKK
        .....oKKKkKKKkKKKkKKKkK
        ....oKKKKKKKKKKKKKKKKKK
        ...oKKKkKKKkKKKkKKKkKKK
        ..oKKKKKKKKKKKKKKKKKKKK
        ..oKKkKKKkKKKkKKKkKKKkK
        ..oRRRRRRRRRRRRRRRRRRRR x2
        ..oDDDDDDDDDDDDDDDDDDDD
    """).both(8, 13, """
        .......ooooooooooooooooooooooooo
        ...ooookkkkkkkkkkkkkkkkkkkkkkkkk
        .ookkkkkkkKkkkkKkkkkKkkkkKkkkkKk
        okkkkKkkkkkkkkkkkkkkkkkkkkkkkkkk
        oKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK
        .ooKKKKKKKKKKKKKKKKKKKKKKKKKKKKK
        ...ooooooooooooooooooooooooooooo
    """)


def cap():
    return Sprite().both(17, 2, """
        ...........oooooooooooo
        .........oobbbbbbbbbbbb
        .......oobbbbbbbbbbbbbb
        ......obbbbbbbbbbbbbbbb
        .....obbbbbbbbbbbbbbbbb
        ....obbbbbbbbbbbbbbbbbb
        ...obbbbbbbbbbbbbbbbbbb
        ..obbbbbbbbbbbbbbbbbbbb x4
        ..ooooooooooooooooooooo
        .osssssssssssssssssssss
        obbbbbbbbbbbbbbbbbbbbbb x2
        .oobbbbbbbbbbbbbbbbbbbb
        ...oooooooooooooooooooo
    """).draw(37, 1, "oooooo").draw(26, 5, """
        ..ssss
        .ss...
        ss....
    """).draw(36, 5, """
        ..WWWW..
        .WWWWWW.
        WWWYYWWW x2
        .WWWWWW.
        ..WWWW..
    """)


BLOOM = """
    .oooo.
    oppppo
    opYYpo x2
    oppppo
    .oooo.
"""


def flower_crown():
    s = Sprite()
    s.both(19, 9, """
        ..............oGGo...
        .........oGGGGGGGGGGG
        ....oGGGGGGGGGGGGGooo
        ..oGGGGGGGGooooooo...
        oGGGGGGGooo..........
        oGGGGooo.............
        oGGoo................
    """)
    for x, y, petal in ((37, 6, "p"), (29, 7, "W"), (23, 10, "p"), (18, 14, "W")):
        for i in {x, 74 - x}:
            s.draw(i, y, BLOOM.replace("p", petal))
    return s


def cat_ears():
    return Sprite().both(21, 0, """
        .oo........
        oWWoo......
        oWWWWoo....
        oWpWWWWoo..
        oWppWWWWWoo
        oWpppWWWWWo
        oWppppWWWWo
        oWpppppWWWo x2
        oWWppppWWWo
        .ogggggggo.
        ..ooooooo..
    """)


def crown():
    return Sprite().both(28, 0, """
        ..........oo
        .........oYY
        oo......oYYY
        oYoo..ooYYYY
        oYYYooYYYYYY
        oYYYYYYYYYYY x2
        oYYRRYYYYYRR x2
        oAAAAAAAAAAA
        oooooooooooo
    """)


HATS = [("beanie", "Beanie", beanie), ("straw-hat", "Straw hat", straw_hat), ("cap", "Cap", cap),
        ("flower-crown", "Flower crown", flower_crown), ("cat-ears", "Cat ears", cat_ears), ("crown", "Crown", crown)]
