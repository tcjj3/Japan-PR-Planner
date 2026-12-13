"""Build deterministic offline archive and verify exact payload against source audit."""
import hashlib,json,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'release-output'
PAGES=['index.html','optimizer.html','decision.html','timeline.html','compare.html','evidence.html']
def sha(data):return hashlib.sha256(data).hexdigest()
def main():
    pkg=json.loads((ROOT/'package.json').read_text(encoding='utf-8'))
    version=pkg['version']
    audit_bytes=(OUT/'audit.json').read_bytes()
    audit=json.loads(audit_bytes)
    if audit['version']!=version or audit['status']!='stable_software':
        raise ValueError('Version/status mismatch')
    source_map={p:p for p in PAGES}
    source_map['README.md']='docs/RELEASE.md'
    payload={}
    for dest,src in source_map.items():
        data=(ROOT/src).read_bytes()
        if sha(data)!=audit['sha256'][src]:
            raise ValueError('Source audit mismatch: '+src)
        payload[dest]=data
    payload['audit.json']=audit_bytes
    sums=''.join(f'{sha(payload[p])}  {p}\n' for p in sorted(payload))
    payload['SHA256SUMS']=sums.encode('utf-8')
    archive=OUT/f'Japan-PR-Planner-{version}-offline.zip'
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for p in sorted(payload):
            info=zipfile.ZipInfo(p,date_time=(2026,12,13,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED
            info.create_system=3
            info.external_attr=0o100644<<16
            z.writestr(info,payload[p],compresslevel=9)
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None or sorted(z.namelist())!=sorted(payload):
            raise ValueError('Archive member mismatch')
        for p,data in payload.items():
            if z.read(p)!=data:raise ValueError('Archive content mismatch: '+p)
    (OUT/'SHA256SUMS').write_text(f'{sha(archive.read_bytes())}  {archive.name}\n{sha(audit_bytes)}  audit.json\n',encoding='utf-8')
    print(json.dumps({'version':version,'archive':archive.name,'members':len(payload),'sha256':sha(archive.read_bytes()),'verified':True}))
if __name__=='__main__':main()
