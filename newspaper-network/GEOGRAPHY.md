# Newspaper geography authority

The geography layer is independent of episode geography. Original citation labels, URLs, transcripts and clippings remain unchanged.

- `newspaper-authority.json`: stable publication IDs, canonical titles, exact aliases, observed catalog identifiers, source links and review status. Some historical newspaper title sequences are represented by one publication family for mapping; do not treat the IDs as fully certified serial catalog records. Observed years describe citations in the seed dataset, not verified publication runs.
- `publication-places.json`: town IDs, state, modern map area and coordinates. Town centers reuse existing dashboard anchors; other coordinates are explicitly labeled county or independent-city anchors. Modern administrative areas are not claims about historical jurisdiction.
- `article-geography-overrides.json`: reviewed exceptions, including the Roanoke Times reprint.
- `geography-audit.json`: generated counts, unresolved citations and unmatched/ambiguous lead labels.

## Resolution and review

The resolver uses article overrides first, then a recognized identifier in the primary citation URL, then exact normalized aliases. Conflicts between known identifiers and aliases abstain; recorded publication date bounds are enforced when available. Alternate links are preserved but are not treated as identity evidence because a reprint may link to another newspaper.

Status meanings:

- `catalog_supported`: an authority or specific source supports the publication/location identification; not necessarily issue-level verification.
- `inherited`: migrated existing location; needs independent bibliographic review.
- `provisional`: a proposed identity or location awaiting confirmation; not mapped.
- `unresolved` / `conflicting`: insufficient or conflicting evidence; not mapped.

The initial register covers all 147 observed raw article labels. It is not a fully independently verified newspaper directory. The remaining lead-only labels are listed in the audit but are not counted as cited reports.

## Rebuild and test

From repository root:

```sh
python3 newspaper-network/build_data.py
python3 -m unittest discover -s newspaper-network -p 'test_geography.py'
```

Inspect the generated audit and the data diff before deploying. Verify the article and episode counts and original evidence fields remain unchanged. Add new titles or identifiers to the register instead of adding substring rules. Where the exact location is not known, do not use the episode town as a substitute. Replace county anchors with reviewed town-center coordinates in the same dashboard projection when available.
