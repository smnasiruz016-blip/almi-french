# RR-483 · second ear: re-hear the clips the base (greedy) ear failed, with faster-whisper small (beam 5), offline (CPU, model
# already on this computer). Writes scripts/rr483/_work/rehear.part{K}.json; merge with merge_rehear.mjs.
#   python -I scripts/rr483/rehear_small.py scripts/rr483/_work/jobs.json K N <clipId> [<clipId> ...]
import json, os, sys
os.environ.setdefault("HF_HUB_OFFLINE", "1")
from faster_whisper import WhisperModel

jobs = json.load(open(sys.argv[1], encoding="utf-8"))
k, n = int(sys.argv[2]), int(sys.argv[3])
want = sys.argv[4:]
part = os.path.join("scripts", "rr483", "_work", f"rehear.part{k}.json")
out = json.load(open(part, encoding="utf-8")) if os.path.exists(part) else {"model": "faster-whisper small (beam 5)", "clips": {}}
model = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True)
files = {j["key"]: j["file"] for j in jobs}
for i, cid in enumerate(want):
    if i % n != k or cid in out["clips"]:
        continue
    segs, _ = model.transcribe(files[cid], language="fr", beam_size=5, vad_filter=False)
    out["clips"][cid] = " ".join(s.text.strip() for s in segs)
    json.dump(out, open(part, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"  heard {cid}", flush=True)
print(f"rehear {k}/{n}: {len(out['clips'])} clips")
