from pathlib import Path
import pymupdf as m
for p in [*Path('data/타입별 도면 (구)').glob('*.pdf'),*Path('data/타입별 도면').glob('*.pdf'),*Path('data/단지 자료').rglob('*.pdf')]:
    d=m.open(p)
    print(p.name, len(d), [len(pg.get_text()) for pg in list(d)[:4]],int(d[0].rect.width),int(d[0].rect.height),d[0].rotation)
    if 'recruitment' in p.name or '검토' in p.name:
        for i,page in enumerate(d):
            t=page.get_text()
            if '검토' in p.name:print(t[:350])
            for l in t.splitlines():
                if any(w in l for w in ('안목','발코니 면적','발코니면적','벽체의','외벽의','바닥면적','산출기준','면적 산정','면적산정','1.5m', '벽체중심')):print(i+1,l[:155])

