"""Execute the pinned public research source package in an EF isolated workdir."""
import sys, tarfile, pathlib, hashlib, subprocess, json, re
from datetime import date
root=pathlib.Path.cwd()
if len(sys.argv)!=4: raise SystemExit("Usage: ef-research-worker.py COMMIT DATE SHA256")
commit,day,expected=sys.argv[1:]
if not re.fullmatch(r"[a-f0-9]{40}",commit) or date.fromisoformat(day).isoformat()!=day: raise SystemExit("Bad source or date")
bundle=root/"research-source.tar.gz"
if hashlib.sha256(bundle.read_bytes()).hexdigest()!=expected: raise SystemExit("Source package mismatch")
source=root/"source";source.mkdir()
with tarfile.open(bundle,"r:gz") as t:
    members=t.getmembers()
    if len(members)>2000 or sum(m.size for m in members)>32*1024*1024:raise SystemExit("Archive too large")
    for m in members:
        p=pathlib.PurePosixPath(m.name)
        if p.is_absolute() or ".." in p.parts or not (m.isdir() or m.isfile()):raise SystemExit("Unsafe archive member")
        dest=source.joinpath(*p.parts)
        if m.isdir():dest.mkdir(parents=True,exist_ok=True)
        else:
            dest.parent.mkdir(parents=True,exist_ok=True)
            with dest.open("xb") as f:f.write(t.extractfile(m).read())
out=root/"research-memory";out.mkdir()
def call(*args):
    return subprocess.check_output(["node","scripts/research-archive.js",*map(str,args)],cwd=source,text=True)
call("prepare",out/"run",day)
manifest=json.loads(call("store",out/"cas",out/"run",commit))
(out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
call("verify",out/"cas",manifest["id"])
print(json.dumps({"research_run_id":manifest["id"],"source_commit":commit,"publication":"not_applied"}))
