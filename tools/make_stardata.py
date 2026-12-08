#!/usr/bin/env python3
"""js/stardata.js 만들기: 진짜 별 목록을 작게 줄여서 게임에 넣는다.

원본: d3-celestial (https://github.com/ofrohn/d3-celestial, BSD 3-Clause, Olaf Frohn)의 data 폴더
  stars.6.json (XHIP 히파르코스 목록, 6등급까지) · starnames.json · constellations.json ·
  constellations.lines.json · asterisms.json
쓰는 법: python3 tools/make_stardata.py <위 파일들이 있는 폴더> > js/stardata.js
"""
import json, sys, os

src = sys.argv[1]
load = lambda f: json.load(open(os.path.join(src, f), encoding='utf-8'))
B36 = '0123456789abcdefghijklmnopqrstuvwxyz'
MAG_LIMIT = 5.5      # 이보다 어두운 별은 뺀다
NAME_LIMIT = 2.6     # 이름표를 붙일 별 밝기
SOUTH_LIMIT = -52    # 서울(북위 37.5°)에서 안 보이는 남쪽 별 이름은 뺀다


def b36(n, width):
    s = ''
    for _ in range(width):
        s = B36[n % 36] + s
        n //= 36
    return s


def pt(ra, dec):
    """적경(도)·적위(도) → 0.01° 단위 6글자"""
    return b36(round((ra % 360) * 100) % 36000, 3) + b36(round((dec + 90) * 100), 3)


stars = [s for s in load('stars.6.json')['features'] if s['properties']['mag'] <= MAG_LIMIT]
stars.sort(key=lambda s: s['properties']['mag'])
out = []
for s in stars:
    ra, dec = s['geometry']['coordinates']
    mag = s['properties']['mag']
    try:
        bv = float(s['properties']['bv'])
    except (TypeError, ValueError):
        bv = 0.6
    out.append(pt(ra, dec) + B36[max(0, min(35, round((mag + 1.5) / 0.2)))] + B36[max(0, min(35, round((bv + 0.4) / 0.1)))])

# 밝은 별 이름
names = load('starnames.json')
KO_FIX = {'Polaris': '북극성', 'Vega': '베가(직녀성)', 'Altair': '알타이르(견우성)', 'Arcturus': '아크투루스', 'Alioth': '알리오트', 'Scheat': '셰아트', 'Shedar': '셰다르', 'Alcyone': '플레이아데스(좀생이별)'}
EXTRA = {'Albireo', 'Alcyone', 'Thuban'}
SKIP = {'Navi'}  # 공식 이름이 아닌 별명
star_names = []
for s in load('stars.6.json')['features']:
    n = names.get(str(s['id']))
    if not n or not n.get('name') or n['name'] in SKIP:
        continue
    mag = s['properties']['mag']
    ra, dec = s['geometry']['coordinates']
    if dec < SOUTH_LIMIT or (mag > NAME_LIMIT and n['name'] not in EXTRA):
        continue
    ko = KO_FIX.get(n['name']) or n.get('ko')
    if not ko:
        continue
    star_names.append([round(ra % 360, 2), round(dec, 2), mag, ko])
star_names.sort(key=lambda r: r[2])

# 별자리 이름(한국어)과 선
KO_CONST = {'Cyg': '백조자리', 'Her': '헤르쿨레스자리', 'Vul': '여우자리'}
cons = {}
for f in load('constellations.json')['features']:
    if f['id'] in cons:
        continue  # 뱀자리는 머리·꼬리 둘로 나뉘어 있어서 첫 번째 이름표만 쓴다
    ra, dec = f['geometry']['coordinates']
    cons[f['id']] = {'n': KO_CONST.get(f['id'], f['properties']['ko']), 'r': int(f['properties']['rank']), 'p': [round(ra % 360, 1), round(dec, 1)], 'l': []}
for f in load('constellations.lines.json')['features']:
    for line in f['geometry']['coordinates']:
        cons[f['id']]['l'].append(''.join(pt(ra, dec) for ra, dec in line))

ast_src = {f['id']: f for f in load('asterisms.json')['features']}
ASTER = [
    ('BigDipper', '북두칠성', ast_src['BigDipper']['geometry']['coordinates']),
    ('SummerTriangle', '여름의 대삼각형', ast_src['SummerTriangle']['geometry']['coordinates']),
    ('WinterTriangle', '겨울의 대삼각형', ast_src['WinterTriangle']['geometry']['coordinates']),
    ('AutumnSquare', '가을의 대사각형', ast_src['PegasusSquare']['geometry']['coordinates']),
]
gd = ast_src['GreatDiamond']['geometry']['coordinates'][0]  # 아크투루스·스피카·데네볼라·(콜 카롤리)
ASTER.append(('SpringTriangle', '봄의 대삼각형', [[gd[0], gd[1], gd[2], gd[0]]]))
asters = {k: {'n': n, 'l': [''.join(pt(ra, dec) for ra, dec in line) for line in lines]} for k, n, lines in ASTER}

w = sys.stdout.write
w('// 진짜 밤하늘 자료 (tools/make_stardata.py가 만든 파일, 손으로 고치지 않기)\n')
w('// 출처: d3-celestial (https://github.com/ofrohn/d3-celestial) © 2015 Olaf Frohn, BSD 3-Clause. 별은 XHIP(히파르코스) 목록.\n')
w(f'// 별 {len(out)}개({MAG_LIMIT}등급까지, 밝은 순서). 별 하나 = 8글자: 적경 3 · 적위 3 (36진수, 0.01° 단위) · 밝기 1 · 색 1\n')
w("export const STAR_DATA = '" + ''.join(out) + "';\n")
w('// 밝은 별 이름: [적경°, 적위°, 등급, 이름]\n')
w('export const STAR_NAMES = ' + json.dumps(star_names, ensure_ascii=False, separators=(',', ':')) + ';\n')
w('// 별자리 88개: n 이름 · r 눈에 띄는 정도(1이 가장 큼) · p 이름표 자리[적경°, 적위°] · l 선(점 하나 = 6글자)\n')
w('export const CONSTELLATIONS = ' + json.dumps(cons, ensure_ascii=False, separators=(',', ':')) + ';\n')
w('// 별자리는 아니지만 찾기 쉬운 별 무리\n')
w('export const ASTERISMS = ' + json.dumps(asters, ensure_ascii=False, separators=(',', ':')) + ';\n')
