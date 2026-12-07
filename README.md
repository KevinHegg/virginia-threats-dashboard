# Virginia Threats Over Time: independent research view

[Open the dashboard](https://kevinhegg.github.io/virginia-threats-dashboard/). The charts load automatically. Explore map markers and county shading, time windows and cumulative playback, annual trends, threat signals by decade, and outcome reference matches.

The site uses a December 2026 snapshot of independently sourced research. It is not a complete count of historical incidence. Only documented entries are counted. Target counts are person-within-episode records, not necessarily unique people.

`data.json` contains only the counts and map geometry needed by the charts. The repository does not contain the underlying workbook or internal identifiers and research notes. Map locations are approximate. Geography: U.S. Census Bureau 2024 Cartographic Boundary Files.

The public episode table adds event date, jurisdiction, threat signals, people targeted, review status, and discovery credit. Search terms can span fields, and the table can be filtered by credit and newspaper. `episodes.json` includes recorded historical target names and representative public newspaper links. Dot, Muse and Claude assisted discovery or compilation. Direct primary-source review is labeled separately, and multiple discovery credits can apply to one episode.

`event_date` is an event date in `YYYY-MM-DD` format. Use `00` for an unknown month or day. The date is based on matched independent event records. Dates known only as a report date or a bound appear at the supported precision. The original numeric `year` still supports yearly aggregates.

`name_verified` is a boolean for each episode. True means reviewed newspaper evidence identifies every person counted in that episode by the listed name (which may be a surname only). False also covers incomplete or conflicting evidence and episodes not yet reviewed. This field does not verify the episode date, the reported allegations, or the underlying outcome.

The newspaper chart counts each identified publication once per episode, across all linked newspaper citations, not just the one shown in the table.

The map defaults to Markers. The Both view overlays approximate town markers on county shading without plotting county-only cases as pins. It uses the same timeline and filters as the other views.


## Newspaper article catalog

[newspaper-articles.csv](newspaper-articles.csv) contains 871 newspaper citation records linked to 499 of the 508 public episodes. It combines the dashboard citations with additional newspaper references from the independent citation register and the mob-race and name reviews. Some links identify a newspaper page containing several items. Confirm the relevant item and its boundaries on the page before transcribing it. A citation marked `episode_match_questioned` or `issue_date_questioned` requires a source check.

Select an episode’s article count to open its cards. Use **Article** for the newspaper clipping and source links, or **Transcript** for the text. The dashboard labels missing transcripts as queued. Use **Previous** and **Next** to browse the episode’s citations from either tab.

- Join `episode_id` to `episodes.json`. Keep each assigned ID with its episode as the dataset changes. Use a separate article record for each episode that the same item describes. Preserve `article_record_id` when updating an existing record.
- `link` is the preferred access link. `source_link` points to a known newspaper scan, facsimile, or archival newspaper page. `alternate_links` lists other locations for the citation, separated by ` | `.
- `publication_date` is the issue date. `page_number` records the page cited in the bibliography. `page_sequence` records the digital image or leaf position. These can differ. Blank fields indicate unavailable metadata.
- `catalog_sources` identifies the citation registers that supplied a row. `transcript` stores article text with its headline and paragraph breaks. `transcript_status` is `available` or `pending`. `clipping_paths` lists any public repository images, separated by ` | ` and in reading order. Files in `clippings/` reproduce the linked public newspaper images.

[newspaper-article-leads.csv](newspaper-article-leads.csv) lists 329 episode and publication pairs that still lack an identified issue. A publication lead can point to one or more reports. An episode can have both identified citations and leads.
