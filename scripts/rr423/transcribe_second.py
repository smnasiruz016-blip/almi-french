# RR-423 G5 · the listen check's SECOND ear, only for clips the first ear (faster-whisper small) did not pass: offline faster-whisper
# "medium" (already on this computer, CPU, no network), French, and condition_on_previous_text=False, so a sentence the clip says
# twice on purpose (a phone number repeated back) is not merged into one. Writes scripts/rr423/transcripts2.json { model, clips }.
# A clip passes the listen check when either ear hears it (src/lib/rr423/listen-check.ts judges both); a cut-off clip fails both.
#   python -I scripts/rr423/transcribe_second.py scripts/rr423/_work/jobs.json ID [ID ...]
import json, os, sys
os.environ.setdefault("HF_HUB_OFFLINE", "1")
from faster_whisper import WhisperModel

OUT = os.path.join("scripts", "rr423", "transcripts2.json")

def main():
    jobs = {j["key"]: j for j in json.load(open(sys.argv[1], encoding="utf-8"))}
    ids = sys.argv[2:]
    out = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {"model": "faster-whisper medium (condition_on_previous_text=False)", "clips": {}}
    model = WhisperModel("medium", device="cpu", compute_type="int8", cpu_threads=8, local_files_only=True)
    for i in ids:
        segs, _ = model.transcribe(jobs[i]["file"], language="fr", beam_size=5, vad_filter=False, condition_on_previous_text=False)
        out["clips"][i] = " ".join(s.text.strip() for s in segs)
        json.dump(out, open(OUT, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(f"  heard {i}", flush=True)
    out["clips"] = dict(sorted(out["clips"].items()))
    json.dump(out, open(OUT, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"second ear: {len(ids)} clips")

main()
