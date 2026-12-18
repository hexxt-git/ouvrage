"""Builds src/fonts/wix-madefor-display-digits.woff2: the digits of Wix Madefor Display, which has no
tabular ones, with a `tnum` feature that gives them all the width of the widest.

    uv run --with fonttools --with brotli packages/ui/scripts/tabular-digits.py
"""

from copy import deepcopy
from pathlib import Path

from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
from fontTools.varLib import hvar
from fontTools.varLib.iup import iup_delta

UI = Path(__file__).parent.parent
SOURCE = UI / "node_modules/@fontsource-variable/wix-madefor-display/files/wix-madefor-display-latin-wght-normal.woff2"
TARGET = UI / "src/fonts/wix-madefor-display-digits.woff2"

font = TTFont(SOURCE)
options = subset.Options(layout_features=["kern"], notdef_outline=True)
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=range(0x30, 0x3A))
subsetter.subset(font)

glyf, gvar, hmtx = font["glyf"], font["gvar"], font["hmtx"]
cmap = font.getBestCmap()
digits = [cmap[code] for code in range(0x30, 0x3A)]


def region(variation):
    return tuple(sorted(variation.axes.items()))


def full_deltas(name):
    """Every point's delta per region, the ones left out for being interpolated included."""
    coordinates, control = glyf._getCoordinatesAndControls(name, hmtx.metrics)
    ends = control.endPts
    return {
        region(v): (v, iup_delta(v.coordinates, coordinates, ends) if None in v.coordinates else v.coordinates)
        for v in gvar.variations[name]
    }


deltas = {name: full_deltas(name) for name in digits}
regions = set(deltas[digits[0]])
assert all(set(d) == regions for d in deltas.values()), "the digits vary over different regions"

# The last four points are the phantom ones: the second holds the advance width.
widest = max(digits, key=lambda name: hmtx[name][0])
width = hmtx[widest][0]

order = [*font.getGlyphOrder(), *(f"{name}.tnum" for name in digits)]
for name in digits:
    tabular = f"{name}.tnum"
    advance, bearing = hmtx[name]
    shift = round((width - advance) / 2)
    glyph = deepcopy(glyf[name])
    glyph.coordinates = GlyphCoordinates([(x + shift, y) for x, y in glyph.coordinates])
    variations = []
    for key, (variation, points) in deltas[name].items():
        wide = round(deltas[widest][key][1][-3][0])
        move = (wide - points[-3][0]) / 2
        moved = [(round(x + move), round(y)) for x, y in points[:-4]]
        variation = deepcopy(variation)
        variation.coordinates = [*moved, (0, 0), (wide, 0), (0, 0), (0, 0)]
        variations.append(variation)
    glyf[tabular] = glyph
    glyph.recalcBounds(glyf)
    hmtx[tabular] = (width, bearing + shift)
    gvar.variations[tabular] = variations
font.setGlyphOrder(order)
glyf.setGlyphOrder(order)

rules = " ".join(f"sub {name} by {name}.tnum;" for name in digits)
addOpenTypeFeaturesFromString(
    font,
    f"languagesystem DFLT dflt; languagesystem latn dflt; feature tnum {{ {rules} }} tnum;",
    tables=["GSUB"],
)
if "HVAR" in font:
    del font["HVAR"]
hvar.add_HVAR(font)
for record in font["name"].names:
    if record.nameID in (1, 4, 16):
        record.string = "Ouvrage Digits"
font.flavor = "woff2"
TARGET.parent.mkdir(parents=True, exist_ok=True)
font.save(TARGET)
print(TARGET.name, TARGET.stat().st_size, "bytes, widest:", widest, width)
