#!/usr/bin/env python3
"""Cuts from the site's own fonts what a visitor needs first.

Each full file stays where it is and stays declared. Outlines, widths, kerning and line metrics of a cut are those of the
full file; the site sets no other layout feature than the ones kept here.

Latin: the cut is declared after the full file, under the same name, for the characters it has (unicode-range). A browser
asks the face declared last first, so the full file is only fetched for a character the cut does not have.
Chinese: the front page has some 150 characters of it, all in About. They have a family of their own ("Front"), which only
About names (styles.css): so the articles are set as ever, in one file, and not in two that take turns within a line.

Run it after subset-chinese-font.py, and after writing new Chinese in About:

    uv run --with "fonttools[woff]" scripts/cut-fonts.py

It writes the fonts and prints the ranges for styles.css and project-type-systems.css. A character that is missing from a
range costs a download, never a wrong letter. The full Latin faces leave out at least the space: document.fonts.check()
and load() ask for one, and would fetch them too. (And the characters before the space: WebKit looks up a line break in
the text as well.)
"""
import base64
import os
import re

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = f"{ROOT}/public/fonts"
FEATURES = ["kern", "liga", "clig", "calt", "ccmp", "locl", "mark", "mkmk", "rlig", "rclt", "curs", "tnum", "lnum", "pnum", "onum"]
LATIN = {*range(0x0, 0x180), *range(0x2000, 0x2070), 0x20AC, 0x2122, 0x2212, *range(0x2190, 0x2194), 0x2197}


def front():
    """The Chinese of the front page: About, in the Simplified characters main.js sets it in."""
    with open(f"{ROOT}/src/main.js", encoding="utf8") as file:
        source = file.read()
    part = lambda start, end: source[source.index(start):source.index(end, source.index(start))]
    text = part("const copyTranslations = new Map([", "\n])") + part("function aboutMarkup()", "\n}")
    simple = dict(re.findall(r"^    (\S): \"(\S)\",$", part("const simplifiedChineseCharacters", "\n)"), re.M))
    for traditional, simplified in re.findall(r'\["(\S+)", "(\S+)"\]', part("const simplifiedChinesePhrases", "\n]")):
        text = text.replace(traditional, simplified)
    return {ord(simple.get(c, c)) for c in text if ord(c) > 0x2E7F}


def cut(name, characters, to, features=FEATURES):
    font = TTFont(f"{FONTS}/{name}")
    options = subset.Options()
    options.flavor, options.layout_features, options.name_IDs, options.notdef_outline = "woff2", features, ["*"], True
    # Without the glyphs' names both engines draw small text a trace differently on a screen of scale 1: same outlines,
    # another height of the small letters (up to a third of a step's grey at 14 px; measured 30 Dec 2026).
    options.glyph_names = True
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=characters)
    cutter.subset(font)
    font.flavor = "woff2"
    font.save(f"{FONTS}/{to}")
    print(f"{name}: {os.path.getsize(f'{FONTS}/{name}') // 1024} KB -> {to}: {len(font.getBestCmap())} characters, {os.path.getsize(f'{FONTS}/{to}') / 1024:.1f} KB")


def arrows():
    """← ↑ → ↓ ↗ of Source Serif 4 in weight 400: "Red Arrows", for the faces that are without one of them (a phone sets
    its emoji there). It is written into project-type-systems.css itself, and into public/dad/TemplateData/style.css."""
    font = TTFont(f"{FONTS}/projects/SourceSerif4-Variable.woff2", recalcTimestamp=False)
    font = instantiateVariableFont(font, {axis.axisTag: 400 if axis.axisTag == "wght" else axis.defaultValue for axis in font["fvar"].axes})
    options = subset.Options()
    options.layout_features, options.name_IDs, options.notdef_outline, options.hinting = [], [0, 1, 2, 13, 14], False, False
    options.drop_tables += ["GDEF", "GSUB", "GPOS", "STAT", "MVAR", "HVAR", "DSIG", "meta"]
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=[*range(0x2190, 0x2194), 0x2197])
    cutter.subset(font)
    for record in font["name"].names:
        if record.nameID == 1:
            record.string = "Red Arrows"
    font.flavor = "woff2"
    font.save(path := f"{FONTS}/arrows.tmp")
    with open(path, "rb") as file:
        text = base64.b64encode(file.read()).decode()
    os.remove(path)
    return text


def ranges(characters):
    """As short as unicode-range can say it."""
    runs = []
    for code in sorted(characters):
        if runs and code == runs[-1][1] + 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ", ".join(f"U+{a:X}" + (f"-{b:X}" if b > a else "") for a, b in runs)


if __name__ == "__main__":
    for name in ("EBGaramond-Regular", "EBGaramond-Italic", "projects/SourceSerif4-Variable", "projects/HubotSans-Variable"):
        cut(f"{name}.woff2", LATIN, f"{name}-Latin.woff2")
    chinese = front()
    # With every feature: browsers set two marks in a row closer by themselves (halt, chws).
    cut("NotoSerifSC-Regular-Subset.woff2", chinese, "NotoSerifSC-Regular-Front.woff2", ["*"])
    # On the front page this weight is only looked at for its line metrics (the name in About is in another file).
    cut("NotoSerifSC-SemiBold-Subset.woff2", {ord(c) for c in "王紫鹏"}, "NotoSerifSC-SemiBold-Front.woff2", ["*"])
    print("Red Arrows: data:font/woff2;base64," + arrows())
    print("Latin:", ranges(LATIN))
    print("Chinese of the front page, and the space, which the line metrics are taken from:", ranges({*range(0x21)} | chinese))
