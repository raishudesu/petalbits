from px import Sprite


def kraft():
    back = Sprite().both(18, 42, """
        ..........o...........
        .........oKo.......ooo
        ...o....oKKKo....ooKKK
        ..oKoo..oKKKKo.ooKKKKK
        ..oKKKooKKjKKKoKKKjjjK
        .oKKjKKKKjjjKKKKjjjjjj
        .oKjjjKKjjjjjKKjjjjjjj
        .oKjjjjjjjjjjjjjjjjjjj x5
        ..oKjjjjjjjjjjjjjjjjjj x3
        ...oKjjjjjjjjjjjjjjjjj x3
        .....oKjjjjjjjjjjjjjjj x3
        .......ojjjjjjjjjjjjjj x3
        ..........oooooooooooo
    """)
    front = Sprite().both(19, 54, """
        oo...................
        okoo.................
        .okkoo...............
        .oKKkkoo.............
        ..oKKKkkoo...........
        ..oKKKKKkkoo.........
        ...oKKKKKKkkoo.......
        ....oKKKKKKKkkoo.....
        ....oKKKKKKKKKkkoo...
        .....oKKKKKKKKKKkkoo.
        ......oKKKKKKKKKKKkkk
        ......oKKKKKKKKKKKKKK
        .......oKKKKKKKKKKKKK
        ........oKKKKKKKKKKKK
        ........oKKKKKKKKKKKK
        .........oKKKKKKKKKKK
        .........oKKKKKKKKKKK
        ..........oKKKKKKKKKK
        ...........oKKKKKKKKK
        ............oKKKKjKKK
        .............oKKKjKKK
        .............oooooooo x2
        ............oKKKKjKKK
        ...........oKKKKjKKKK
        ...........oKKKKjKKKK
        ..........oKKKKKjKKKK
        ..........oKKKKjKKKKK
        .........oKKKKKjKKKKK
        .........oKKoKKjKKoKK
        ........oKKo.oKKKo.oK
        ........ooo...ooo...o
    """)
    # the left sheet folds over the right one
    front.draw(39, 63, """
        o....
        kko..
        Kkkoo
        KKKkj
        KKKKj
        KKKj.
        KKKj.
        KKj..
        KKj..
        Kj...
        Kj...
        j....
    """)
    # shadow side
    front.draw(48, 63, """
        ......jj
        .....jj.
        ....jjj.
        ....jj..
        ...jj...
        ...jj...
        ..jj....
        ..jj....
        .jj.....
        jj......
        j.......
    """)
    return back, front


def pink_paper():
    back = Sprite().both(18, 42, """
        .........oooo.....oooo
        ........ollllo..oollll
        ...ooo..olllllooolllll
        ..olllooollpllloollppp
        .ollllloollppplollpppp
        .olllllllpppppplpppppp
        .ollppplpppppppppppppp x2
        ..olpppppppppppppppppp x4
        .ollpppppppppppppppppp x2
        ..olpppppppppppppppppp x2
        ...olppppppppppppppppp x2
        .....opppppppppppppppp x3
        .......opppppppppppppp x3
        ..........oooooooooooo
    """)
    front = Sprite().both(19, 53, """
        ooo..................
        olloo................
        ollllo...............
        .ollllooo............
        .oplllllloo..........
        ..opplllllloo........
        ..oppppllllllo.......
        ...oppppplllllooo....
        ....oppppppllllllo...
        ....oppplppplllllloo.
        .....oppppppppllllllo
        ......opppppppppplllo
        ......opplppppppppplM
        .......oppppplpppppMp
        ........oppppppppppMp
        ........oplpppppppMpp
        .........oppppplppMpp
        .........opppppppMppp
        ..........opplppopppp
        ...........ppppppMppp
        ............oppppMppp
        .............opppMppp
        .............oooooooo x2
        ............opppppppp
        ...........opplpppppp
        ...........opppppplpp
        ..........opppppppppp
        ..........opplppppppp
        .........oppppppplppp
        .........oppppppppppp
        .........oMppMMppMMpp
        ..........oooooooooooo
    """)
    front.draw(48, 63, """
        ......MM
        .....MM.
        ....MMM.
        ....MM..
        ...MM...
        ...MM...
        ..MM....
        ..MM....
        .MM.....
        MM......
        M.......
    """)
    return back, front


def bow():
    s = Sprite().both(29, 79, """
        .......oRRo
        ......oRRo.
        .....oRRRo.
        ....oRRRo..
        ....oRRRo..
        ...oRRoRo..
        ...oRo.oo..
        ....o......
    """)
    s.both(28, 74, """
        ..ooo.......
        .opRRoo.....
        opRRRRRo.ooo
        oRRRRRDDopRR
        oRRRRDDDoRRR
        oRRRRRRo.oDD
        .oDRRoo..ooo
        ..ooo.......
    """)
    return s


WRAPS = [("kraft", "Kraft paper", kraft), ("pink-paper", "Pink paper", pink_paper)]
