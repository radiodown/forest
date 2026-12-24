"""Export the standard finishes, explicitly listed alternatives and device fronts."""
import json
from pathlib import Path

import pymupdf as pdf

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data' / '타입별 마감재 리스트'
TARGET = ROOT / 'frontend' / 'src' / 'unit'

# Page number, then product numbers in table order. Skip optional finishes
# even when the option happens to have the same name as a standard product.
pages = {
    '63': {
        3: ['KWH203EMT'],
        6: [None]*3 + ['IR BOLD WHITE', None, None, None, 'ST-012', 'IR PALCO WHITE'],
        8: ['R82187-2', 'BC6322-2', '88263-6', '4250-1', '10362-3'],
        9: ['강마루 63', None, None, 'YQ2906-G3', None, None, 'YA541', 'HB0180'],
    },
    '74': {9: ['강마루 74']},
    '84A': {
        3: ['KAEL8-SR'],
        6: [None]*3 + ['IR VILLY WHITE', '지정 천연석', 'IR ESTONA BIANCO', None, 'LV562', 'IR SAND IVORY'],
        7: [None]*3 + ['IR SPO WHITE', 'EL 36LG', None, 'EL 7036', 'NDD8454'],
        8: [None, '360-2', '88244-6', 'C5200-1', '10348-7'],
        9: ['강마루 84', None, None, None, 'P1MK5T'],
    },
    '99': {
        3: ['NCAC1-SR', 'KAEA2-SR'],
        6: [None]*4 + ['IR CROBA WHITE'],
        7: [None]*5 + ['IR FAMIA WH', None, 'IR BAMBOO IV'],
        8: [None, '4240-3', '7085-18', '10450-5', 'BC6327-2'],
        9: ['강마루 99', None, None, None, 'YQ4801-L8'],
    },
    '152-P': {3: [None]*4 + ['멜라민 상부장', None, '멜라민 하부장']},
}


# One-based product rows (excluding section headings). These must carry an
# option note. Never infer an upgrade just from a matching product number.
options = {
    '63': {
        3: {7: 'A9YA3T', 8: '2470SCL'},
        4: {1: '지정 프로스트 유리'},
        6: {7: 'BIANCO LASA'},
        7: {1: 'LV563'},
        9: {2: '광폭 강마루 63'},
    },
    '84A': {
        3: {8: 'A35-328'},
        4: {1: 'PN54001PUK'},
        6: {7: 'MAXFINE LAVICA PEARL'},
        7: {2: 'LAMINAM CALCE BIANCO'},
        9: {2: '광폭 강마루 84'},
    },
    '99': {
        3: {7: 'YQ1807-J3', 8: 'SM1-TNG405', 10: '지정 브론즈 유리'},
        4: {1: 'PN2003PUK'},
        6: {8: 'UNIQUE TRAVERTINE MINIMAL WHITE'},
        7: {3: 'ALASKA WHITE'},
        9: {2: '광폭 강마루 99'},
    },
    '152-P': {3: {6: 'CLEAR REFLECTIVE GLASS'}, 6: {8: 'SLATE ALASKA'}},
}

# Page 12 of 84A. Keep the photographed face free of white margins.
# The viewer maps these cells to planes with the device's own aspect ratio.
devices = {
    'IHN-1300D': (400, 103, 432, 163),
    'IEM-501D': (389, 239, 442, 292),
    'ISS-501': (387.5, 305, 444, 362),
    'muPAD 10H': (382.5, 446, 449, 488),
}


def render():
    cells = {}
    columns, w, h = 4, 384, 160
    count = sum(bool(code) for group in pages.values() for codes in group.values() for code in codes)
    count += sum(len(items) for group in options.values() for items in group.values()) + len(devices)
    rows = (count + columns - 1) // columns
    sheet = pdf.open()
    atlas = sheet.new_page(width=w*columns, height=h*rows)
    def add(source, code, clip):
        assert code not in cells
        i = len(cells)
        x, y = i % columns*w, i // columns*h
        atlas.show_pdf_page(pdf.Rect(x, y, x+w, y+h), source.parent, source.number,
                            clip=clip, keep_proportion=False)
        pixels = source.get_pixmap(clip=clip).samples
        rgb = [round(sum(pixels[k::3])*3/len(pixels)) for k in range(3)]
        cells[code] = dict(index=i, color='#%02x%02x%02x' % tuple(rgb))

    for optional, groups in [(False, pages), (True, options)]:
        for unit, specs in groups.items():
            with pdf.open(SOURCE / f'{unit} 마감재 리스트.pdf') as doc:
                for page, codes in specs.items():
                    source = doc[page-1]
                    rules = sorted({round(r.y0, 1) for r in (d['rect'] for d in source.get_drawings())
                                    if 342 < r.x0 < 346 and 140 < r.width < 147})
                    bounds = [(a, b) for a, b in zip(rules, rules[1:]) if b-a > 55]
                    for number, code in (codes.items() if optional else enumerate(codes, 1)):
                        if not code:
                            continue
                        a, b = bounds[number-1]
                        row = ''.join(source.get_text(clip=pdf.Rect(42, a, 552, b)).split())
                        assert any(marker in row for marker in ('옵션', '유상', '광폭')) == optional, (code, row)
                        expected = code.replace(' ', '')
                        if '강마루' in code:
                            expected = expected.rstrip('0123456789')
                        elif code.startswith('멜라민'):
                            expected = '멜라민'
                        assert expected in row and ('광폭' in code) == ('광폭' in row), (code, row)
                        add(source, code, pdf.Rect(350, a+6, 481, b-6))
    with pdf.open(SOURCE / '84A 마감재 리스트.pdf') as doc:
        source = doc[11]
        for code, rect in devices.items():
            row = source.get_text(clip=pdf.Rect(42, rect[1], 552, rect[3]))
            assert code.replace(' ', '') in ''.join(row.split()), (code, row)
            add(source, code, pdf.Rect(rect))
    assert len(cells) == count
    atlas.get_pixmap().save(TARGET / 'finishes.jpg', jpg_quality=93)
    metadata = dict(columns=columns, rows=rows, cells=cells)
    (TARGET / 'finishes.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    render()
