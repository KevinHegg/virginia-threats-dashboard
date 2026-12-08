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


## Newspaper Network

[Open the Newspaper Network](https://kevinhegg.github.io/virginia-threats-dashboard/newspaper-network/#network). It is a separate page in `newspaper-network/`, linked from the top of the dashboard, with four views:

- **Network** draws a line from each place where someone was threatened to the town whose newspaper printed it, and plays the years from first to last while the names of the people threatened pass above and below the map. It also lists reports that reuse another paper's wording.
- **Names** sets a front page from the reports themselves, one story per episode, headed by the people threatened. Choosing a name opens that person's reports in date order, with transcripts, clippings and source links.
- **Language** counts recurring subjects, shows who is named with a title or a race label, and lines up every use of a chosen word in context.
- **About** gives counts and reading cautions.

The page reads `newspaper-network/data.json`. Rebuild that file after the catalog changes:

    python3 newspaper-network/build_data.py

A GitHub Action, `.github/workflows/rebuild-newspaper-network.yml`, does this automatically: whenever one of the source files below changes on `main`, it reruns the script and commits the new `data.json`. It can also be started by hand from the Actions tab. The script uses only the Python standard library. It reads `episodes.json`, `newspaper-articles.csv`, `newspaper-article-leads.csv` and `data.json` from the repository root.

- `machine-read-transcripts.json` holds optical character recognition text for clippings that have no catalog transcript. It is unproofed and contains misread letters. The page labels these reports machine-read. A transcript in `newspaper-articles.csv` always takes precedence, so an entry can be removed once the catalog has a proofed transcript.
- A newspaper is placed on the map by matching its title against the `PAPER` list in the script. That list has not been reviewed. Papers printed outside Virginia are listed in `FAR` and are not drawn.
- `neighbour-states.json` holds outlines of the surrounding states, fitted to the dashboard's map coordinates from the U.S. Census Bureau cartographic boundaries distributed in the `us-atlas` package.
- Lines on the network show which town's paper printed news from which place. They are not telegraph routes and do not show one paper copying another.
- Fonts in `newspaper-network/fonts/` are League Gothic and Old Standard TT, both under the SIL Open Font License.
