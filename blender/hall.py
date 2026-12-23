from kit import *
pi = math.pi

@model('chandelier')
def f(w, h, d):
    R = w / 2 - .06; arms, drops, bulbs = [], [], []
    for r, y, n in ((R, -.42, 12), (R * .62, .02, 8)):
        for i in range(n):
            a = 2 * pi * i / n; s, c = math.sin(a), math.cos(a); arms.append((tube([(s * .05, y + .10, c * .05), (s * r * .4, y - .14, c * r * .4), (s * r * .8, y - .12, c * r * .8), (s * r, y, c * r)], .013), 'gold')); arms.append((lathe([(.0, 0), (.055, .012), (.06, .03), (.02, .035), (.02, .06)], (s * r, y, c * r), n=14), 'gold')); arms.append((cyl(.013, .11, (s * r, y + .11, c * r), n=10), 'wax')); bulbs.append((ball(.026, (s * r, y + .20, c * r), (1, 1.7, 1), sub=2), 'bulb'))
            b = 2 * pi * (i + 1) / n; [drops.append((ball(.014, (math.sin(a + (b - a) * t) * r * .97, y - .02 - .16 * math.sin(t * pi), math.cos(a + (b - a) * t) * r * .97), sub=1), 'crystal')) for t in (0, .14, .28, .42, .58, .72, .86)]; drops.append((ball(.03, (s * r, y - .11, c * r), (.7, 1.8, .7), sub=1), 'crystal'))
    drops += [(ball(.022, (math.sin(a) * r, y, math.cos(a) * r), (1, 1.7, 1), sub=1), 'crystal') for k, (r, y) in enumerate(((.42, -.60), (.30, -.69), (.18, -.78))) for a in (2 * pi * i / (18 - k * 5) for i in range(18 - k * 5))]
    core = lathe([(0, -.86), (.05, -.82), (.03, -.74), (.12, -.62), (.15, -.5), (.05, -.38), (.045, -.1), (.12, .02), (.13, .1), (.04, .2), (.03, .42), (.07, .48), (.02, .54)])
    return {'chain': [(ring(.028, .008, (0, .57 + i * .045, 0), (pi / 2, (i % 2) * pi / 2, 0), 12, 6, (1, 1, 1.3)), 'iron') for i in range(7)] + [(lathe([(0, .9), (.10, .89), (.08, .86), (.02, .84)]), 'gold')], 'frame': arms + [(core, 'gold')], 'drops': drops, 'bulbs': bulbs}

@model('grandfather_clock')
def f(w, h, d):
    b = -h / 2; case = [(box(w - .04, .34, d - .02, (0, b + .27, 0)), 'walnut'), (box(w - .16, 1.05, d - .10, (0, b + .96, 0)), 'walnut'), (box(w - .04, .56, d - .02, (0, b + 1.77, 0)), 'walnut'), (box(w, .05, d, (0, b + .46, 0), .02), 'walnut'), (box(w, .05, d, (0, b + 1.50, 0), .02), 'walnut'), (box(w, .06, d, (0, b + 2.07, 0), .02), 'walnut'), (tube([(-.26, b + 2.11, .12), (-.16, b + 2.19, .12), (-.03, b + 2.16, .12)], [.03, .025, .035]), 'walnut'), (tube([(.26, b + 2.11, .12), (.16, b + 2.19, .12), (.03, b + 2.16, .12)], [.03, .025, .035]), 'walnut'), (ball(.04, (0, b + 2.24, .12)), 'gold')] + [(cyl(.022, .5, (x, b + 1.77, d / 2 - .02)), 'gold') for x in (-.25, .25)] + [(box(.30, .86, .012, (0, b + .97, d / 2 - .055)), 'ebony')]
    face = [(cyl(.20, .02, (0, b + 1.78, d / 2 - .005), (pi / 2, 0, 0), n=40), 'cream'), (ring(.205, .014, (0, b + 1.78, d / 2 + .008), (pi / 2, 0, 0)), 'gold'), (box(.012, .15, .006, (.025, b + 1.84, d / 2 + .010), .002, (0, 0, -.35)), 'black'), (box(.014, .11, .006, (-.045, b + 1.77, d / 2 + .010), .002, (0, 0, 1.3)), 'black')] + spin(12, lambda a, i: [(box(.008, .03, .004, (math.sin(a) * .165, b + 1.78 + math.cos(a) * .165, d / 2 + .008), 0, (0, 0, -a)), 'black')])
    return {'left foot': [(lathe([(.03, b), (.055, b + .03), (.05, b + .07), (.03, b + .10)], (-w / 2 + .08, 0, z), n=16), 'walnut') for z in (-.12, .12)], 'right foot': [(lathe([(.03, b), (.055, b + .03), (.05, b + .07), (.03, b + .10)], (w / 2 - .08, 0, z), n=16), 'walnut') for z in (-.12, .12)], 'case': case, 'face': face, 'pendulum': [(cyl(.006, .62, (0, b + 1.05, d / 2 - .035)), 'brass'), (cyl(.075, .015, (0, b + .72, d / 2 - .035), (pi / 2, 0, 0)), 'brass')]}

@model('suit_of_armour')
def f(w, h, d):
    b = -h / 2; P = [(lathe([(.13, b + 1.02), (.16, b + 1.10), (.20, b + 1.32), (.19, b + 1.46), (.08, b + 1.54)], squash=(1, 1, .72)), 'steel'), (lathe([(.20, b + .80), (.19, b + .9), (.145, b + 1.04)], squash=(1, 1, .8)), 'steel')]
    for x in (-1, 1):
        P += [(ball(.105, (x * .225, b + 1.44, 0), (1, .85, 1)), 'steel'), (tube([(x * .25, b + 1.42, 0), (x * .31, b + 1.18, .02)], [.065, .055], 14), 'steel'), (ball(.06, (x * .31, b + 1.16, .03)), 'steel'), (tube([(x * .085, b + .84, 0), (x * .10, b + .50, .01)], [.09, .07], 14), 'steel'), (ball(.072, (x * .10, b + .49, .03)), 'steel'), (tube([(x * .10, b + .47, .01), (x * .11, b + .16, 0)], [.066, .05], 14), 'steel'), (ball(.06, (x * .115, b + .14, .07), (.85, .6, 2.1)), 'steel')]
        P += [(ring(r, .006, (x * .225, b + y, 0), (0, 0, x * .5), 24, 6), 'brass') for r, y in ((.10, 1.40), (.085, 1.35))]
    P.append((tube([(-.31, b + 1.16, .03), (-.29, b + .95, .13)], [.055, .04], 14), 'steel')); P.append((ball(.05, (-.285, b + .91, .14)), 'steel'))
    H = [(lathe([(.075, b + 1.53), (.11, b + 1.58), (.125, b + 1.70), (.11, b + 1.81), (.05, b + 1.88), (0, b + 1.89)], squash=(1, 1, 1.15)), 'steel'), (ball(.10, (0, b + 1.68, .075), (.95, .8, .95)), 'steel'), (box(.17, .012, .03, (0, b + 1.725, .15), .003), 'black'), (tube([(0, b + 1.87, .06), (0, b + 1.96, -.02), (0, b + 1.97, -.12), (0, b + 1.86, -.22)], [.02, .05, .05, .015], 10), 'red')] + [(box(.006, .07, .02, (x * .025, b + 1.66, .168), .001), 'black') for x in (-2, -1, 0, 1, 2)]
    return {'helmet': H, 'breastplate': P, 'glove': [(tube([(.31, b + 1.16, .03), (.33, b + 1.10, .20)], [.055, .045], 14), 'steel'), (ball(.055, (.335, b + 1.09, .24)), 'steel')] + [(tube([(.30 + i * .02, b + 1.10, .27), (.30 + i * .02, b + 1.06, .295), (.30 + i * .02, b + 1.03, .26)], .011, 6), 'steel') for i in range(4)], 'stand': [(box(.72, .08, .56, (0, b + .04, 0), .02), 'walnut'), (cyl(.025, .85, (0, b + .5, -.02)), 'iron')]}

@model('halberd')
def f(w, h, d):
    y = h / 2 - .45; blade = sheet(lambda u, v: (.02 + .24 * u, y + (.06 + .13 * u ** 1.5) * (1 - 2 * v) + .02 * math.sin(v * pi), 0), 10, 10, .012)
    return {'shaft': [(cyl(.019, h - .30, (0, -.15, 0)), 'oak')], 'blade': [(blade, 'steel'), (lathe([(.028, y - .14), (.028, y + .14), (.02, y + .18), (0, h / 2)], squash=(1, 1, .5), n=8), 'steel'), (tube([(-.02, y, 0), (-.10, y + .01, 0), (-.13, y - .05, 0)], [.02, .012, .002]), 'steel')]}

@model('stag_head')
def f(w, h, d):
    ant = []
    for x in (-1, 1):
        beam = [(x * .06, .06, .06), (x * .20, .18, .0), (x * .36, .32, .02), (x * .44, .46, .10)]; ant.append((tube(beam, [.026, .022, .017, .004]), 'bone'))
        for t, tip in ((0, (x * .10, .20, .24)), (1, (x * .20, .38, .14)), (2, (x * .34, .52, -.02))): p = Vector(beam[t]).lerp(Vector(beam[t + 1]), .5); ant.append((tube([p, p.lerp(Vector(tip), .55) + Vector((x * .03, 0, .02)), tip], [.017, .012, .002]), 'bone'))
    hide = [(tube([(0, -.42, -.30), (0, -.22, -.16), (0, -.04, -.02), (0, .02, .06)], [.19, .16, .11, .09], 18), 'fur'), (ball(.10, (0, .0, .10), (.9, .95, 1.2)), 'fur'), (tube([(0, -.01, .16), (0, -.05, .30), (0, -.06, .37)], [.075, .052, .046], 14), 'fur'), (ball(.03, (0, -.045, .40), (1.1, .8, .7)), 'black')] + [(ball(.016, (x * .075, .025, .19)), 'black') for x in (-1, 1)] + [(leaf(.17, .09, (x * .08, .05, .04), x * 1.3, .35, .2), 'fur') for x in (-1, 1)]
    return {'mount': [(lathe([(.24, -.02), (.26, 0), (.24, .03), (.20, .04)], (0, -.18, -d / 2 + .02), (pi / 2, 0, 0), squash=(1, 1, 1.35)), 'walnut'), (box(.14, .035, .01, (0, -.46, -d / 2 + .065)), 'brass')], 'antlers': ant, 'hide': hide}

@model('stuffed_bear')
def f(w, h, d):
    b = -h / 2 + .12; F = [(ball(.36, (0, b + .88, -.02), (1, 1.3, .9), lump=.05), 'fur'), (ball(.32, (0, b + 1.30, 0), (1.05, 1, .85), lump=.05, seed=3), 'fur'), (ball(.20, (0, b + 1.76, .08), (1, .95, 1.05), lump=.04), 'fur'), (tube([(0, b + 1.72, .20), (0, b + 1.69, .36), (0, b + 1.68, .42)], [.11, .08, .06], 14), 'fur'), (ball(.035, (0, b + 1.71, .46), (1.2, .8, .8)), 'black'), (box(.09, .03, .08, (0, b + 1.625, .37), .01), 'red')]
    C = [(cyl(.008, .035, (x * .025, b + 1.65, .43), r2=.001, n=6), 'bone') for x in (-1, 1)]
    for x in (-1, 1):
        F += [(ball(.065, (x * .15, b + 1.93, .03), (1, 1, .5)), 'fur'), (ball(.015, (x * .075, b + 1.80, .27)), 'black'), (tube([(x * .16, b + .62, 0), (x * .20, b + .30, .04), (x * .20, b + .08, .05)], [.21, .16, .13], 16), 'fur'), (ball(.14, (x * .20, b + .06, .13), (.95, .5, 1.5)), 'fur'), (tube([(x * .28, b + 1.42, 0), (x * .47, b + 1.40, .16), (x * .43, b + 1.72, .34)], [.15, .12, .09], 16), 'fur'), (ball(.105, (x * .42, b + 1.78, .37), (1, 1.1, .7)), 'fur')]
        C += [(tube([(x * .42 + (i - 1.5) * .045, b + 1.85, .40), (x * .42 + (i - 1.5) * .048, b + 1.90, .46), (x * .42 + (i - 1.5) * .048, b + 1.87, .50)], [.012, .009, .001], 6), 'bone') for i in range(4)] + [(tube([(x * .20 + (i - 1.5) * .05, b + .06, .30), (x * .20 + (i - 1.5) * .05, b + .03, .37)], [.012, .001], 6), 'bone') for i in range(4)]
    return {'plinth bolt': [(box(w - .1, .12, d - .1, (0, -h / 2 + .06, 0), .02), 'walnut'), (cyl(.03, .03, (.38, -h / 2 + .13, .36), n=6), 'steel')], 'hide': F, 'claws': C}

@model('grand_piano')
def f(w, h, d):
    b = -h / 2
    def edge(t): z = d / 2 - .30 - t * (d - .35); return -w / 2 + .03, w / 2 - .03 - (0 if t < .35 else (w * .50) * (1 - math.cos((t - .35) / .65 * pi)) / 2), z
    def slab(y, k, inset=0): return sheet(lambda u, v: (lambda e: (e[0] + inset + (e[1] - e[0] - 2 * inset) * u * (1 if v < .97 else .96), y, e[2]))(edge(v)), 14, 26, k)
    def rim(u, v): t = u * 2.12; L, R, z = edge(min(t, 1)) if t <= 1 else (*edge(max(2.12 - t, 0))[:2], edge(max(2.12 - t, 0))[2]); mid_ = min(max((t - 1) / .12, 0), 1); x = R if t <= 1 else (R + (L - R) * mid_ if t < 1.12 else L); return (x, b + .66 + v * .30, z)
    lid = slab(0, .022); bmesh.ops.transform(lid, matrix=Matrix.Translation((-w / 2 + .03, b + .98, 0)) @ Matrix.Rotation(.62, 4, 'Z') @ Matrix.Translation((w / 2 - .03, 0, 0)), verts=lid.verts)
    body = [(sheet(rim, 80, 3, .03), 'ebony'), (slab(b + .67, .03), 'ebony'), (lid, 'ebony'), (box(w - .06, .05, .34, (0, b + .69, d / 2 - .17)), 'ebony'), (box(w - .06, .24, .03, (0, b + .84, d / 2 - .33)), 'ebony'), (box(.09, .16, .32, (-w / 2 + .075, b + .78, d / 2 - .17)), 'ebony'), (box(.09, .16, .32, (w / 2 - .075, b + .78, d / 2 - .17)), 'ebony'), (box(.62, .24, .015, (0, b + 1.08, d / 2 - .36), .004, (-.25, 0, 0)), 'ebony')] + [(box(.0225, .022, .15, (-.60 + i * .0236, b + .735, d / 2 - .09), .002), 'white') for i in range(52)] + [(box(.012, .02, .095, (-.588 + i * .0236, b + .752, d / 2 - .118), .002), 'black') for i in range(51) if i % 7 not in (1, 4)] + [(lathe([(.05, b + .10), (.035, b + .16), (.05, b + .30), (.065, b + .55), (.08, b + .66)], (x, 0, z), n=16), 'ebony') for x, z in ((-w / 2 + .16, d / 2 - .36), (w / 2 - .16, d / 2 - .36), (-w / 2 + .30, -d / 2 + .40))] + [(box(.18, .06, .05, (0, b + .16, d / 2 - .42)), 'ebony'), (cyl(.012, .5, (-.06, b + .42, d / 2 - .42)), 'brass'), (cyl(.012, .5, (.06, b + .42, d / 2 - .42)), 'brass')]
    return {'wheel brake': [(cyl(.05, .035, (x, b + .05, z), (0, 0, pi / 2)), 'brass') for x, z in ((-w / 2 + .16, d / 2 - .36), (w / 2 - .16, d / 2 - .36), (-w / 2 + .30, -d / 2 + .40))], 'lid prop': [(tube([(w / 2 - .12, b + .94, .15), (w / 2 - .30, b + 1.60, .15)], .010), 'walnut')], 'strings': [(slab(b + .84, .01, .05), 'gold')] + [(tube([(-w / 2 + .12 + i * .042, b + .865, d / 2 - .42), (-w / 2 + .10 + i * .030, b + .865, -d / 2 + .25 + i * .036)], .0022, 4), 'steel') for i in range(30)], 'body': body}

@model('fireplace')
def f(w, h, d):
    b = -h / 2; M = [(box(.42, 1.45, d - .12, (x * (w / 2 - .25), b + .73, 0), .02), 'marble') for x in (-1, 1)] + [(box(w - .1, .34, d - .12, (0, b + 1.50, 0), .02), 'marble'), (box(w, .10, d, (0, b + h - .05, 0), .025), 'marble'), (box(w - .5, 1.4, .10, (0, b + .7, -d / 2 + .06)), 'stone'), (box(w, .06, d, (0, b + .03, 0), .015), 'stone')]
    for x in (-1, 1): M += [(lathe([(.07, b + .10), (.075, b + .16), (.055, b + .22), (.05, b + 1.15), (.075, b + 1.24), (.08, b + 1.30)], (x * (w / 2 - .25), 0, d / 2 - .03), n=20, fn=lambda a, y: 1 + .05 * math.cos(a * 10)), 'marble')]
    M += spin(9, lambda a, i: [(leaf(.17, .06, (0, b + 1.48, d / 2 - .05), a, 1.2, .1), 'marble')]); logs = [(tube([(-.42, b + .20, .05), (0, b + .22, .08), (.40, b + .19, .02)], [.075, .085, .07], 12), 'fur'), (tube([(-.34, b + .21, -.12), (.36, b + .22, -.10)], [.07, .08], 12), 'fur'), (tube([(-.22, b + .34, .06), (.26, b + .36, -.10)], [.06, .065], 12), 'fur')]
    fire = [(lathe([(0, 0), (.05 * s, .04), (.075 * s, .13 * s), (.04 * s, .30 * s), (0, .48 * s)], (x, b + .30, z), n=10, squash=(1, 1, .6)), 'ember') for x, z, s in ((-.22, 0, .9), (-.05, .03, 1.25), (.13, -.02, 1.05), (.28, .02, .7), (-.34, -.03, .55))] + [(ball(.035, (random.Random(i).uniform(-.4, .4), b + .13, random.Random(i + 50).uniform(-.12, .14)), sub=1), 'ember') for i in range(22)]
    return {'fire': logs + fire, 'damper': [(box(.5, .03, .05, (0, b + 1.30, d / 2 - .10)), 'iron'), (ring(.045, .010, (0, b + 1.25, d / 2 - .06), (pi / 2, 0, 0), 18, 6), 'brass')], 'mantel': M, 'grate': [(box(1.0, .025, .025, (0, b + .16, z)), 'iron') for z in (-.16, .20)] + [(cyl(.012, .30, (x, b + .22, .22)), 'iron') for x in [-.5 + i * .125 for i in range(9)]] + [(ball(.035, (x, b + .40, .22)), 'brass') for x in (-.5, .5)]}

@model('porcelain_vase')
def f(w, h, d):
    b = -h / 2; L = []
    for i in range(16): a = i * 2.4; r = .05 + .10 * random.Random(i).random(); y = b + .52 + .20 * random.Random(i + 9).random(); p = (math.sin(a) * r, y, math.cos(a) * r); L += [(tube([(0, b + .42, 0), p], .004, 5), 'leaf'), (leaf(.13, .045, p, a, .3, .8), 'leaf')] + spin(6, lambda q, k, p=p: [(leaf(.055, .035, p, q, .9, .5), 'petal' if i % 3 else 'cream')]) + [(ball(.012, p, sub=1), 'cheese')]
    return {'body': [(lathe([(.09, b), (.10, b + .015), (.085, b + .03), (.15, b + .14), (.185, b + .25), (.16, b + .37), (.08, b + .45), (.075, b + .49), (.105, b + .53), (.095, b + .53), (.06, b + .48)], n=40), 'porcelain')] + [(ring(r, .004, (0, b + y, 0), n=40, m=5), 'cobalt') for r, y in ((.106, .525), (.082, .455), (.167, .36), (.151, .14), (.098, .02))] + spin(10, lambda a, i: [(leaf(.11, .06, (math.sin(a) * .183, b + .20, math.cos(a) * .183), a, 1.5, -.15), 'cobalt')]), 'flowers': L}

@model('champagne_tower')
def f(w, h, d):
    b = -h / 2; G, B = [], []
    for k, n in enumerate((5, 4, 3, 2, 1)):
        for i in range(n):
            for j in range(n): x, z, y = (i - (n - 1) / 2) * .17, (j - (n - 1) / 2) * .17, b + k * .255; (B if k == 0 else G).append((lathe([(0, 0), (.04, .003), (.006, .014), (.005, .12), (.02, .13), (.072, .165), (.082, .20), (.078, .20), (.068, .168), (0, .137)], (x, y, z), n=16), 'crystal')); (B if k == 0 else G).append((lathe([(0, .142), (.05, .158), (.070, .175), (.073, .182), (0, .182)], (x, y, z), n=14), 'amber'))
    return {'bottom glass': B, 'glasses': G}

@model('long_curtains')
def f(w, h, d): return {'rail': [(cyl(.022, w + .1, (0, h / 2 - .04, 0), (0, 0, pi / 2)), 'brass')] + [(ball(.045, (x * (w / 2 + .05), h / 2 - .04, 0)), 'brass') for x in (-1, 1)], 'cloth': [(drape(w * .46, h - .10, 5, .05, (x * w * .27, -.03, 0), .72, x), 'velvet') for x in (-1, 1)] + [(ring(.14, .014, (x * w * .27, -.10, 0), (0, 0, .15 * x), 24, 6, (1, 1, .6)), 'gold') for x in (-1, 1)]}

@model('candelabra')
def f(w, h, d):
    b = -h / 2; S = [(lathe([(.10, b), (.105, b + .015), (.05, b + .04), (.018, b + .07), (.03, b + .14), (.015, b + .20), (.022, b + .34), (.012, b + .40)]), 'gold')]; C = []
    for x in (-.2, -.1, 0, .1, .2):
        y = b + .42 + (.05 if x == 0 else 0) - abs(x) * .15; S += [(tube([(0, b + .30, 0), (x * .55, b + .24, 0), (x, y - .06, 0), (x, y, 0)], .008), 'gold'), (lathe([(0, 0), (.028, .01), (.03, .02), (.014, .022)], (x, y, 0), n=14), 'gold')]; C += [(cyl(.011, .15, (x, y + .095, 0), n=12), 'wax'), (lathe([(0, 0), (.008, .012), (.004, .03), (0, .045)], (x, y + .175, 0), n=8), 'ember')]
    return {'stem': S, 'candles': C}
