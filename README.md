# LaGesse & Stanton family archive

Run `python3 -m http.server 8027 --bind 127.0.0.1` here and visit
[the archive](http://127.0.0.1:8027/). The app fetches JSON, so opening the HTML directly from disk won't work.
No build, server database, tracking, external fonts or runtime packages are required.

## Explore and contribute

- Use **Fan** for Jacob and Shane with their shared ancestors. **Full tree** includes every profile, with dashed connections for inferred links. Hover or focus a card to trace its family. Use **Center** to return to the selected person or ⛶ to fit everyone. Drag either chart and zoom with the wheel or buttons. Click a segment for the person, family and evidence. **Show in tree** centers the chart on that person. **List** shows everyone including siblings and unattached people. Search also recognizes nicknames.
- Use **Edit** to link existing parents or unlink a mistaken relationship. Use **Add parent** for a new person. Mark each uncertain parent **Inferred**. Attach a source on the profile with its author, URL, the exact claim it supports and any conflicts. Small scans are embedded in the exported JSON. Browser storage is limited. Keep original scans separately.
- The top left family menu switches brothers and handles import and export. Changes are local to this browser and origin. Export before clearing browser data. Import replaces the entire local copy. Coordinate between brothers by passing one edited file back and forth. There is no automatic merge.
- To update the shared version, replace `family.json` with an export. The Kansas update adds its new profiles and evidence to first-edition copies and preserves manually changed profile fields. After the upgrade a saved local copy takes precedence over the repository file. Import the latest export to refresh that browser after backing up its edits.
- Run `node --test archive.test.mjs` with Node 20+ before publishing. If everyone included is comfortable with public access, commit the reviewed files, push to GitHub and select the main branch and repository root under Settings → Pages → Deploy from a branch. Treat every file and past public commit as downloadable. Review living people's names, ages, locations, notes and scans before sharing. The app has no access control.

## Look and feel

- **Color means family line.** The chart center's four grandparents each get a color, shared by the charts, lists, timeline and lineage. Relatives take the line of their nearest ancestor. Centering on someone else reassigns the four colors to that person's grandparents. Select a name in the legend to isolate a line. The choice carries into other views.
- Drag, pinch or scroll to explore a chart. Arrow keys pan, `+` and `-` zoom, and `0` fits. Set the number of rings with the slider. Phones start at five. Full tree has a small overview map on wide screens.
- List, Artifacts and Timeline share one filter bar. The timeline bars count events per decade and jump to them. Lines on the map run from a parent's associated place to a child's. France sits off the map.
- Select a scan to open it full screen and zoom. The half circle at the top switches between light and dark.
- Lists load the copies in `assets/thumbs/`. The viewer uses the originals. For a new image in `assets/`, run `cwebp -q 68 -resize 480 0 assets/name.jpg -o assets/thumbs/name.webp`. Without one the app falls back to the original.
- Colors for both themes sit at the top of `style.css`. After changing a script, raise its `?v=` number everywhere it appears.

## Research notebook

The opening account is family testimony. Dates are entered only when recorded. The Summary is a written introduction to the original research. Timeline, profiles, fan, directory and place index use the current data. The map groups the St. Louis area and uses approximate locations, including burial sites. Add marker coordinates in `placeGroups` for new regions.

1. The Kansas family register and sibling notices now identify Dee’s family. For independent confirmation of Bob’s parentage, check the July 8, 1971 and March 13, 1980 issues of the Plainville Times and obtain the 1940 household schedule. Ask David and his siblings for a wedding location, parish, marriage certificate or funeral cards for Francis Robert and Odelia. Search for LaGesse, La Gesse and Lagesse, and for Schroer under both surnames. Start with the couple together. Check any parent names against separate birth or baptismal records and 1930 or 1940 census households. Don't assume they were born where they raised children.
2. Ask Laura and Carol for Frank and Betty's wedding announcement and Frank's funeral notice. Check the October 2016 Jefferson Barracks lead against spouse, daughters and brother. Do not conflate the two Frank entries. Test the suggested Haas and Epple lines independently using records that name Frank and Elizabeth themselves. A sibling notice can miss half or step relationships.
3. Record repository, collection, image or page, transcription, who supplied it and what remains uncertain. Seek at least two discriminators beyond a name, including a relationship. A repost of the same obituary does not count as independent corroboration. Keep conflicting candidates in source notes until resolved.
4. For a starting point use [Missouri Digital Heritage](https://www.sos.mo.gov/mdh/), the [National Archives census collection](https://www.archives.gov/research/census) and the [VA gravesite dataset](https://www.data.va.gov/dataset/National-Cemetery-Administration-Gravesite-Locator/3u66-fxug).

## Files and provenance

- `family.json` contains people keyed by stable IDs, ordered parent IDs, uncertainty flags, sources, short attributed excerpts and links. Preserve the original record order as the written Summary references those entries. Obituary excerpts are plain text, not facsimiles.
- `assets/va.json` contains original rows from the VA public dataset 3u66-fxug. The first two rows are the Sarasota match. The three Missouri rows are leads only. Preserve row order for record references.
- [Julius Hutawa, City of St. Louis (1870)](https://www.loc.gov/item/2005625348/) is a Library of Congress map for context. State outlines derive from [US Atlas](https://github.com/topojson/us-atlas) Census boundaries, simplified to a local SVG.
- `app.mjs` handles views, editing and persistence, `model.mjs` validates relationships and sources, `fan.mjs` and `full-tree.mjs` render the charts, and `panzoom.mjs` moves them. The [reference video](https://x.com/TylerJBeauchamp/status/2135126507156906114) inspired the layout.

## Seven-generation fan

The fan opens with Jacob and Shane in the center, at five generations on phones and seven elsewhere. The outer ring counts occupied positions, including inferred relationships. The plus buttons add parents to known people. Pale sections beyond an unknown ancestor stay inactive until you fill that gap. The bundled archive has 12 of 16 places in generation five, 18 of 32 in six and 24 of 64 in seven.

Compare the two census pages at `#record=fritz1880` and `#record=minnie1880` with `#record=epple1900` and the parents named in `#record=minnie1933`. Follow the Waldeck clues from `#record=bangert1947` to `#record=vasbeck`. Compare the two Patrick Stanton certificates starting at `#record=patrick1915`. The Summary tracks the missing parent links for the current root. On the Kansas side, start with `#record=eva1870`, `#record=berland1880` and `#record=meidlHouse`. The Brisbois parents depend on a biography citing an unchecked baptism. The Meidl family register and the Bohemian reconstruction disagree about Joseph’s mother.

## Kansas and Ferguson additions

The five-generation view includes twelve proposed great-great-grandparents. The Clyde and Prairie Dog Township census scans support four inferred Kansas links. The proposed parents of Frank Sr. are William J. Stanton and Rose Lee O’Laughlin. Start at `#record=frank1910` for the census and newspaper trail. The connection from the child Francis to Rose Haas’s husband still needs a marriage record or family notice. The parents of Rose Haas and William E. Buehrle remain open. The Epple couple is inferred through Lena’s brother. The Catudal line depends on Jacob’s identification of the family in Plainville. Two Oberlin Herald obituaries and the Decatur County family register support the Meitl branch. A contradictory birth account for Joseph Meitl is preserved in his profile. Other possible ancestors stay in research notes.

The two historical Meitl photographs were contributed by Frank Knopp to [Decatur County KSGenWeb](https://www.ksgenweb.org/KSDecatur/photos/meitlfamily.html). Check reuse rights before public distribution. The [1950 census](https://www.archives.gov/developer/1950-census) is the original National Archives image for Kansas, Rooks County, district 82-24, image 29, schedule sheet 27. Lines 4–6 are enlarged in the viewer. The app loads the full scan on demand in the archive.

## Following the Québec line

**Lineage** shows a shortest path from the chart center to an ancestor, even beyond the seven-generation fan. Open a profile, record or lineage and copy the browser address to bookmark it. Links require the same archive data and host. A localhost link works only on a machine serving the app there. Sharing an address never transfers browser-only edits.

The path from Jacob or Shane to Sylvestre Renou includes 13 people. The Kansas identification includes family testimony. The proposed Québec connections draw on compiled genealogies that may share underlying sources. Check parish originals beginning with the Napierville baptism dated November 14, 1860, followed by the three Catudal marriages in 1818, 1793 and 1766. Compare witnesses, aliases and parents. Resolve the Montréal versus Napierville birthplace difference before treating either as established.

The [Chambly entry](https://shgcr.org/wp-content/uploads/Cahier-113-Extrait.pdf#page=7) comes from BMS2000 as reproduced by Diane Desmarais. The [La Rochelle wedding and two Vendée entries](https://cdn.ca.yapla.com/company/CPYzTMIWcEgoOw4JBCqrGZfhP/object/34522/270119.pdf) are reproduced in the Fichier Origine dossier for Mathurine Renou. The app retains the scans with English summaries. Check the archive reproduction terms before public deployment. The 1634 wedding is an index reference only.

## The LaGesse collection

Open **Artifacts** and choose Bob and Dee’s wedding to browse the family site’s collections. The link fragment `#record=clanHome` opens the same entry. Jake’s recording, the shared album, Dee’s four journal files and the paperback listing remain at their original locations. The journal labeled 1974–1978 contains only 18 PDF pages ending in January. The other three volumes each have 186 pages. The journals have not been transcribed in full.

The seven files in `assets/ledgers/` are the family introduction followed by six PDFs in the order of the [family Drive folder](https://drive.google.com/drive/folders/15du3M7PcBoX1jpV-smUFfXJWi0ThwKcl?usp=sharing). They include original handwriting and later annotations. `pages.json` contains the embedded text in physical PDF page order. The reader loads it on demand. A blank query browses the current volume. A search covers all seven and each result links to the local scan. Check handwriting when the transcription is unclear. Keep the PDFs, text index and stable `ledger1` through `ledger7` keys together.

The proposed 16-generation path at `#lineage=jacGuy&root=jacob` runs through Marguerite Dumas. A scan proves an event for the people named in it. The path also depends on linked household reconstructions and compiled Québec genealogies. Check the 1822 marriage, the 1784 La Prairie register image 582, and Jake’s marriage or birth record for the closest unverified connections. The original ledger and the introduction differ by a year on the Kansas move. No parent links were added to the Stanton, Haas or Buehrle gaps from this paternal collection.

### Québec parish registers

Open `#record=chambly1764` to compare both mothers named Félicité with their own marriages in 1731 and 1748. From either brother, `#lineage=marFoy` and `#lineage=marRiv` reach generation twelve. These paths extend beyond the fan. The scans are bundled locally. The notes distinguish indexed readings from discrepancies in the registers, including the father's name at the 1749 baptism and the age at the 1840 burial.

Two lines reach generation fourteen via `#lineage=perMoret` and `#lineage=marDorm`. The 1671 and 1667 weddings identify the families’ French parishes. Locations on the parents’ profiles indicate a family connection to that place, not verified individual birthplaces. Several intermediate relationships in these paths still rely on compiled genealogies.

The Henryville index at `#record=roseHenry` matches the family marriage. Rosalie’s proposed parents depend on sibling profiles. The Saint-Valentin couple at `#record=sur1836` is provisional too. Open `#record=palmer1878` for the ledger page and compare the three Kansas cards. Edward and Joseph Valcore are research leads only.
