# Virginia Threats Over Time: independent research view

Interactive county map and location markers, time window and cumulative playback, annual episode counts, threat signals by decade, and a target-outcome table. It displays observations from a research register, not a complete count of historical incidence. Episode and target counts are different units.

Open `index.html` directly or host these static files. Choose the separately provided dashboard snapshot when prompted. The browser reads the file locally: it is not uploaded, stored by the app, or bundled with this repository. The snapshot contains derived counts and place geometry, not the research workbook. Do not commit snapshots, case records, workbooks, or provenance tables.

The chart snapshot uses `virginia-threats-dashboard-v1`, with `counties`, `base` (nonprovisional episodes), and `wide` (full eligible cohort). Each row represents a chart cell, with episode and target totals, outcome counts, year, geographic placement, and a bitmask of coded signals. Some episodes cannot be mapped. Place geometry: U.S. Census Bureau 2024 cartographic boundaries.
