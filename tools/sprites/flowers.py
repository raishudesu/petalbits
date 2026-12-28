from px import Sprite


def icon(w, h, rows):
    return lambda: Sprite(w, h).draw(0, 0, rows)


FLOWERS = [
    ("rose", "Rose", icon(12, 12, """
        ....oooo....
        ..oopppRoo..
        .opRDDDDRRo.
        .oRDppRRDRo.
        opRDpDDRDRRo
        oRRDRDRRDRRo
        oRDRDDDDRRDo
        oRDDRRRRRDDo
        .oRDDDDDDRo.
        .oDRRRRRRDo.
        ..ooDDDDoo..
        ....oooo....
    """)),
    ("tulip", "Tulip", icon(12, 12, """
        .....oo.....
        .oo.ovVo.oo.
        ovVoovVooVUo
        ovVVovVoVVUo
        ovVVovVoVVUo
        ovVVVooVVVUo
        ovVVVVVVVVUo
        ovVVVVVVVVUo
        .ovVVVVVVUo.
        .oVVVVVVUUo.
        ..ooVVUUoo..
        ....oooo....
    """)),
    ("sunflower", "Sunflower", icon(12, 12, """
        ...oo..oo...
        ..oYYooYYo..
        .ooYYYYYYoo.
        oYYYABBAYYYo
        oYYABBBBAYYo
        .oYBBABBBYo.
        .oYBBBBABYo.
        oYYABBBBAYYo
        oYYYABBAYYYo
        .ooYYYYYYoo.
        ..oYYooYYo..
        ...oo..oo...
    """)),
    ("daisy", "Daisy", icon(12, 12, """
        ....oooo....
        .oooWWWWooo.
        oWWoWWWWoWWo
        oWWWoWWoWWWo
        .ooWWYYWWoo.
        oWWWYYYYWWWo
        oWWWYYYYWWgo
        .oogWYYWgoo.
        oWWWoWWoWWgo
        oWWoWWWgoggo
        .oooWggWooo.
        ....oooo....
    """)),
    ("peony", "Peony", icon(12, 12, """
        ...ooo.ooo..
        .oolllolppo.
        ollppMllpppo
        olpMMllMMppo
        oppMlppppMpo
        oMMlpMMppMMo
        olpMppppMppo
        olppMMMMpppo
        opppppppMppo
        .oMppMpppMo.
        ..oMMooMMo..
        ...oo..oo...
    """)),
    ("lily", "Lily", icon(12, 12, """
        .....oo.....
        ....oAAo....
        ooo.oAAo.ooo
        oAAooAAooAAo
        oAAAAYYAAAAo
        .oAADYYDAAo.
        .oAAYYYYAAo.
        oAAADYYDAAAo
        oAAAAYYAAAAo
        oAAooAAooAAo
        ooo.oAAo.ooo
        .....oo.....
    """)),
    ("hydrangea", "Hydrangea", icon(12, 12, """
        ...ooo.ooo..
        .oosbsbsboo.
        obsWsbsWsbso
        osbsbssbssWo
        oWssWsbsWsso
        osbssbsbsbbo
        obbsbbsbbsbo
        obsWsbWsbWso
        .obsbbsbbso.
        .obbsbbsbbo.
        ..oobbbboo..
        ....oooo....
    """)),
    ("carnation", "Carnation", icon(12, 12, """
        .oo.oo.oo.o.
        oppopMoppopo
        oppMppMppMpo
        .oppMppMppo.
        oMppppppppMo
        oppMpMMpMppo
        .oMppMMppMo.
        ..oMMppMMo..
        ...ooGGoo...
        ....oGGo....
        ....oGGo....
        .....oo.....
    """)),
]

FILLERS = [
    ("babys-breath", "Baby's breath", icon(8, 8, """
        ..oo....
        .oWWooo.
        .oWWoWWo
        .oooGWgo
        oWWoGoo.
        oWgGGo..
        .oooGo..
        ...oo...
    """)),
    ("lavender", "Lavender", icon(8, 8, """
        ...oo...
        ..ovVo..
        .ovVVo..
        .oVVvVo.
        ..ovVVo.
        .ovVVVo.
        ..oGGo..
        ...oo...
    """)),
    ("waxflower", "Waxflower", icon(8, 8, """
        ...oo...
        .oolloo.
        olllllpo
        ollYYlpo
        .olYYlo.
        ollllppo
        olpoolpo
        .oo..oo.
    """)),
]

GREENERY = [
    ("eucalyptus", "Eucalyptus", icon(12, 16, """
        ....oooo....
        ...otttTo...
        ...otTTTo...
        .oooooToooo.
        ottTooTottTo
        otTTTTTtTTTo
        .oTTooToTTo.
        .oooooToooo.
        ottTooTottTo
        otTTTTTtTTTo
        .oTTooToTTo.
        .oooooToooo.
        ottTooTottTo
        otTTTTTtTTTo
        .oTTooToTTo.
        ..oo.oo.oo..
    """)),
    ("fern", "Fern", icon(12, 16, """
        .....oo.....
        ....oGGo....
        ..oooGFooo..
        .oGGoGFoGGo.
        ..oGGGFGFo..
        .ooooGFoooo.
        oGGGoGFoGGGo
        .oGGGGFGGFo.
        ooooGGFGoooo
        oGGGoGFoGGGo
        .oGGGGFGGFo.
        ooooGGFGoooo
        oGGGoGFoGGFo
        .oFFGGFGFFo.
        ..oooGFooo..
        ....oooo....
    """)),
]
