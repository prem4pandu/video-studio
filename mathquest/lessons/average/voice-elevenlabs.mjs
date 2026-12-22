// Re-voice the lesson with ElevenLabs: node voice-elevenlabs.mjs [--only l3,l7]
// Reads ELEVENLABS_API_KEY from the environment or video/.env.local (git-ignored).
// Writes assets/vo/<id>.wav and <id>.words.json in the same shape build.mjs already reads,
// using ElevenLabs' own character timings (no whisper pass). Kokoro takes are kept in assets/vo-kokoro/.
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const VOICES = {
  PIP: process.env.PIP_VOICE || "XrExE9yKIg1WjnnlVkGX", // Matilda: knowledgeable, upbeat educator
  SITI: process.env.SITI_VOICE || "cgSgspJ2msm6clMCkdW9", // Jessica: playful, bright, young
};
const MODEL = process.env.EL_MODEL || "eleven_multilingual_v2";
const SETTINGS = {
  PIP: { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true, speed: 0.92 },
  SITI: { stability: 0.3, similarity_boost: 0.8, style: 0.6, use_speaker_boost: true, speed: 1.0 },
};

let key = process.env.ELEVENLABS_API_KEY;
if (!key) for (const f of ["../../.env.local", ".env.local"]) {
  if (!fs.existsSync(f)) continue;
  const m = fs.readFileSync(f, "utf8").match(/^\s*ELEVENLABS_API_KEY\s*=\s*["']?([^"'\s#]+)/m);
  if (m) { key = m[1]; break; }
}
if (!key) { console.error("No ELEVENLABS_API_KEY: add it to video/.env.local"); process.exit(1); }

const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1].split(",") : null;
const lines = fs.readFileSync("script.tsv", "utf8").trim().split("\n").map((l) => l.split("\t"));
if (!fs.existsSync("assets/vo-kokoro")) fs.cpSync("assets/vo", "assets/vo-kokoro", { recursive: true });

for (const [id, who, text] of lines) {
  if (only && !only.includes(id)) continue;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[who]}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: MODEL, voice_settings: SETTINGS[who] }),
  });
  if (!res.ok) { console.error(id, res.status, (await res.text()).slice(0, 300)); process.exit(1); }
  const j = await res.json();
  const mp3 = `assets/vo/${id}.mp3`;
  fs.writeFileSync(mp3, Buffer.from(j.audio_base64, "base64"));
  // trim leading silence to 60 ms so the scene timing stays tight; keep the shift for the word times
  const lead = Math.max(0, (j.alignment.character_start_times_seconds.find((_, i) => /\S/.test(j.alignment.characters[i])) ?? 0) - 0.06);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", lead.toFixed(3), "-i", mp3, "-ar", "48000", "-ac", "1", `assets/vo/${id}.wav`]);
  fs.rmSync(mp3);
  // characters → words
  const { characters: ch, character_start_times_seconds: st } = j.alignment;
  const words = []; let cur = null;
  ch.forEach((c, i) => {
    if (/\s/.test(c)) { if (cur) words.push(cur); cur = null; return; }
    if (!cur) cur = { text: "", from: st[i] - lead };
    cur.text += c;
  });
  if (cur) words.push(cur);
  const transcription = words.map((w) => ({ text: " " + w.text, offsets: { from: Math.round(Math.max(0, w.from) * 1000), to: 0 } }));
  fs.writeFileSync(`assets/vo/${id}.words.json`, JSON.stringify({ source: `elevenlabs ${MODEL} ${VOICES[who]}`, transcription }, null, 1));
  console.log(id, who, words.length, "words");
}
