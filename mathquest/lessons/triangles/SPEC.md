GOAL:    A 7–9-year-old can say why builders use triangles ("triangles don't squash") and wants to try the straw test.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps. Project: video/lessons/triangles
TIME:    ~88 s x 30 = ~2640 frames. Narrated: the voice is the clock; each scene's slot = its voice line + 0.6 s.
LOOK:    Cut-paper diorama. Sky paper #cfeaf7 (top 62%), grass paper #8fd16a, river #3fa9d6 with 2 lighter wave strips
         #7cc6e8. Ink #0f2a4a (MathQuest navy) for all type and outlines (5 px). Sticks: lolly-stick wood #e0a862,
         edge #b9783a, 22 px thick, rounded ends, a pin dot #0f2a4a at each joint.
         Accent #ffd54a ONLY on triangles (fill at 85%) and on the one landed word per scene.
         Paper shadow on every cut piece: 0 6px 0 rgba(15,42,74,.18) (hard offset, no blur). Grain 2%.
         Type: Nunito 900, display 96 px tracking -1%; labels Nunito 800 44 px. Max 6 words on screen at once.
OBJECTS: Pip — round robot, 220 px body #ffffff with navy outline, one big eye (blinks), antenna with yellow ball,
         two stick arms, wheels. Truck — red #e8574a toy dump truck, 2 black wheels, 300 px long.
         Bridge — 4 square stick frames (180 px) spanning river banks. Hand — Pip's arm presses the corner.
         Real-world: roof truss on a house, bike frame, tower crane, truss bridge — drawn as cut paper with triangle
         members in yellow.
MOTION:  enter back.out(1.6) 0.45 s; move power2.inOut; squash: spring-like elastic.out(1,0.45); camera pan power2.inOut 1.2 s.
         Pip squash & stretch on every action (scaleY 0.9 → 1.08 → 1). Stagger 4 frames.
         Hinged squares shear via skewX up to 28°; braced squares never deform (shake ±2 px only).
SHOTS:   1 hook: river wide, Pip + truck on left bank; "How do we get across?" lands with "bridge".
         2 build: 4 square frames drop in one by one (wood click each) — "4 sides" counter on first square.
         3 squash: truck rolls on, squares shear 28°, bridge sags 40 px, truck bounces back (creak/boing).
         4 push: camera push to one square (scale 2.2); Pip's arm pushes corner; square shears to rhombus; side
            lengths stay labelled "same" on two sides.
         5 brace: diagonal stick swings in; two halves fill yellow one after the other; "2 triangles!" lands.
         6 hold: Pip pushes harder (strain lines), shape shakes ±2 px, does not move; Pip surprised.
         7 props: one triangle centre stage; sides trace in navy 1-2-3 with counters, corners pop 1-2-3.
         8 cross: camera pulls back; diagonals snap into each square; truck crosses; Pip cheers.
         9 world: pan right along the bank: house roof, bike, crane, bridge — triangles in each flash yellow on name.
         10 try: table top: straw square + straw triangle with tape; finger pushes square (leans), triangle (holds); "?"
         11 end: Pip holds up a yellow triangle; "Triangles don't squash." holds 2.5 s.
BANNED:  dark void ground; glow/neon/particles; gradients; everything fading & sliding up; bullet slides; three cards in a row;
         text moving while read; logo docked in a corner; on-screen text repeating the narration word for word.
QA:      frame at each scene midpoint; 3 (squares visibly sheared), 5 (two yellow triangles), 6 (no deformation),
         9 (four objects legible), 11 (end line readable, nothing else).
