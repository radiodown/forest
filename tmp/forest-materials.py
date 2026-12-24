import re,requests,pymupdf as pdf
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
urls=list(dict.fromkeys(re.findall(r'https://unjeong-iparkcity.com/images/materials_[^"]+',Path('tmp/forest-types.html').read_text(encoding='utf8'))))
folder=Path('data/타입별 마감재 리스트')
folder.mkdir(exist_ok=True)
def fetch(url):
 t=url.split('_')[-1].split('.')[0].replace('192197-P','192-P, 197-P')
 f=folder/(t+' 마감재 리스트.pdf')
 if not f.exists():
  import subprocess; r=requests.Response(); r.status_code=200; r._content=subprocess.check_output(["curl.exe","-fsSL","--retry","2",url])
  r.raise_for_status()
  assert r.content.startswith(b'%PDF') and b'%%EOF' in r.content[-1024:]
  f.write_bytes(r.content)
 return f
with ThreadPoolExecutor(4) as pool:
 for task in [pool.submit(fetch,url) for url in urls]:
  try:
   f=task.result()
   with pdf.open(f) as d:
    print(f.name,len(d),f.stat().st_size,d.is_repaired)
    for p in d: p.get_pixmap(matrix=pdf.Matrix(.1,.1))
  except Exception as e: print(str(e))

