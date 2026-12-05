import sys, json
from faster_whisper import WhisperModel
wav, out = sys.argv[1], sys.argv[2]
import wave, numpy as np
wf = wave.open(wav); audio = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
model = WhisperModel("small", device="cpu", compute_type="int8")
segs, info = model.transcribe(audio, language="pt", word_timestamps=True, vad_filter=False, beam_size=5)
words = []
for s in segs:
    for w in s.words:
        words.append({"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)})
json.dump({"duration": info.duration, "words": words}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(info.duration, len(words))
