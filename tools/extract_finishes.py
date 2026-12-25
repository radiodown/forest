"""Export the standard finishes and explicitly listed alternatives."""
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

# Keep full-size photographs separate from the 384 × 160 finish chips.
# The 99 door photo repeats the 84A picture. The 99 skirting row has the
# correct labelled YQ4801-L8 scan. Values are unit, page and photo top.
films = {
    'YQ2906-G3': ('63', 2, 633),
    'P1MK5T': ('84A', 2, 633),
    'YQ4801-L8': ('99', 9, 365),
}

# The sheet shows narrow previews, sometimes including grout or a printed
# label. Select a single face in the original image, using fractional bounds.
# Turn tall scans so the long edge follows the horizontal texture axis.
panels = {
    'IR ESTONA BIANCO': ('84A', 6, 391, (.34, .02, .66, .98)),
    'IR PALCO WHITE': ('63', 6, 652),
    'IR SAND IVORY': ('84A', 6, 652),
    'EL 36LG': ('84A', 7, 354, (.04, .04, .96, .77)),
    'EL 7036': ('84A', 7, 499, (.04, .04, .96, .77)),
    'IR FAMIA WH': ('99', 7, 415, (.34, .02, .66, .48)),
    'IR BAMBOO IV': ('99', 7, 548, (.35, .02, .65, .48)),
    'BIANCO LASA': ('63', 6, 519),
    'MAXFINE LAVICA PEARL': ('84A', 6, 519),
    'UNIQUE TRAVERTINE MINIMAL WHITE': ('99', 6, 585),
    'LAMINAM CALCE BIANCO': ('84A', 7, 164),
    'ALASKA WHITE': ('99', 7, 231),
    'SLATE ALASKA': ('152-P', 6, 566),
    'PN54001PUK': ('84A', 4, 99),
    'PN2003PUK': ('99', 4, 34),
    'A35-328': ('84A', 3, 567),
    # The 113 vanity has its own photo. Leave the common entry chip intact.
    '지정 천연석': ('113', 7, 295),
}


def panel_sheet():
    columns, w, h = 4, 640, 320
    rows = (len(panels)+columns-1)//columns
    with pdf.open() as sheet:
        target = sheet.new_page(width=columns*w, height=rows*h)
        for i, (code, spec) in enumerate(panels.items()):
            unit, page, top, *bounds = spec
            with pdf.open(SOURCE / f'{unit} 마감재 리스트.pdf') as doc:
                source = doc[page-1]
                assert code.replace(' ', '') in ''.join(source.get_text().split()), code
                image, = [im for im in source.get_image_info(xrefs=True)
                          if abs(im['bbox'][1]-top) < 2 and im['width'] >= 370]
                data = doc.extract_image(image['xref'])
            width, height = data['width'], data['height']
            left, upper, right, bottom = bounds[0] if bounds else (.025, .025, .975, .975)
            clip = pdf.Rect(left*width, upper*height, right*width, bottom*height)
            x, y = i % columns*w, i // columns*h
            with pdf.open() as scan:
                scan.new_page(width=width, height=height).insert_image(
                    pdf.Rect(0, 0, width, height), stream=data['image'])
                target.show_pdf_page(pdf.Rect(x, y, x+w, y+h), scan, 0, clip=clip,
                                     rotate=90 if clip.height > clip.width else 0,
                                     keep_proportion=False)
        target.get_pixmap().save(TARGET / 'panels.jpg', jpg_quality=96)
    return dict(columns=columns, rows=rows, width=columns*w, height=rows*h, codes=list(panels))


def detail_sheet(name, sources, columns, w, h, film=False):
    rows = (len(sources)+columns-1)//columns
    sheet = pdf.open()
    target = sheet.new_page(width=columns*w, height=rows*h)
    for i, (code, (unit, page, top)) in enumerate(sources.items()):
        with pdf.open(SOURCE / f'{unit} 마감재 리스트.pdf') as doc:
            source = doc[page-1]
            # One photo in the 63 schedule extends above its row.
            row_top = 299 if code == '4250-1' else top
            text = source.get_text(clip=pdf.Rect(42, row_top+2, 550, row_top+65))
            assert code in ''.join(text.split()), (code, text)
            image, = [im for im in source.get_image_info(xrefs=True)
                      if abs(im['bbox'][1]-top) < 2 and im['width'] >= 500]
            data = doc.extract_image(image['xref'])
        width, height = data['width'], data['height']
        x, y = (i%columns)*w, (i//columns)*h
        # Ignore printed product numbers near the bottom of each scan.
        if film:
            clip = pdf.Rect(.03*width, .08*height, .97*width, .08*height+.94*width*w/h)
            assert clip.y1 < .68*height
        else:
            side = min(.94*width, .85*height)
            left = (width-side)/2
            clip = pdf.Rect(left, .035*height, left+side, .035*height+side)
        with pdf.open() as scan:
            scan.new_page(width=width, height=height).insert_image(
                pdf.Rect(0, 0, width, height), stream=data['image'])
            target.show_pdf_page(pdf.Rect(x, y, x+w, y+h), scan, 0, clip=clip, rotate=90 if film else 0)
    target.get_pixmap().save(TARGET / f'{name}.jpg', jpg_quality=95)
    sheet.close()
    return dict(columns=columns, rows=rows, width=columns*w, height=rows*h, codes=list(sources))


def floor_sheet():
    # The PDF shows only the part inside its narrow table column. Use the
    # embedded photographs to retain long grain and complete tile faces.
    boards = {
        '강마루 63': ('63', 9, 98), '강마루 74': ('74', 9, 98),
        '강마루 84': ('84A', 9, 98), '강마루 99': ('99', 9, 97),
        '광폭 강마루 63': ('63', 9, 166), '광폭 강마루 84': ('84A', 9, 166),
        '광폭 강마루 99': ('99', 9, 164),
        '미스티 그레이': (None, 42, 539), '켄챠 그레이': (None, 42, 603),
    }
    # Each tile strip holds four square faces. Avoid photographed joints,
    # edge arrows and page margins. NDD8454 is one continuous sample.
    tiles = {
        'IR BOLD WHITE': ('63', 6, 317, (5, 4)),
        'IR VILLY WHITE': ('84A', 6, 311, (4, 3)),
        'IR CROBA WHITE': ('99', 6, 383, (7, 4)),
        'IR SPO WHITE': ('84A', 7, 268, (2, 2)),
        'NDD8454': ('84A', 7, 567, None),
    }
    codes = [*boards, *tiles]
    columns, rows, side = 2, (len(codes)+1)//2, 224
    w = 4*side
    with pdf.open() as sheet:
        target = sheet.new_page(width=columns*w, height=rows*side)
        for i, code in enumerate(codes):
            unit, page, top, *layout = boards.get(code) or tiles[code]
            path = (SOURCE / f'{unit} 마감재 리스트.pdf' if unit else
                    ROOT / 'data' / '옵션 자료' / '옵션 카달로그.pdf')
            with pdf.open(path) as doc:
                pg = doc[page-1]
                label = code.split('강마루')[0]+'강마루' if '강마루' in code else code
                assert label in ' '.join(pg.get_text().split()), code
                im, = [m for m in pg.get_image_info(xrefs=True)
                       if abs(m['bbox'][1]-top)<2 and m['bbox'][0]>300 and m['width']>=290]
                image = doc.extract_image(im['xref'])
            width, height = image['width'], image['height']
            x, y = i%columns*w, i//columns*side
            with pdf.open() as source:
                source.new_page(width=width, height=height).insert_image(
                    pdf.Rect(0, 0, width, height), stream=image['image'])
                if not layout:
                    target.show_pdf_page(pdf.Rect(x,y,x+w,y+side), source, 0, keep_proportion=False)
                    continue
                for j in range(4):
                    if layout[0]:
                        nx, ny = layout[0]
                        a, b = width/nx, height/ny
                        left, upper = (j%2)*a, (j//2)*b
                        clip = pdf.Rect(left+.05*a, upper+.05*b, left+.95*a, upper+.95*b)
                    else:
                        left = (width-height)*j/3
                        clip = pdf.Rect(left+6, 6, left+height-6, height-6)
                    px = x+j*side
                    target.show_pdf_page(pdf.Rect(px,y,px+side,y+side),source,0,
                                         clip=clip,keep_proportion=False)
        target.get_pixmap().save(TARGET / 'flooring.jpg', jpg_quality=96)
    return dict(columns=columns, rows=rows, width=columns*w, height=rows*side, codes=codes)


def details():
    papers = {}
    for unit, tops in [('63', [98, 165, 232, 265, 366]),
                       ('84A', [98, 165, 232, 299, 366]), ('99', [97, 164, 231, 298, 365])]:
        for code, top in zip(pages[unit][8], tops):
            if code:
                papers[code] = (unit, 8, top)
    metadata = {
        'films': detail_sheet('door-films', films, 3, 640, 1408, film=True),
        'papers': detail_sheet('wallpapers', papers, 4, 512, 512),
        'floors': floor_sheet(),
        'panels': panel_sheet(),
    }
    (TARGET / 'finishDetails.json').write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


def render():
    cells = {}
    columns, w, h = 4, 384, 160
    count = sum(bool(code) for group in pages.values() for codes in group.values() for code in codes)
    count += sum(len(items) for group in options.values() for items in group.values())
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
    assert len(cells) == count
    atlas.get_pixmap().save(TARGET / 'finishes.jpg', jpg_quality=93)
    metadata = dict(columns=columns, rows=rows, cells=cells)
    (TARGET / 'finishes.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    render()
    details()
