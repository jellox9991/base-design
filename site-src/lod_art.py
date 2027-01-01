"""Isometric drawing of one reinforced concrete column at four levels of development (illustration only)."""
C, SN = .866, .5
W, D, H = .6, .4, 3.0          # metres
SCALE, OX, OY = 105, 190, 395


def p(x, y, z):
    return OX + (x - y) * C * SCALE, OY + (x + y) * SN * SCALE - z * SCALE


def line(pts, cls, close=False):
    return f'<path class="{cls}" d="M' + "L".join(f"{a:.1f} {b:.1f}" for a, b in (p(*q) for q in pts)) + ("Z" if close else "") + '"/>'


def box(x0, y0, z0, x1, y1, z1, cls):
    return (line([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], cls + " l", True) + line([(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], cls + " r", True)
            + line([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], cls + " t", True))


def label(x, y, z, text, dx=0, dy=0, anchor="start"):
    a, b = p(x, y, z)
    return f'<text x="{a + dx:.0f}" y="{b + dy:.0f}" text-anchor="{anchor}">{text}</text>'


def note(x, y, z, text, tx, ty):
    a, b = p(x, y, z)
    return f'<path class="lead-line" d="M{a:.1f} {b:.1f}L{tx - 6} {ty - 5}"/><text x="{tx}" y="{ty}" text-anchor="start">{text}</text>'


def bars(z1):
    out = ""
    for x, y in ((.05, .05), (.3, .05), (.55, .05), (.05, .35), (.3, .35), (.55, .35)):
        out += line([(x, y, -.15), (x, y, z1)], "bar")
    return out


def ties():
    out, z = "", .06
    while z < H - .05:
        out += line([(.04, .04, z), (.56, .04, z), (.56, .36, z), (.04, .36, z)], "tie", True)
        z += .1 if z < .7 or z > H - .8 else .2
    return out


def column(level, ar):
    s = lambda en, a: a if ar else en   # noqa: E731
    out = box(-.45, -.45, -.12, 1.05, .85, 0, "base")
    if level == "200":
        out += box(0, 0, 0, W, D, H, "rough") + note(W, D, 1.7, s("Size approximate", "المقاس تقريبي"), 268, 250)
    if level in ("300", "350"):
        out += box(0, 0, 0, W, D, H, "conc")
        out += note(W, .2, 2.2, s("600 × 400 mm", "600 × 400 مم"), 268, 172) + note(W, .2, 1.2, s("Height 3.00 m", "الارتفاع 3.00 م"), 268, 276)
    if level == "350":
        for x in (.08, .3, .52):
            for y in (.08, .32):
                out += line([(x, y, H), (x, y, H + .55)], "bar")
        out += line([(0, D, .12), (W, D, .12), (W, 0, .12)], "joint") + line([(W, .1, 1.75), (W, .3, 1.75), (W, .3, 1.98), (W, .1, 1.98)], "plate", True) + line([(.24, D, .6), (.36, D, .6), (.36, D, .72), (.24, D, .72)], "hole", True)
        out += note(.52, .08, H + .4, s("Dowels to next floor", "أشاير الدور التالي"), 268, 66) + note(W, .2, 1.86, s("Embedded plate", "صفيحة مدفونة"), 268, 222)
        out += note(.3, D, .66, s("Sleeve", "سليف تمديدات"), 268, 350) + note(W, .1, .12, s("Pour joint", "فاصل صب"), 268, 392)
    if level == "400":
        out += bars(H + .55) + ties() + box(0, 0, 0, W, D, H, "glass")
        out += note(.55, .05, H + .4, s("Lap length above slab", "طول الوصلة فوق البلاطة"), 268, 66) + note(W, .2, 2.5, s("Ties closer at the ends", "كانات متقاربة عند الأطراف"), 268, 136)
        out += note(.55, .35, 1.5, s("Main bars by mark", "الأسياخ الرئيسية حسب الرمز"), 268, 256) + note(W, D, .5, s("Cover and chamfer", "الغطاء الخرساني وشطف الزوايا"), 268, 360)
    title = s(f"Column at LOD {level}", f"عمود بمستوى التفاصيل LOD {level}")
    return f'<svg viewBox="60 8 400 440" role="img" aria-label="{title}" direction="{"rtl" if ar else "ltr"}">{out}</svg>'.replace('text-anchor="start"', 'text-anchor="end"' if ar else 'text-anchor="start"')
