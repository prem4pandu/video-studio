# SPEC: Average, "Fair Share at the canteen" (MathQuest pilot)

GOAL:    a P5 child (age 10–12) can say "the average is the fair share: total ÷ how many", and knows a 0 still counts.
OUTPUT:  HyperFrames 1920x1080, 30 fps. Full film plus 4 app segments (cut at the two pause cards).
TIME:    ~84 s x 30 = ~2520 frames. Narrated: the voice is the clock (Kokoro af_heart at 0.86x, about 125 wpm).
LOOK:    a real canteen: upper wall #fde3b8, lower wall sea-green tiles #bfe3d6 with 6 px #f4fbf8 grout on a 96 px grid,
         a light-wood table top #e8b878 with a front edge #b97b3f. Ink #17223b (the app's ink). One accent, yellow #ffd54a,
         only on the answer (5, 6, "fair share"). Red pen #e0483e only on the mistake.
         The maths is written on the canteen's green menu board #1f4d44, in chalk (Patrick Hand), the world's own blackboard.
         Display: Baloo 2 800 (the app's heading face), count badges 64 px. Labels: Baloo 2 600, 34 px or more.
         Light: one soft key from top left. Contact shadows under every dumpling and plate (offset 0/8, blur 6, 0.25).
OBJECTS: dumplings (plump half-moon, 5 pleats, #fff6e6 with #e9cfa6 shading, ink outline 3 px) stacked into towers on round plates;
         3 kids in school uniform seated behind the table (Siti in a light-blue tudung, Mei with a black bob and fringe,
         Arjun with short wavy hair), each with a name tag; Pip (the MathQuest robot from triangles-v2) standing on the table at the right;
         Mei's reading log (a spiral notebook, ruled #cfe0f5, margin #f19999) with stacks of paper sheets per day.
MOTION:  arrivals expo.out / power4.out; carries (a dumpling moving between towers) are arcs over 0.55 s on power2.inOut with a
         squash on landing (scaleY 0.8 → 1, back.out(3)); camera moves power2.inOut; exits power3.in, 40% shorter than entrances.
         Character takes: anticipation (0.1 s), squash, new face, settle. Pip's parts are offset (head leads, arm 0.12 s later).
SHOTS:
  canteen (0 – 46.6)
   0.0–2.0   Siti slaps the table on "Hey!": every dumpling jumps 18 px; her face is cross. The board says "Today: dumplings".
   2.2–6.8   l1: count badges pop over each tower as named (2, 7, 6). Pip leans in.
   7.3–10.7  l2: camera push 1.00 → 1.08 toward the plates.
  11.2–15.6  l3: the board turns into the question "More than 7, or less?" with two answer cards.
  15.8–19.3  PAUSE 1: a ring drains for 3 s on the board, "Pause and predict". The kids look at the board.
  19.6–24.6  l4/l5: Mei's top two dumplings arc to Siti, then one from Arjun. Badges count, and faces change on every landing.
  25.0–29.5  l6: a dashed yellow line draws across the three tops at 5; the board writes "average = 5" and "fair share".
  30.0–45.0  l7–l9: all 15 dumplings slide into one pile on a big plate, a counter rolls to 15, then they are dealt
             round-robin back to the 3 plates (5 each). The board writes 15 ÷ 3 = 5, word by word, then
             "average = total ÷ how many".
  45.0–46.6  Mei's notebook slides onto the table; the camera zooms into its page (object becomes the world).
  log (46.6 – ~76)
   l10: the day columns Mon/Tue/Wed/Thu fill with paper stacks as named (6, 8, 0, 10); Wed is an empty dashed slot marked 0.
   l11: total 24 written; "÷ 3" and "÷ 4" appear as options.
   PAUSE 2: "Divide by 3 or 4?" ring, 3 s.
   l12: "24 ÷ 3 = 8" written in red pen, Wed dims, then the line is struck through on "but", and Wed relights with
        "still a day!" and 4 ticks under the 4 days.
   l13: 24 ÷ 4 = 6 in ink with a yellow highlight; sheets move Tue→Wed (2) and Thu→Wed (4) until all stacks are level at 6.
  end (~76 – ~84): the page slides away back to the canteen; the kids each eat a dumpling; the board holds the one line:
   "average = the fair share" / "total ÷ how many". Hold 2.5 s.
SOUND:   ukulele bed (bgm-canteen) at 0.12 under the canteen, changing to a softer acoustic bed (bgm-log) for the notebook.
         Slap on the table hit; a soft pop on each dumpling landing (two takes, alternating); a swish on each carry;
         a page turn on the notebook zoom; a pen click on each red or ink equation; sparkle once on the level line (the payoff).
BANNED:  a dark void; glow or particles; purple gradients; everything fading and sliding up; a title over a dimmed frame
         (the pause cards live on the menu board, not over a dimmed screen); three cards in a row; the logo docked in a corner;
         text that moves while it is read; bullet slides; the narrator's sentence repeated word for word on screen.
QA:      t=1.0 hook (unfair piles read without sound); t=17 pause 1; t=27 level line; t=39 15 ÷ 3 = 5;
         log+3 columns; log pause; log mistake struck; level at 6; last frame.
