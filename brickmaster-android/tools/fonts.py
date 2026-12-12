"""Make the app's bundled fonts: subsets of the two Google Fonts the game uses, holding only the
characters the game's text uses, so the app needs no network for its fonts (and the Play build has
no INTERNET permission at all). Run again when the game's text gains new characters; anything not
in the subset falls back to the phone's own font for that character.

Usage: python3 -I tools/fonts.py FONTDIR
FONTDIR holds, from https://github.com/google/fonts (ofl/): ChakraPetch-SemiBold.ttf,
ChakraPetch-Bold.ttf, IBMPlexSansKR-Medium.ttf, IBMPlexSansKR-Bold.ttf and both OFL.txt files
(as chakrapetch_OFL.txt and ibmplexsanskr_OFL.txt; other files are found by their names).

IBM Plex keeps "Plex" as a Reserved Font Name under the OFL, and a subset is a modified version,
so its subset is renamed "BM Sans KR" (build.js renames the family in the app's page to match).
"""
import os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
SRC = os.path.join(APP, '..', 'brickmaster', 'src')
OUT = os.path.join(APP, 'fonts')

def game_text():
    chars = set(chr(c) for c in range(0x20, 0x7f))  # all of printable ASCII
    files = [os.path.join(SRC, 'shell.html')] + [os.path.join(SRC, 'js', f) for f in sorted(os.listdir(os.path.join(SRC, 'js'))) if f.endswith('.js')]
    for f in files:
        chars |= set(open(f, encoding='utf-8').read())
    extra = '·•…→←↑↓×÷±★☆♥♪♫✓✕✦◆●○■□▲▼–—‘’“”「」『』〈〉《》【】％：；！？，。'
    chars |= set(extra)
    return ''.join(sorted(c for c in chars if c >= ' '))

def find(d, name):
    for f in os.listdir(d):
        if f.endswith(name): return os.path.join(d, f)
    raise SystemExit('missing ' + name + ' in ' + d)

def rename(font, family, style):
    full = family + ' ' + style if style != 'Regular' else family
    ps = re.sub(r'[^A-Za-z0-9-]', '', family.replace(' ', '')) + '-' + style.replace(' ', '')
    names = font['name']
    for rec in list(names.names):
        if rec.nameID in (1, 16): rec.string = family
        elif rec.nameID in (4,): rec.string = full
        elif rec.nameID in (3,): rec.string = ps + ';subset'
        elif rec.nameID in (6,): rec.string = ps
        elif rec.nameID in (2, 17): rec.string = style

def make(src, out, text, family=None, style=None):
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.name_languages = ['*']
    opts.notdef_outline = True
    font = subset.load_font(src, opts)
    s = subset.Subsetter(opts)
    s.populate(text=text)
    s.subset(font)
    if family: rename(font, family, style)
    subset.save_font(font, out, opts)
    print(os.path.basename(out), os.path.getsize(out), 'bytes')

def main():
    d = sys.argv[1]
    os.makedirs(OUT, exist_ok=True)
    text = game_text()
    print(len(text), 'characters')
    make(find(d, 'ChakraPetch-SemiBold.ttf'), os.path.join(OUT, 'chakra-600.woff2'), text)
    make(find(d, 'ChakraPetch-Bold.ttf'), os.path.join(OUT, 'chakra-700.woff2'), text)
    make(find(d, 'IBMPlexSansKR-Medium.ttf'), os.path.join(OUT, 'bmsans-500.woff2'), text, 'BM Sans KR', 'Medium')
    make(find(d, 'IBMPlexSansKR-Bold.ttf'), os.path.join(OUT, 'bmsans-700.woff2'), text, 'BM Sans KR', 'Bold')
    lic = ('Fonts bundled with the Brickmaster app (subsets, see tools/fonts.py)\n\n'
           '- chakra-600.woff2, chakra-700.woff2: Chakra Petch SemiBold and Bold\n'
           '- bmsans-500.woff2, bmsans-700.woff2: IBM Plex Sans KR Medium and Bold, renamed "BM Sans KR"\n'
           '  because "Plex" is a Reserved Font Name\n\n'
           'Both are licensed under the SIL Open Font License, Version 1.1:\n\n'
           '==== Chakra Petch ====\n' + open(find(d, 'chakrapetch_OFL.txt'), encoding='utf-8').read() +
           '\n\n==== IBM Plex Sans KR ====\n' + open(find(d, 'ibmplexsanskr_OFL.txt'), encoding='utf-8').read())
    open(os.path.join(OUT, 'LICENSE.txt'), 'w', encoding='utf-8').write(lic)

main()
