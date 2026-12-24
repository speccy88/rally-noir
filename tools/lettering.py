"""Optional rebuild of Rally Noir's 7-row display lettering. Requires fontTools."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from pathlib import Path
alphabet = """A 0e1111111f1111
B 1e11111e11111e
C 0f10101010100f
D 1e11111111111e
E 1f10101e10101f
F 1f10101e101010
G 0f10101311110f
H 1111111f111111
I 1f04040404041f
J 0702020202120c
K 11121418141211
L 1010101010101f
M 111b1515111111
N 11191915131311
O 0e11111111110e
P 1e11111e101010
Q 0e11111115120d
R 1e11111e141211
S 0f10100e01011e
T 1f040404040404
U 1111111111110e
V 111111110a0a04
W 1111111515150a
X 11110a040a1111
Y 11110a04040404
Z 1f01020408101f
0 0e11131519110e
1 040c040404040e
2 1e01010e10101f
3 1e01010e01011e
4 02060a121f0202
5 1f10101e01011e
6 0e10101e11110e
7 1f010202040808
8 0e11110e11110e
9 0e11110f01010e
- 0000001f000000
+ 0004041f040400
. 00000000000606
: 00060600060600
/ 01010204081010
’ 06060400000000
! 04040404040004
% 18190204081303
$ 040f140e051e04
# 0a0a1f0a1f0a0a
· 00000006060000
, 00000000000604
( 02040808080402
) 08040202020408"""
rows=dict(x.split() for x in alphabet.splitlines())
rows.update({' ':'00',"'":rows['’']})
for a,l in [('02','É'),('08','ÀÈÙ'),('0a','ÄËÏÖÜ'),('04','ÂÊÎÔÛ')]:
 import unicodedata
 for x in l:
  rows[x]=a+('04' if x=='É' or x in 'ÀÈÙ' else '0a' if x in 'ÂÊÎÔÛ' else '00')+rows[unicodedata.normalize('NFD',x)[0]]
rows['Ç']=rows['C']+'04'
f=FontBuilder(1000,isTTF=True)
cmap={ord(ch):'u%04x'%ord(ch) for ch in rows}
order=['.notdef']+list(cmap.values())
f.setupGlyphOrder(order);f.setupCharacterMap(cmap)
g={'.notdef':TTGlyphPen(None).glyph()};m={'.notdef':(610,0)}
for ch,data in rows.items():
 p=TTGlyphPen(None)
 bitmap=bytes.fromhex(data)
 # Merge adjacent pixels of each scan line. The extra weight is horizontal.
 left=1000
 for r,b in enumerate(bitmap):
  y=(len(bitmap)-r-1-(ch=='Ç'))*104
  col=0
  while col<5:
   if not (b&(16>>col)):col+=1;continue
   x=col*95
   while col<5 and b&(16>>col):col+=1
   right=col*95+30
   left=min(left,x)
   p.moveTo((x,y));p.lineTo((x,y+104));p.lineTo((right,y+104));p.lineTo((right,y));p.closePath()
 name=cmap[ord(ch)];g[name]=p.glyph();m[name]=(330 if ch in " '’.,:·" else 602,0 if ch in " '’.,:·" else left)
f.setupGlyf(g);f.setupHorizontalMetrics(m);f.setupHorizontalHeader(ascent=935,descent=-140)
f.setupNameTable({'familyName':'Rally Sept','styleName':'Regular','uniqueFontIdentifier':'RallySept01','fullName':'Rally Sept','psName':'RallySept'})
f.setupOS2(sTypoAscender=935,sTypoDescender=-140,usWinAscent=936,usWinDescent=140)
f.setupPost();f.font.flavor='woff';f.save(str(Path(__file__).resolve().parents[1]/'assets'/'rally.woff'))
