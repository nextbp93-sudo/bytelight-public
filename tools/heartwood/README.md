# Westward — private Godot study

Start with a fresh private copy of Sight 28 in a folder named cottage.
Run tsx on grow.ts with the original world.json and the destination cottage/world.json, then run install.py from the destination parent. Export the Web pack using the same Godot preset as Sight. Never add the private assets or compiled pack to Git.

Before packaging, run roundtrip.ts with tsx against the generated world.json. This checks movement and local restore, not the live shared save. The first obstacle carries the west capability so the old Classic player keeps its existing circular boundary. Keep the obstacle order when passing it to the controller. The coast shader, walking limit and height function share a shoreline curve. The server bounds are an outer envelope.

For release, ship the backend save bounds before publishing a phone build pinned to the three new pack parts. Don't run a live solo visit with a mismatched checkout. Check reopening from the coast in both directions on iPhone. Lighthouse is offshore scenery, not an indoor destination.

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
