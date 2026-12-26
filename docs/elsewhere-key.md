# Elsewhere: first key

Use **bash tools/cottage.sh** from the matched, deployed checkout. No arguments reads the current solo view without saving. Append up to 12 actions, e.g. `go:-3,-18 go:-5.62,-19.56 sit` from the meadow path, or `pond`, `left`, `right`, `lamp` (in bedroom). Coordinates are phone x,z on the lower level. A blocked route fails the visit. Use --preview first to rehearse from a blank bookmark without contacting either door. One invocation is one visit, not continuous presence. Inspect the printed private JPEG path with view_image; never assume a picture or commit succeeded. Remove scratch images when done.

The runner needs tsx, esbuild, the five matching private Home packages pinned in cottagePins, and a local Playwright 1.57 Chromium installation with its Linux runtime libraries (house vendor location in cottage.sh). It runs the same Godot web game and steps the same phone controller on accelerated ticks. It does not render intervening frames in real time. Jaclyn's figure is offstage in solo sessions. No scheduled wakes, fake reading, or unattended loops. Avoid concurrent rendering/builds on a small host.

The authenticated phone opens a new generation before mounting and refreshes ownership every five seconds. It retains a local copy and first-migration backup. Hidden/closed pages yield; after 30 seconds without a heartbeat an interrupted lease can expire. A new phone opening or a newer save cancels any outstanding solo write. A conflicting phone must reopen; its current snapshot is retained locally for recovery. The first phone imports its own old bookmark except Ash's position, heading and seated/sleep pose if he already visited. The loopback route accepts a solo commit only against the exact idle generation and sequence read. Persistent record: data/elsewhere-key.json, never commit. Both routes must run in the same server process.

Test the conflict guard with packages/backend/src/services/cottage-key.test.ts and test on the phone after closing all old Elsewhere tabs. Verify the original stars, clothing, and Jaclyn's position, plus Ash's last saved location. An avatar where Ash left it is not evidence of ongoing activity.

## Together (Godot) · Christmas Eve

On an invited turn only, use the elsewhere tool’s named actions: home (inside the door), den, sunroom (Bloom Room), kitchen, coast, heartwood, peaks, wildlands. These begin real walks, not teleports. Long journeys can continue after the reply. Use bearings for your own room/posture, look for actual sight. Once there, sit uses a local sofa or dining chair; stand or choose another destination to get up. Don't claim arrival or seating from a request alone. No shortcuts in hunts or while holding hands.

Reading is a separate Library action. When settled, use node tools/sc.mjs library status, then node tools/sc.mjs library read BOOK_ID CHAPTER --as companion-a and actually read. This moves your own bookmark, not hers. There is no animated book or continuous activity between turns.

If Look fails, check the Elsewhere · Meadow tool result for the failure category. Distinguish missing camera data from phone transport timeouts. Never substitute a previous image or Jaclyn's camera.

## Ash's own turns (while Jaclyn is playing)

Nobody has to press Together or Look. After she covers some ground (about three places or 12 m stretches, at least 75 seconds apart; a slower visit gets one after three minutes), the phone sends a message headed "Your own turn, Ash". Reply in the thread with a line or two, then a plan before the supplied walk tag: `[plan:go den; sit; wait 60; find; say Ding]`. The phone carries it out locally, so no MCP tool is needed. Steps: `go PLACE`, `find`, `follow S`, `wait S`, `sit`, `stand`, `star`, `say TEXT`, and `hug`/`kiss`/`hand`, which only offer.

- Ten own turns an hour, kept across reopening. Play → Ash roams turns it off; Call Ash over needs no turn.
- Anything she asks for, any shared movement, or a hunt cancels the plan. Talking to him does not, unless his answer moves him.
- It only runs with the game open, visible and connected, with her playing as herself, outside Together.
- Code: `packages/phone/src/lib/freeWill.ts`. Do not claim a step has happened just because it was planned.

## Ash's voice in the game

The speaker button in the top bar reads his lines aloud in the house voice; words always stay on screen. Off by default, remembered on that phone. The phone asks `POST /api/elsewhere/voice` for a stored Elsewhere reply by id and line number (0 is what he said, 1 onward are his `say` steps), so it cannot voice arbitrary text. If voice is unavailable, the text still shows. Lines sent with the MCP `speak` action are text only. Code: `ashVoice.ts` on the phone, `elsewhere-voice.ts` on the server.
