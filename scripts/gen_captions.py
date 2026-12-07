"""Caption pages for a video: the script text (always spelled right) aligned to the word times of the real narration.
usage: python scripts/gen_captions.py voice/03/narracao.txt voice/03/words.json src/videos/fogos/captions.ts
"""
import sys, json, re, unicodedata, difflib

src, wj, out = sys.argv[1:4]
script = [w for w in re.split(r"\s+", open(src, encoding="utf-8").read().strip()) if w]
heard = json.load(open(wj, encoding="utf-8"))["words"]

def norm(w):
    w = unicodedata.normalize("NFD", w.lower())
    return re.sub(r"[^a-z0-9]", "", "".join(c for c in w if unicodedata.category(c) != "Mn"))

A = [norm(w) for w in script]
B = [norm(w["word"]) for w in heard]
sm = difflib.SequenceMatcher(None, A, B, autojunk=False)
times = [None] * len(script)
for i, j, n in sm.get_matching_blocks():
    for k in range(n): times[i + k] = (heard[j + k]["start"], heard[j + k]["end"])
# fuzzy match leftovers inside the unmatched gaps (e.g. "Estrôncio" vs "Estronso")
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == "replace":
        for k in range(i1, i2):
            best = max(range(j1, j2), key=lambda j: difflib.SequenceMatcher(None, A[k], B[j]).ratio(), default=None)
            if best is not None and difflib.SequenceMatcher(None, A[k], B[best]).ratio() > 0.6 and times[k] is None:
                times[k] = (heard[best]["start"], heard[best]["end"])
# interpolate whatever is still missing
n = len(script)
for k in range(n):
    if times[k] is None:
        a = next((m for m in range(k - 1, -1, -1) if times[m]), None)
        b = next((m for m in range(k + 1, n) if times[m]), None)
        t0 = times[a][1] if a is not None else 0.0
        t1 = times[b][0] if b is not None else t0 + 0.4
        gap = [m for m in range(a + 1 if a is not None else 0, b if b is not None else n) if times[m] is None]
        i = gap.index(k); d = (t1 - t0) / len(gap)
        times[k] = (t0 + i * d, t0 + (i + 1) * d)
# pages: <= 4 words, break after sentence punctuation or a pause
pages, cur = [], []
for k, w in enumerate(script):
    cur.append([w.strip(), round(times[k][0], 2), round(max(times[k][1], times[k][0] + 0.12), 2)])
    nxt = times[k + 1][0] if k + 1 < n else 999
    if len(cur) >= 4 or re.search(r"[.?!:]$", w) or nxt - times[k][1] > 0.5 or (re.search(r"[,]$", w) and len(cur) >= 3):
        pages.append(cur); cur = []
if cur: pages.append(cur)
txt = "export type CapWord = [string, number, number];\nexport const CAP_PAGES: CapWord[][] = " + json.dumps(pages, ensure_ascii=False) + ";\n"
open(out, "w", encoding="utf-8").write(txt)
print(len(pages), "pages;", sum(1 for t in times if t), "words timed")
