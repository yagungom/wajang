"""js/lines.js 의 대사를 모두 한국어 목소리(assets/voice/<이름>.mp3)로 만들기. 쓰는 법은 docs/VOICE.md"""
import json, os, re, subprocess, sys, tempfile
import torch
torch.jit.script = lambda f=None, *a, **k: f  # 새 torch 에는 없는 옛 기능 (속도용이라 없어도 됨)
from melo.api import TTS

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'assets', 'voice')
TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB'
FILTER = f'{TRIM},areverse,{TRIM},areverse,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.05'

lines = dict(re.findall(r"(\w+): '([^']+)'", open(os.path.join(ROOT, 'js', 'lines.js'), encoding='utf8').read()))
only = sys.argv[1:] or list(lines)  # 이름을 적으면 그 대사만 다시 만듦
tts = TTS(language='KR', device='cpu')
speaker = tts.hps.data.spk2id['KR']
with tempfile.TemporaryDirectory() as tmp:
    for name in only:
        wav = os.path.join(tmp, name + '.wav')
        tts.tts_to_file(lines[name], speaker, wav, speed=1.05, quiet=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', FILTER, '-ar', '44100', '-ac', '1', '-b:a', '64k',
                        os.path.join(OUT, name + '.mp3')], check=True)
ids = [n for n in lines if os.path.exists(os.path.join(OUT, n + '.mp3'))]
json.dump(ids, open(os.path.join(OUT, 'index.json'), 'w'))
print(len(ids), '문장')
