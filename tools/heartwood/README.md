# Westward — private Godot study

Start with a fresh private copy of Sight 28 in a folder named cottage.
Run tsx on grow.ts with the original world.json and the destination cottage/world.json, then run install.py from the destination parent. Export the Web pack using the same Godot preset as Sight. Never add the private assets or compiled pack to Git.

Before packaging, run roundtrip.ts with tsx against the generated world.json. This checks movement and local restore, not the live shared save. The first obstacle carries the west capability so the old Classic player keeps its existing circular boundary. Keep the obstacle order when passing it to the controller. The coast shader, walking limit and height function share a shoreline curve. The server bounds are an outer envelope.

For release, ship the backend save bounds before publishing a phone build pinned to the four new pack parts. Don't run a live solo visit with a mismatched checkout. Check reopening from the coast in both directions on iPhone. Lighthouse is offshore scenery, not an indoor destination.

## Northern and eastern bands
The north strip climbs to the Crown Peaks. East opens into the Wildlands.
The three meadow seams keep the original vertex spacing of 110/112; the new
bands sample at one metre along the direction of travel. To run the study
without changing the live save, run roundtrip.ts against the generated JSON:
it uses the real workshop controls, serializes each stop, then restores into
a new controller before heading home. It does not run Godot or contact a
server. Inspect Web exports separately for rendering and phone performance.

These are layout studies. The three outer bands need silhouette coverage
at the sides and far ends, especially from high elevations. The Hollow,
audio, foraging, and final vegetation assets aren't included.

## First planting
Before importing in Godot, supply the private base-centred GLBs named in
grow.ts (one metre on their longest axis, Y up; the arch spans local X).
Import before exporting the Web pack. Run gate.ts with the same argument as
roundtrip.ts to check both lanes and the pillar blockers. This is a movement
test, not mesh collision or a phone performance test. Keep assets out of Git.
The first planting replaces the placeholder lighthouse and arch; it retains
the lightweight background trees. Check the resulting zip size before splitting.

## Grove
The final pass converts the old trunk rows to private tree instances and
discards the trunk and canopy card batches. Grass and small distant meadow
flowers stay batched. Run grove-check.ts on the new world.json as well as
gate.ts and roundtrip.ts. Check the measured local offsets in west.gd if
replacing the source trees, especially the willow. Preview the front approach
and the fork in Godot before shipping. Check actual frame pacing on the phone.

## Bough
Include private Maple, Beech and Scots GLBs. Keep the Scots root intact when
deepening its upper crown. The regional pass runs after flower placement;
it only reuses or removes trunks so it cannot put a new obstacle on a save.
Match the rounded original batch coordinates within 1 mm when thinning,
and keep the west flag on the first remaining obstacle. Run grove-check,
gate and roundtrip on the actual export input. Preview the cottage, arch
and coastal approach before pinning the pack.

## Cottage stairs
Append stairs.gd to the private main.gd after installing the world. At the end of the
per-person pose loop, immediately after bedroom.wear, call
`treads(bedroom.rigs[i],person,i,true)` inside that branch and
`treads(hand_rigs[i],person,i,false)` in its else. Never apply the solve before
transferring the animation to the sleepwear rig. Navigation, the camera and
saved height still use the original ramp.

Run Godot headless with --main-pack game.pck --script /absolute/path/to/stair-check.gd.
This measures the skinned soles, not just ankle markers, against the 17 tread
tops in house.glb. Test both directions, both outfits and both characters.
The old ramp-only pack should fail. Manually check turning, stopping and
the blend back to level walking on the phone.

Test posture as well as sole clearance: run stair-bend.gd the same way on the
exported pack. It samples one descending gait cycle, checking that the support
leg straightens and the walker does not spend the entire cycle in a squat.
The previous Treads pack passes the contact checks but fails this test.
