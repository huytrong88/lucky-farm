# Lucky Farm 3D — V6.0.90 Mobility preview
Route: `/mobility-demo` on the V6.0.90 preview deployment. The guest storage key is independent of prior demos and production. No real account or cloud operations in demo mode.

- 13 new original GLB models: sports field, stadium, 3×3 grass tile, plane, runway, straight and corner rail, one electric train, and five pedestrian variants.
- Use the City shop to buy, then the quick inventory to place. Streets, runway, track and grass snap to the 3×3 grid. Rotate tiles in Arrange mode to make matching connections. A stored copy of every new model is provided.
- Cars/buses activate on connected city streets; aircraft taxis on connected runway; train follows the connected rail graph. Off-route items or isolated tiles remain stationary. At dead ends, vehicles turn around. Lights cycle green 6 s, yellow 2 s, red 5 s; nearby road traffic waits on red/yellow.
- Pedestrians independently walk in a local radius on owned, unobstructed land; limbs articulate during walking. They avoid static obstacles and nearby active vehicles. This is lightweight decoration/simulation, not a full traffic-engine simulator.
- While arranging/placing, moving visuals temporarily return to their original editable anchors. Animation positions are not written to save files.
- All 40 modern city catalogue purchase prices are rounded to 1.5× their previous/nominal unit price in this preview only. Legacy farming prices and previous demo routes are unchanged.

Tests: `node --test tests/*.test.js` (Redis required for real Redis tests); browser and screenshots: `node tools/capture-mobility.mjs` (Playwright and Three installed).
