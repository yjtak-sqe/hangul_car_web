# 삡삡 🚗 — 삡삡한글 · 삡삡영어

자동차를 글자 모양 주차장에 세우며 한글 자음·모음과 영어 알파벳을 배우는 유아용 게임이에요.

장난감 통에서 자동차를 꺼내 글자 모양 주차장에 주차하며 한글 자모를 익히는 아이용 웹 게임입니다.

- 플레이: https://yjtak-sqe.github.io/hangul_car_web/
- 예전(Phaser) 버전: https://yjtak-sqe.github.io/hangul_car_web/classic/

## 구조

빌드 도구 없이 바로 열리는 정적 사이트입니다. PixiJS v8은 `lib/`에 들어 있습니다.

| 경로 | 내용 |
|---|---|
| `index.html`, `css/style.css` | 페이지 뼈대, 단어 입력 카드, 로딩 화면 |
| `js/main.js` | PixiJS 앱 시작, 화면 맞춤(1280×800 설계 좌표), 장면 전환 |
| `js/scenes/menu.js` | 메뉴: 제목, 낮/저녁/밤, 자음·모음·단어 탭, 글자 카드 |
| `js/scenes/game.js` | 게임: 주차장, 장난감 통, 끌어다 놓기/탭-탭 조작, 완성 연출 |
| `js/background.js` | 움직이는 배경 (하늘, 해·달·별, 구름, 도시, 도로의 자동차) |
| `js/art.js` | Canvas2D로 굽는 그래픽(주차장, 상자, 패널, 자동차 SVG), 테마 색 |
| `js/fx.js` | 파티클(반짝이, 색종이), 자동차 뷰(그림자, 밤 헤드라이트) |
| `js/data.js` | 자모 주차 경로, 음절 자모 분해 |
| `js/audio.js` | 배경음악, 음성(MeloTTS → 브라우저 음성), 합성 효과음 |
| `classic/` | 이전 Phaser 버전 |

## 배경음악 넣기

`music/` 폴더에 정해진 이름으로 mp3를 넣기만 하면, 그 글자에서는 노래가 나오고 없는 글자는 게임 안 작곡기가 연주합니다.

| 글자 | 파일 이름 예 |
|---|---|
| 한글 자음 | `비읍송.mp3`, `시옷송.mp3`, … `히읗송.mp3` |
| 한글 모음 | `아송.mp3`, `야송.mp3`, … `이송.mp3` |
| 알파벳 | `abc_a.mp3` … `abc_z.mp3` (대·소문자 같은 노래) |

## 로컬 실행

```bash
python3 -m http.server 8000
# http://localhost:8000
```

ES 모듈을 쓰므로 `file://`로 직접 열면 동작하지 않습니다.

## 음성

같은 호스트의 `:8093/tts`(MeloTTS 서버)를 먼저 시도하고, 실패하면 브라우저 내장 음성을 씁니다.
GitHub Pages에서는 바로 브라우저 음성을 쓰며, `?tts=https://주소/tts`로 서버를 직접 지정할 수 있습니다.

## 배포할 때

```bash
python3 tools/bump_version.py   # 버전 1.0 → 1.1, 모든 모듈 주소에 ?v=1.1 을 붙여 옛 파일 캐시가 섞이지 않게
git add -A && git commit -m "..." && git push
```

화면 오른쪽 아래에 현재 버전이 표시되고, 오류가 나면 화면 위쪽에 빨간 상자로 내용이 보입니다.

## 음성 (voice/)
- `voice/index.json` + `voice/ko/*.mp3`, `voice/en/*.mp3`: Google Cloud Text-to-Speech(Chirp 3 HD, 목소리 Callirrhoe)로 미리 만든 음성.
- 다시 만들기: `tools/voice-google.html` 을 열고 API 키 넣기 → 전체 만들기 → 압축 파일 받기 → `voice/` 폴더 교체. 목록은 `tools/voice-list.json`.
- 앞뒤 무음은 ffmpeg 로 잘라 냄 (silenceremove). 소리가 비어 나오는 글자(예: 아, 해)는 "아..." 처럼 말줄임표를 붙여 다시 만듦.
- 게임은 ① 전체 문장 파일 → ② 짧은 한글 단어는 글자 파일 이어 붙이기 → ③ 브라우저 음성 순서로 말해요.
