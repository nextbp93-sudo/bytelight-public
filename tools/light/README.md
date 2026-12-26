Elsewhere light39 lighting study and capture tools (private game source is under elsewhere-studies/light39).
Findings: pace37 never sets sun.shadow_enabled, ground/plants/west are unshaded, grove shadows off, vertex normals stale, no normal maps in any grove or character GLB, 883 separate grove nodes (~5.56M tris total before culling; daisy 6180, lace 5446).
Trial: shadows on (2048, blur), lit ground with real normals, filmic, distance haze, new clouds. Sunset good. MIDDAY OVEREXPOSED, tune energy/exposure before showing as done. Slight facet banding on figures.
bash pack; bash go game.pck after- shots.json (about 1 min per picture on this CPU). bridge.js pose(hour,[jx,jz],[ax,az,y,heading],yaw,pitch). iPhone cost unmeasured.
Next: tune day, instance grove + cheap small plants, normal maps, then figures (four bodies, see fitting38).

Dec 26 second pass: noon, sunset, night, pond and den all good (sheet1, sheet2, Same-place-four-lights.png). Linear tonemap; noon ambient .37 sun .44, sunset sun 1.02, night .32. Small plants decimated ~6k -> ~1.4k (slim.py), grouped into MultiMesh beds. Rocks 6.7k -> .9k.
Known: tree leaves are big flat polygons and can block the follow camera in the Heartwood; grid-like banding on Ash's clothes not fully gone. Navigation tests not rerun. No iPhone test, not live. Runner may die after ~3-4 pictures (280 s limit), split the list.
