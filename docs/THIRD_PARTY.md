# Sources and third-party assets

- Geographic projection, clustering, basemap configuration and map rendering patterns are reused or adapted from the user's NextMove project. Revision and file provenance are in design.md.
- Company SVG marks: [Simple Icons](https://github.com/simple-icons/simple-icons/tree/4d29a35c954699b389a834aacc97dd6e7e74143c/icons), revision `4d29a35c954699b389a834aacc97dd6e7e74143c`, [CC0-1.0](https://github.com/simple-icons/simple-icons/blob/4d29a35c954699b389a834aacc97dd6e7e74143c/LICENSE.md). Marks identify the example companies; their trademarks remain their owners'. They are used descriptively and imply no affiliation.
- Maps: Esri ArcGIS raster basemaps. Attribution is visible on the map and changes with the selected ground. Map data includes Esri, HERE, Garmin, OpenStreetMap and the imagery providers identified by each ground. Production traffic terms and provider selection are a backend-phase decision.
- Typography uses the operating system font stack. The interface does not download or redistribute Apple fonts or third-party web fonts.
- Interface icons: lucide-react, ISC license.
- Component library: Material UI, MIT license. Dependency license texts remain in their respective packages.

The NextDoor.Company reference supplied product-pattern research only. Its source, imagery and hiring database are not distributed here.

- Six dated public Monzo/Deliveroo Greenhouse posting snapshots are summarised in EzJobs with original role URLs and provenance; see [posting sources](posting-sources.md). The landing/login spatial graphics are original code-native UI, not copied reference images.

- London city-wide geographic display layout is inspired by NextMove `src/lib/geo/scatter.ts` and its geographic hub approach. EzJobs uses a server-side deterministic implementation with London-only land-area bounds, retains city-level uncertainty and preserves source-located office positions. No NextMove private candidate or application data is used.

- Job index: town names and coordinates from [GeoNames](https://www.geonames.org/) (CC BY 4.0), some employer websites from [Wikidata](https://www.wikidata.org/) (CC0) and candidate board addresses from a pinned copy of [ats-scrapers](https://github.com/kalil0321/ats-scrapers), read as data only. Credits are on the About page.
