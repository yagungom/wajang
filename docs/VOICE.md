# 목소리 만들기

- 대사는 모두 `js/lines.js` 에 있어요. `이름: '문장'` 이고, 파일은 `assets/voice/<이름>.mp3` 예요.
- `assets/voice/index.json` 에 적힌 이름만 mp3 로 틀고, 없는 문장은 기기 음성으로 읽어요.
- 목소리는 MeloTTS 한국어(MIT 허락)로 만든 인공지능 음성이에요. API 키가 필요 없어요.

## 문장을 바꿨을 때

1. `js/lines.js` 를 고쳐요. 숫자는 한글로 풀어 적어요.
2. MeloTTS(github.com/myshell-ai/MeloTTS)와 ffmpeg 를 설치한 뒤 `python tools/make-voice.py 이름` 을 돌려요. 이름을 안 적으면 전부 다시 만들어요.
3. 꼭 들어 보고 올려요. 같은 이름의 파일이 바뀌는 것이라 코드는 고칠 필요 없어요.

소리 크기는 -16 LUFS, 한 채널 64kbps 로 맞춰요.
