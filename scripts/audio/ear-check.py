# EAR CHECK, sentence by sentence (offline, faster-whisper, French). Every piece rendered by render-edge.py is written down by the model and
# compared with the sentence of the pack. A clip passes only if EVERY word is there, in order, with no word more, AND the clip is as long as
# its pieces (a clip cut in the join fails here).
#
#   python scripts/audio/ear-check.py                    → scripts/teach/audio/ear-check.json
#   python scripts/audio/ear-check.py --red              self-test: every clip is compared with ANOTHER clip's sentence; all must fail
#   python scripts/audio/ear-check.py --rules            self-test of the compare rule below, without a model
#   --model small,medium,large-v3                        the first model hears everything, the next ones only what failed so far
#   --keep                                               do not hear again a clip that passed for this same file (never after render-edge.py --all)
#   --part 1/2 --part 2/2, then --merge                  hear the list in parts at the same time
#
# Compare rule (ours, stated once): capitals and punctuation do not count; a number in digits is the number in words; a letter is its name
# (B = bé). French writes many endings that nobody hears, so spellings with the SAME SOUND are the same: parle / parles / parlent, ami / amis /
# amie, parler / parlé / parlez, and the pairs in SAME below (a / à, ou / où, c'est / ses). What CAN be heard counts: le / les, petit / petite,
# pakistanais / pakistanaise, un / une. There is no "nearly right". What fails is judged by short-clips.py or rendered again, never waved through.
import argparse
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import unicodedata

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = pathlib.Path(__file__).resolve().parents[2]
ONES = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf".split()
TENS = "_ dix vingt trente quarante cinquante soixante soixante quatre-vingt quatre-vingt".split()
LETTERS = dict(zip("abcdefghijklmnopqrstuvwxyz", "a bé cé dé e effe gé ache i ji ka elle emme enne o pé cu erre esse té u vé doublevé ixe igrec zède".split()))
# one sound, two spellings, and the names of the course as the listener spells them
SAME = ["il ils île ile", "e euh heu", "elle elles", "a à as ah", "au aux oh eau o", "quand quant caen", "faim fin", "quart car", "noir noire noirs noires", "ou où", "est es", "et eh", "on ont", "son sont", "ces ses cé", "des dé", "tes té thé", "chez ché", "ce se", "sa ça", "la là", "mais mes_", "sans cent s'en", "vingt vingts vin", "sept cet cette set", "quel quelle quels quelles", "leur leurs", "tout tous",
        "peu peux peut", "veux veut", "dois doit", "fais fait", "prends prend", "suis suit", "vais vet_", "vas va", "bois boit", "lis lit", "sais sait", "mets met", "pars part par", "sors sort", "viens vient", "cher chère chers chères", "mère maire mer",
        "père paire", "nom non", "temps tant", "foie fois", "vert vers ver verre", "né née nés nées", "août aout out", "ayesha aïcha aisha aicha ayécha", "bilal billal", "hamza amza", "léa lea", "sara sarah", "sana sanah", "rubina roubina", "nadia nadya",
        "pendjabi punjabi panjabi penjabi", "ourdou urdu ourdoue", "halal hallal allal halale", "aïd aid eid", "moreau moro", "euro euros", "cricket criquet", "kilo kilos", "ok okay", "clef clé", "saint sein", "dix dis", "coup cou", "mur mûr", "sur sûr", "du dû",
        "monsieur m", "madame mme", "docteur dr", "karim carim", "lahore laore", "khan kahn", "zed zède", "champ chant"]
KEEP = set("fils mars bus plus dix six ours tennis os sens les des mes tes ses ces cent vent content souvent argent parent client accident patient différent comment vraiment moment appartement médicament mer cher hier hiver fer ver gaz riz nez chez assez".split())


def number(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        t, u = divmod(n, 10)
        if t in (7, 9):
            return TENS[t] + (" et " if n == 71 else "-") + ONES[10 + u]
        return TENS[t] + ("" if u == 0 else " et un" if u == 1 and t != 8 else "-" + ONES[u])
    if n < 1000:
        h, r = divmod(n, 100)
        return ("" if h == 1 else ONES[h] + " ") + "cent" + ("" if r == 0 else " " + number(r))
    if n < 10000:
        k, r = divmod(n, 1000)
        return ("" if k == 1 else ONES[k] + " ") + "mille" + ("" if r == 0 else " " + number(r))
    return " ".join(ONES[int(d)] for d in str(n))


def sound(w):
    """the spelling without the endings that nobody hears; every rule here is true for the sound, not only for the grammar"""
    w = w.replace("œ", "oe").replace("î", "i").replace("û", "u")
    if w in KEEP or len(w) <= 3:
        return w
    for end, to in (("aient", "ai"), ("aits", "ai"), ("ait", "ai"), ("ais", "ai"), ("ées", "é"), ("ée", "é"), ("és", "é"), ("er", "é"), ("ez", "é")):
        if w.endswith(end) and len(w) - len(end) >= 2:
            return w[: -len(end)] + to
    if w.endswith("ent") and not w.endswith("ment"):
        w = w[:-2]
    if w.endswith(("s", "x")):
        w = w[:-1]
    if re.search(r"[iu]e$", w) and not re.search(r"[gq]ue$", w):
        w = w[:-1]
    return w


CLASS = {}
for group in SAME:
    g = [sound(w) for w in group.split()]
    for w in g:
        CLASS[w] = g[0]


def words(s, digits="number", letters=False):
    """what is heard, as a list of sounds-alike classes"""
    s = unicodedata.normalize("NFC", s).replace("’", "'").replace("\u00a0", " ").replace("\u202f", " ")
    if letters:  # K, H, A, N → the listener writes KHAN
        s = re.sub(r"\b[A-Z]{2,}\b", lambda m: " ".join(m[0]), s)
        s = re.sub(r"\bdouble[ -]v[ée]?\b", "doublevé", re.sub(r"\bi[ -]grec\b", "igrec", s.lower()))
    if re.fullmatch(r"[A-Za-z][ .!?]*", s):  # one letter alone is its name: C is said like "ces", D like "des"
        s = LETTERS[s[0].lower()]
    s = s.lower().replace("week-end", "weekend").replace("d'œufs", "deux").replace("d'oeufs", "deux")  # "œufs" has no f: "pas d'œufs" and "pas deux" are one sound
    # a time in digits is read as it stands: 9h30 = neuf heures trente. "et demie" and "et quart" must be heard as words
    s = re.sub(r"\b(\d{1,2}) ?(?:h|:) ?(\d\d)\b", lambda m: f"{'une' if int(m[1]) == 1 else number(int(m[1]))} heures" + ("" if m[2] == "00" else " " + number(int(m[2]))), s)
    s = re.sub(r"\b1 ?h\b", "une heure", re.sub(r"\b(\d{1,2}) ?h\b", r"\1 heures", s))
    s = re.sub(r"\b1ers?\b", "premier", re.sub(r"\b1[eè]res?\b", "première", s))
    s = re.sub(r"\b(\d+)(?:e|è|ème|eme)\b", lambda m: {"2": "deuxième", "3": "troisième", "4": "quatrième", "5": "cinquième"}.get(m[1], m[0]), s)
    s = re.sub(r"(\d+) ?€", r"\1 euros", re.sub(r"(\d+) ?m²", r"\1 mètres carrés", re.sub(r"(\d+) ?kg\b", r"\1 kilos", s)))
    s = re.sub(r"(?<=\d)[ .](?=\d{3}\b)", "", s)
    s = re.sub(r"\d+", (lambda m: " " + number(int(m[0])) + " ") if digits == "number" else (lambda m: " " + " ".join(ONES[int(d)] for d in m[0]) + " ") if digits == "digits"
               else (lambda m: " " + ("zéro " if m[0][0] == "0" and len(m[0]) > 1 else "") + number(int(m[0])) + " "), s)
    out = []
    for w in re.findall(r"[a-zà-öø-ÿœ]+", s):
        w = sound(LETTERS.get(w, w) if letters and len(w) == 1 else w)
        out.append(CLASS.get(w, w))
    return out


def same(want, heard, voice=""):
    a = words(want)
    if a in (words(heard), words(heard, "digits"), words(heard, "pairs")) or words(want, letters=True) == words(heard, letters=True):
        return True
    # the same sounds with the word border elsewhere: l'ami → Lamy, l'ourdou → lourdou
    if len(a) <= 4 and "'" in want.replace("’", "'"):
        run = lambda w: "".join(w).replace("y", "i")
        if run(a) == run(words(heard)):
            return True
    # letters said one by one may be written as one word: K, H, A, N → KHAN
    if re.search(r"\b[A-Z][-,.] ?[A-Z]\b", want):
        raw = lambda s: re.sub(r"[^a-z]", "", s.lower())
        return raw(want) == raw(heard)
    return False


RULES = [  # want, heard, is it the same sound?
    ("Ils parlent français.", "Il parle français.", True), ("Tu parles ?", "Tu parles.", True), ("J'ai une amie.", "J'ai une ami", True), ("Vous parlez", "vous parler", True), ("Il est né", "Il est née", True), ("Où est-il ?", "Ou est il", True),
    ("Il est neuf heures trente.", "Il est 9h30.", True), ("Quatre-vingt-dix-sept.", "97", True), ("Quatre-vingts euros", "80 €", True), ("soixante et onze", "71", True), ("mille neuf cent quatre-vingt-quinze", "1995", True), ("Le premier mai", "Le 1er mai", True),
    ("zéro un, quatre-vingt-dix-neuf", "01 99", True), ("K, H, A, N.", "KHAN", True), ("K, H, A, N.", "K.H.A.N.", True), ("Ma sœur", "Ma soeur", True), ("vingt et un", "21", True), ("la faim", "la fin", True), ("le quart", "le car", True), ("l'ami, l'amie", "Lamy, lamy.", True), ("l'ourdou", "Lourdou.", True), ("le week-end", "Le weekend.", True), ("Je n'ai pas d'œufs.", "Je n'ai pas deux.", True), ("août", "Out.", True), ("il", "île.", True), ("E", "Euh.", True), ("O", "Au.", True), ("Le train part quand ?", "Le train par Caen.", True), ("O", "On.", False), ("quand", "Cool.", False), ("ces", "C.", True), ("des", "D.", True), ("chez", "Ché.", True), ("ces", "D.", False), ("mes", "M.", False), ("de", "D.", False), ("de", "2.", False), ("des", "C.", False), ("il", "elle", False), ("U", "Euh.", False), ("E", "Eh.", False),
    ("l'an", "Blanc.", False), ("l'âge", "plage", False), ("l'heure", "L'air.", False), ("noir, noire", "Noir.", False), ("l'œuf", "Less.", False), ("le jus", "Légit.", False), ("Je n'ai pas d'œufs.", "Je n'ai pas de", False), ("l'arabe", "Blahab.", False),
    ("Les enfants", "Le enfant", False), ("Il est petit.", "Il est petite.", False), ("Elle est pakistanaise.", "Elle est pakistanais.", False), ("un ami", "une amie", False), ("Il est neuf heures et demie.", "Il est 9h30.", False), ("J'ai faim", "J'ai fin de", False),
    ("Je suis fatigué", "Je suis", False), ("dix-sept", "dix-huit", False), ("quatre-vingt-un", "quatre-vingt-onze", False), ("Je vais à Lyon.", "Je vais à Lyon, merci.", False), ("le poisson", "le poison", False), ("Elle est française", "Elle est français", False), ("deux", "de", False), ("la viande", "la vie", False),
]


def duration(path):
    import imageio_ffmpeg
    r = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-i", str(path), "-f", "null", "-"], capture_output=True, text=True, creationflags=0x08000000 if sys.platform == "win32" else 0)
    h, mi, s = re.findall(r"time=(\d+):(\d+):(\d+\.\d+)", r.stderr)[-1]
    return int(h) * 3600 + int(mi) * 60 + float(s)


def sha(path):
    return hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()[:16]


def hear(model, paths, prompt, mute, frames, size=12, beam=5):
    """writes down many short clips together: the same model, prompt and search as one by one, only several clips at a time"""
    import ctranslate2
    import numpy as np
    from faster_whisper.audio import decode_audio, pad_or_trim
    from faster_whisper.tokenizer import Tokenizer
    tk = Tokenizer(model.hf_tokenizer, True, task="transcribe", language="fr")
    start = [tk.sot_prev, *tk.encode(" " + prompt.strip()), *tk.sot_sequence, tk.no_timestamps]
    for i in range(0, len(paths), size):
        part = paths[i:i + size]
        x = np.stack([pad_or_trim(model.feature_extractor(decode_audio(str(p)))[:, :frames], frames) for p in part]).astype(np.float32)
        enc = model.model.encode(ctranslate2.StorageView.from_array(np.ascontiguousarray(x)))
        for r in model.model.generate(enc, [start] * len(part), beam_size=beam, max_length=len(start) + 80, suppress_blank=True, suppress_tokens=mute):
            yield tk.decode([t for t in r.sequences_ids[0] if t < tk.eot]).strip()


def main():
    ap = argparse.ArgumentParser()
    A = ROOT / "scripts/teach/audio"
    ap.add_argument("--jobs", default=str(A / "jobs.json"))
    ap.add_argument("--renders", default=str(A / "renders.json"))
    ap.add_argument("--report", default=str(A / "ear-check.json"))
    ap.add_argument("--out-dir", default=str(ROOT / "public/teach/audio"))
    ap.add_argument("--model", default="small@6,medium@6,medium,medium#,large-v3#,large-v3")
    ap.add_argument("--red", action="store_true")
    ap.add_argument("--rules", action="store_true")
    ap.add_argument("--keep", action="store_true")
    ap.add_argument("--part", default="1/1")
    ap.add_argument("--merge", action="store_true")
    ap.add_argument("--threads", type=int, default=6)
    a = ap.parse_args()
    if a.rules:
        wrong = [f"{w} / {h}: {words(w)} {words(h)}, wanted {'the same' if ok else 'different'}" for w, h, ok in RULES if same(w, h) != ok]
        print("\n".join(wrong) or f"COMPARE RULE: all {len(RULES)} pairs judged right")
        sys.exit(1 if wrong else 0)
    read = lambda p: json.loads(pathlib.Path(p).read_text(encoding="utf-8"))
    doc, renders, out_dir = read(a.jobs), read(a.renders), pathlib.Path(a.out_dir)
    k, n = map(int, a.part.split("/"))
    part = lambda i: pathlib.Path(f"{a.report}.part{i}")

    def write(clips):
        rule = "every word, in order, none more (numbers, letter names and spellings of the same sound are equal); length within 0.35 s; what it could not confirm: scripts/audio/short-clips.py (field 'by')"
        pathlib.Path(a.report).write_text(json.dumps({"packVersion": doc["packVersion"], "rule": rule, "clips": clips}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        good = sum(c["pass"] for c in clips.values())
        print(f"ear check: {good}/{len(clips)} clips pass → {a.report}")
        return good == len(clips)

    if a.merge:
        clips = {}
        for i in range(1, n + 1):
            clips.update(read(part(i)))
        missing = [j["id"] for j in doc["jobs"] if j["id"] not in clips]
        if missing:
            sys.exit(f"{len(missing)} clips were not heard: the parts are not complete")
        ok = write({j["id"]: clips[j["id"]] for j in doc["jobs"]})
        for i in range(1, n + 1):
            part(i).unlink()
        sys.exit(0 if ok else 1)

    jobs = [j for i, j in enumerate(doc["jobs"]) if i % n == k - 1]
    piece = lambda j, i: ROOT / renders[j["id"]]["pieces"][i]
    old = read(a.report)["clips"] if a.keep and pathlib.Path(a.report).exists() else {}
    kept = {j["id"]: old[j["id"]] for j in jobs if j["id"] in renders and old.get(j["id"], {}).get("pass") and old[j["id"]].get("sha") == sha(out_dir / renders[j["id"]]["file"])}
    todo = [(j["id"], i, line["text"]) for j in jobs if j["id"] in renders and j["id"] not in kept for i, line in enumerate(j["lines"])]
    if a.red:
        todo = [(x[0], x[1], next(y[2] for y in todo[i + 1:] + todo[:i] if words(y[2]) != words(x[2]))) for i, x in enumerate(todo)]
    by = {j["id"]: j for j in jobs}
    voice = lambda t: by[t[0]]["lines"][t[1]]["voice"]
    from faster_whisper import WhisperModel
    # Whisper fills every clip up to 30 s with silence. "small@6" fills only to 6 s (5 times faster); what it
    # What was heard is kept as it goes (by file, text and model), so a stopped run carries on. --red never reads or writes it.
    log = pathlib.Path(f"{a.report}.heard{k}of{n}.jsonl")
    seen = {} if a.red or not log.exists() else {tuple(r[:4]): r[4] for r in map(json.loads, log.read_text(encoding="utf-8").splitlines())}
    best = {}  # does not confirm is heard again with the full window. A clip longer than 5 s is never heard with the short one.
    for name in a.model.split(","):
        left = [t for t in todo if not best.get(t[:2], ("", False))[1]]
        if not left:
            break
        spelled = name.endswith("#")  # "medium#": no digit may be written, so "neuf heures et demie" cannot come back as "9h30"; sentences only
        size, _, window = name.rstrip("#").partition("@")
        frames = int(window or 30) * 100
        if window:
            left = [t for t in left if duration(piece(by[t[0]], t[1])) <= int(window) - 1]
        if spelled:
            left = [t for t in left if len(t[2].split()) >= 3]
        key = lambda t: (t[0], t[1], sha(piece(by[t[0]], t[1])), name)
        known = [(t, seen[key(t)]) for t in left if key(t) in seen]
        for t, heard in known:
            ok = same(t[2], heard, voice(t))
            if ok or t[:2] not in best or name.startswith("large-v3"):
                best[t[:2]] = (heard, ok, name)
        everyone, left = left, [t for t in left if key(t) not in seen]
        if not left:
            print(f"{name}: {len(everyone)} heard before, {sum(1 for t in everyone if best[t[:2]][1])} pass", flush=True)
            continue
        model = WhisperModel(size, device="cpu", compute_type="int8", cpu_threads=a.threads)
        mute = [-1] + ([i for w, i in model.hf_tokenizer.get_vocab().items() if re.search(r"\d", w) and not w.startswith("<|")] if spelled else [])
        # The names help with a sentence. With one word they do harm (measured: "nous" was written down as "Bilal"), so a short clip gets a neutral lead-in.
        names = "Français de France. Claire Martin, Ayesha Khan, Bilal, Karim Benali, Léa, Sana, Hamza, Sara, Rubina, Nadia, le docteur Moreau, Lahore, Casablanca, Lyon, Paris."
        long, short = [t for t in left if len(t[2].split()) > 3], [t for t in left if len(t[2].split()) <= 3]
        size_of = 12 if size == "small" or window else 3
        both = ((t, h) for part, prompt in ((long, names), (short, "Écoutez et répétez.")) for t, h in zip(part, hear(model, [piece(by[x[0]], x[1]) for x in part], prompt, mute, frames, size=size_of)))
        for c, (t, heard) in enumerate(both):
            ok = same(t[2], heard, voice(t))
            if ok or t[:2] not in best or name.startswith("large-v3"):
                best[t[:2]] = (heard, ok, name)
            if not a.red:
                with log.open("a", encoding="utf-8") as out:
                    out.write(json.dumps([*key(t), heard], ensure_ascii=False) + "\n")
            if (c + 1) % 100 == 0:
                print(f"{name}: {c + 1} of {len(left)} heard", flush=True)
        print(f"{name}: {len(everyone)} heard, {sum(1 for t in everyone if best[t[:2]][1])} pass", flush=True)
        del model

    if a.red:
        blind = [t for t in todo if best[t[:2]][1]]
        for t in blind[:10]:
            print(f"BLIND {t[2]} ← {best[t[:2]][0]}")
        print(f"EAR CHECK --red: {'all ' + str(len(todo)) + ' wrong sentences caught' if not blind else str(len(blind)) + ' NOT caught'}")
        sys.exit(1 if blind else 0)
    clips = {}
    for j in jobs:
        i = j["id"]
        if i in kept:
            clips[i] = kept[i]
        elif i not in renders:
            clips[i] = {"pass": False, "reason": "not rendered", "lines": [{"text": x["text"], "pass": False} for x in j["lines"]]}
        else:
            lines = [{"text": x["text"], "heard": best[(i, q)][0], "pass": best[(i, q)][1], "model": best[(i, q)][2]} for q, x in enumerate(j["lines"])]
            whole, parts = duration(out_dir / renders[i]["file"]), sum(duration(piece(j, q)) for q in range(len(j["lines"]))) + 0.45 * (len(j["lines"]) - 1)
            fits = abs(whole - parts) <= 0.35
            clips[i] = {"pass": fits and all(x["pass"] for x in lines), "sha": sha(out_dir / renders[i]["file"]), "seconds": whole, "lengthOk": fits, "lines": lines}
    if n > 1:
        part(k).write_text(json.dumps(clips, ensure_ascii=False), encoding="utf-8")
        print(f"part {a.part}: {sum(c['pass'] for c in clips.values())}/{len(clips)} pass")
        return
    sys.exit(0 if write(clips) else 1)


if __name__ == "__main__":
    main()
