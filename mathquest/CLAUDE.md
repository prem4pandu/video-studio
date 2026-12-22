# MathQuest video studio

Video toolchain for KooBits-app / MathQuest promo, lesson and reel videos. Claude does the editing;
the person supplies raw footage, a script, or a topic.

Location: `video-studio/mathquest/` (moved from `koobits-app/video/` on 2026-12-23). Studio V2 and agent-studio
live beside it in this repo; agent-studio's kit was ported from `lessons/average`.

## Tools (all installed, verified 2026-12-09)
| Tool | Where | Use |
| --- | --- | --- |
| FFmpeg / ffprobe | /opt/homebrew/bin | cut, concat, silence removal, audio mix, encode |
| whisper-cli (whisper.cpp) | /opt/homebrew/bin, model `models/ggml-base.en.bin` | transcripts + word timings for captions |
| yt-dlp | /opt/homebrew/bin | pull reference clips the person owns or may use |
| HyperFrames 0.10.28 | `hyperframes/` | HTML-based motion graphics, captions, titles -> MP4 |
| Remotion 4 | `remotion/` | React-based compositions (reuse MathQuest components) -> MP4 |
| ElevenLabs | external, key in `.env.local` as `ELEVENLABS_API_KEY` | voiceover, avatars (talking head) |
| Kokoro (free local voice) | venv `~/.venvs/kokoro`; run `HYPERFRAMES_PYTHON=~/.venvs/kokoro/bin/python npx --yes hyperframes@0.10.28 tts "..." -o x.wav --voice af_heart --speed 0.86` | free narration; word timings via whisper-cli |

HeyGen voices (`heygen-tts.mjs`) need a paid HyperFrames plan: the free sign-in only covers music and SFX search.
Lesson example to copy: `lessons/average/` (generator `build.mjs`, one-shot `render.sh`, app segments in `segments.json`).

## Standard edit pipeline (raw talking-head clip -> reel)
1. `inbox/` holds raw footage. Never modify originals; write to `work/` and `out/`.
2. Audio: `ffmpeg -i in.mp4 -ar 16000 -ac 1 work/audio.wav`
3. Transcript: `whisper-cli -m models/ggml-base.en.bin -f work/audio.wav -oj -ml 1 -of work/transcript` (word-level JSON)
4. Dead air: `ffmpeg -i in.mp4 -af silencedetect=noise=-35dB:d=0.5 -f null -` -> build keep-segments -> trim + concat.
5. Captions / titles / outro: HyperFrames (`cd hyperframes && npx --yes hyperframes@0.10.28 ...`,
   NOT bare `npx hyperframes` - the folder name shadows it) or Remotion (`cd remotion && npm run studio`).
6. Music: duck under voice with `sidechaincompress`; normalise to -14 LUFS (`loudnorm`).
7. Render a draft, show the person, then render the final to `out/`.

## QA gate for HyperFrames lessons (`qa/readcheck.mjs`, run from the lesson folder)
- `node ../../qa/readcheck.mjs page`: before render. `hyperframes check` sampling every transition seam
  (cap lifted to 6000; ~3 min for an 85 s lesson) plus the frame-edge check. Fails on layout errors.
- `node ../../qa/readcheck.mjs video <out.mp4>`: after loudnorm. Size, fps, length vs the root
  composition, audio, black frames, loudness (-15 ± 1 LUFS), true peak (≤ -1 dBTP); frozen or silent
  stretches outside the think pauses (gaps between `segments.json` segments) are warnings. Writes `<out>.qa.json`.
- Mark intended cases in `build.mjs`, never by loosening the gate: `data-layout-allow-occlusion` on
  an element meant to cover text (scene-change flashes, stills), `data-layout-allow-overlap`, `data-layout-ignore`.
- `--strict` fails on warnings too. `lessons/average/render.sh` shows both stages wired in.
  (3D Blender lessons live in `agent-studio/projects/` and use the engine in `agent-studio/kit/blender/`,
  which has its own output QA, `qa.py`.)

Formats: reels/shorts 1080x1920 30fps; lessons 1920x1080.
Brand: navy #0f2a4a, yellow #ffd54a (matches the Remotion Intro sample).
