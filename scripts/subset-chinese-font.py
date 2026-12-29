#!/usr/bin/env python3
"""Cuts the site's Chinese serif down to the characters the site uses.

The pages are set in Noto Serif SC (SIL Open Font License), served as two small
files, Regular and SemiBold. A character they lack falls to a face of the
reader's system, in the middle of a line: Songti on a Mac, a sans serif on a
phone. Run this after writing new Chinese; `npm run audit:inner-pages` says
when it is due.

    uv run --with "fonttools[woff]" scripts/subset-chinese-font.py [NotoSerifSC-VariableFont_wght.ttf]

The complete variable font is on fonts.google.com; the default path is where
Font Book puts it.
"""
import glob
import os
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser("~/Library/Fonts/NotoSerifSC-VariableFont_wght.ttf")


def used():
    text = ""
    for path in sorted(glob.glob(f"{ROOT}/src/*.js")) + [f"{ROOT}/index.html"]:
        # iCloud's conflict copies ("main 2.js") are no part of the site.
        if re.search(r" \d+\.js$", path):
            continue
        with open(path, encoding="utf8") as file:
            source = file.read()
        source = re.sub(r"/\*.*?\*/", "", source, flags=re.S)
        text += re.sub(r"(?m)^\s*//.*$", "", source)
    # main.js turns the Traditional characters of older texts into Simplified
    # ones as it sets them; its table names both, so both are in the text.
    # Quotation marks and dashes, which lie below U+2E80, stay out: this font
    # draws them a full square wide, and About has some inside an English
    # sentence. The next face of --zh-serif has them.
    return {ord(c) for c in text if 0x2E7F < ord(c) < 0x1F000}


characters = used()
for name, weight in (("Regular", 400), ("SemiBold", 600)):
    font = TTFont(SOURCE)
    options = subset.Options()
    options.flavor = "woff2"
    options.name_IDs = ["*"]
    options.notdef_outline = True
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=characters)
    cutter.subset(font)
    font = instancer.instantiateVariableFont(font, {"wght": weight}, updateFontNames=False)
    font["OS/2"].usWeightClass = weight
    for record in font["name"].names:
        if record.nameID == 3:
            record.string = f"2.003;GOOG;NotoSerifSC-{name};ADOBE"
        elif record.nameID == 6:
            record.string = f"NotoSerifSC-{name}"
    missing = characters - set(font.getBestCmap())
    path = f"{ROOT}/public/fonts/NotoSerifSC-{name}-Subset.woff2"
    font.flavor = "woff2"
    font.save(path)
    print(f"{name}: {len(font.getBestCmap())} characters, {os.path.getsize(path) // 1024} KB" + (f", not in the font: {''.join(map(chr, sorted(missing)))}" if missing else ""))
