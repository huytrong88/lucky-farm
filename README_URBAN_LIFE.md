# V6.0.91 — Urban life (isolated preview)

Open `/urban-demo`. The demo has independent guest storage and never connects a real farm account. V6.0.90 and its earlier preview routes remain unchanged.
Use the district selector to view the complete city, boulevard, neighborhoods, sports park, pool, railway, airport, bus stops, civic buildings or farm.

- Road: continuous right-hand lane polylines, rounded intersection turns, two-axis traffic signals, body-clearance reservations using oriented rectangles and pedestrian paths along sidewalks. A constrained route waits instead of driving through another vehicle.
- Rail: three independently sampled linked coaches, two railway platforms, real interior seating and boarding doors on the model sides. The train waits 13 simulation seconds at a platform.
- Road transport: stops for six seconds (car) or nine seconds (bus). Airplane taxis along the runway and waits 14 simulation seconds at a gate. These are visual simulation times; low frame rates may increase wall-clock dwell time.
- People: choose the activity of the actual placement area—walking on sidewalks, roaming owned open ground, swimming, playing and kicking a football, or walking to a transit platform. Waiting people can enter a vehicle, sit (visible in open-window train), and get off at the next scheduled stop. Bus/air/car riders are rendered inside the closed vehicle. Pedestrian movement yields or sidesteps when another actor is close.
- New purchasable boarding infrastructure: bus stop, railway platform, airport boarding gate. Existing train, station and airport obtain revised visuals only in this demo.
- The example includes three road stops, two railway platforms, two airport gates, eight road vehicles, one three-coach train, one airplane, and dozens of independently controlled people. A stored copy of all 43 city SKUs is available.
- All movement is render-only. The original saved placement anchors are used for inventory and edits. Adding/moving a person preserves unrelated traffic; infrastructure changes safely rebuild the graph.

This is a game simulation rather than a full traffic/pedestrian physics engine. Vehicles stay ground-based; aircraft do not take off. The sample is intentionally fictional.
