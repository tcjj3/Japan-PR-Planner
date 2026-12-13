"""Prepare an EF handoff spec and verified non-secret source attachments, never submit."""
import argparse, hashlib, json, pathlib, re, subprocess
from datetime import date
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--out",required=True,type=pathlib.Path)
p.add_argument("--commit",required=True)
p.add_argument("--day",required=True)
for k in ("runtime-id","task-id","work-unit-id","attempt-id","worker"):p.add_argument("--"+k,required=True)
p.add_argument("--generation",required=True,type=int)
a=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
def git(*args):return subprocess.check_output(["git","-C",str(root),*args])
def sha(b):return hashlib.sha256(b).hexdigest()
if not re.fullmatch(r"[a-f0-9]{40}",a.commit) or git("rev-parse",a.commit+"^{commit}").decode().strip()!=a.commit:raise SystemExit("Exact available commit required")
if date.fromisoformat(a.day).isoformat()!=a.day or a.generation<1:raise SystemExit("Invalid date or generation")
for x in (a.runtime_id,a.task_id,a.work_unit_id,a.attempt_id,a.worker):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,191}",x):raise SystemExit("Invalid identity")
bundle=git("archive","--format=tar.gz",a.commit,"src","scripts","data","package.json")
runner=git("show",a.commit+":integrations/ef-research-worker.py")
if max(len(bundle),len(runner))>2*1024*1024:raise SystemExit("EF per-attachment limit exceeded")
a.out.mkdir(parents=True,exist_ok=False)
files={"research-source.tar.gz":bundle,"ef-research-worker.py":runner}
for name,b in files.items():(a.out/name).write_bytes(b)
spec={"schema":"oer-ef-handoff/0.1","runtime_id":a.runtime_id,"canonical_generation":a.generation,"task_id":a.task_id,"work_unit_id":a.work_unit_id,"attempt_id":a.attempt_id,"worker":a.worker,"source_commit":a.commit,"command":["python3","ef-research-worker.py",a.commit,a.day,sha(bundle)],"timeout_seconds":1800,"attachments":[{"path":name,"sha256":sha(b)} for name,b in files.items()],"return_artifacts":[{"artifact_id":"research-memory","path":"research-memory"}]}
(a.out/"handoff.json").write_text(json.dumps(spec,indent=2)+"\n")
print(json.dumps({"prepared":str(a.out),"source_commit":a.commit,"submission":"not_submitted"}))
