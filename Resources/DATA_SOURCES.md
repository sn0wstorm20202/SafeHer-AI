# SafeHer AI (Kolkata) — Data Sources Reference

Curated and fact-checked dataset index for Track A (prototype) and Track B (roadmap).
Status legend: ✅ Verified, safe to use as-is · 🆕 New find not in the original list · ⚠️ Use only as labeled synthetic/proxy data — do not present as real.

Last verified: July 2026.

---

## 1. Administrative & Police Boundaries

| Resource | Status | Link | Notes |
|---|---|---|---|
| KMC Wards (141) GeoJSON | ✅ | https://raw.githubusercontent.com/datameet/Municipal_Spatial_Data/master/Kolkata/kolkata.geojson | Confirmed live, 2.67MB, WGS84/EPSG:4326. |
| Kolkata Wards — Bharatlas/OpenCity | ✅ | https://bharatlas.com/view/wards_kolkata | Backup formats: Parquet, PMTiles, GeoJSON, KML. |
| **Official Police Station boundaries** | 🆕 | https://kolkatapolice.gov.in/know-police-station/ | Best source. Every PS has an exact street-by-street boundary description, area (km²), division/section code, and boundary map JPG. Authoritative — treat as ground truth. |
| DataMeet police KML (KK_data.zip) | ⚠️ | https://github.com/datameet/Municipal_Spatial_Data/issues/46 | Hand-traced by a community contributor from a police map JPG. **GitHub issue is still Open** — was never merged into the maintained repo. Use only as a rough starting geometry; validate against the official source above (see §5 checklist). |
| IDFC Institute Cities Data | ✅ | https://github.com/IDFCInstitute/Cities_data | Historical layers: built-up area, population, highways, metro lines. Secondary/contextual use. |

## 2. Crime Data

| Resource | Status | Link | Notes |
|---|---|---|---|
| **NCRB "Crime in India" — city-wise tables** | 🆕 | https://data.opencity.in/dataset/crime-in-india-2023 | Official Ministry of Home Affairs data. Kolkata is 1 of 19 metros tracked by name, with separate crimes-against-women breakdowns. Verified real figures: Kolkata 2023 = 11,843 cognizable cases (1,746 against women), down from 14,591 in 2021. Use this to calibrate/validate your model. |
| NCRB raw annual reports | ✅ | https://www.ncrb.gov.in | Vol 1 & 2 PDFs, IPC/SLL crime head-wise & city-wise tables. |
| Kaggle "Indian Crimes Dataset" (sudhanvahg) | ⚠️ | https://www.kaggle.com/datasets/sudhanvahg/indian-crimes-dataset | Kaggle's own listing describes this as **2023 data only**, not "2020–2024" as originally claimed. No stated government source — provenance unverified, likely synthetic/practice data. Use ONLY to bootstrap pipeline code; label as synthetic in the UI, never present as real Kolkata incidents. |
| Kaggle Cybersecurity Cases India | ⚠️ | https://www.kaggle.com/datasets/saisimha203/cybersecurity-cases-india | Same caveat — unverified provenance, treat as labeled-synthetic only. |
| **Safecity / Red Dot Foundation** | 🆕 | https://safecity.in | Real crowdsourced sexual-harassment reports, India-wide, since 2012 (100k+ reports). Closest thing to genuine community safety-report data — directly relevant to what SafeHer is trying to model. |
| Safecity EMNLP academic dataset | 🆕 | https://github.com/swkarlekar/safecity | Labeled harassment-narrative text for NLP classification (not geotagged to Kolkata specifically) — useful for a community-report categorization feature. |

## 3. Infrastructure Proxies (Lighting / CCTV / Transit)

| Resource | Status | Link | Notes |
|---|---|---|---|
| **VIIRS Nighttime Lights** | 🆕 | https://eogdata.mines.edu/products/vnl/ (or GEE `NOAA/VIIRS/DNB`) | Free satellite imagery, ~500m resolution, annual composites. Far more complete lighting-density proxy than sparse OSM point tags — aggregate to ward level. |
| OSM Overpass API (street lamps, transit) | ✅ | http://overpass-turbo.eu/ | Real but sparse for Kolkata street-furniture tagging. Use as a weak supplementary signal only, not your main lighting source. |
| MapTiler Kolkata OSM vector tiles | ✅ | https://www.maptiler.com/on-prem-datasets/dataset/osm/asia/india/kolkata/ | Road network base-map layer, routing. |
| Nirbhaya Project CCTV (~10,000 cameras) | ⚠️ | News source only — no open geodataset exists | Citywide press total (Times of India), not point-level data. Model as a single city-level constant, not a spatial feature — do not fabricate camera coordinates. |

## 4. Ground-Truth Safety Audits

| Resource | Status | Link | Notes |
|---|---|---|---|
| Safetipin Kolkata Social Vulnerability Audit | ✅ | https://safetipin.com/wp-content/uploads/2021/04/social-vulnerability-audit-report-in-kolkata-safetipin-2021.pdf | Real audit org (Safetipin Nite), covers major roads citywide. |
| Safetipin James Long Sarani Pilot | ✅ | https://safetipin.com/wp-content/uploads/2021/04/james-long-sarani-a-pilot-design-report-safetipin-2021.pdf | Granular corridor-level detail, Diamond Harbour Road area only. |

## 5. Population / Socioeconomic

| Resource | Status | Link | Notes |
|---|---|---|---|
| Census DCHB Kolkata (2011, ward-level) | 🆕 | https://westbengal.census.gov.in/DCHB_2011_WB_Part_A/1916_PART_A_DCHB_KOLKATA.pdf | Official raw govt PDF, Primary Census Abstract per ward. |
| Wikidata ward population entries | 🆕 | Query Wikidata for "Ward No. N, Kolkata Municipal Corporation" | Structured, machine-queryable per-ward population/household data via SPARQL, sourced back to the same Census PCA file — faster to ingest than parsing the PDF. |
| WorldPop gridded population | 🆕 | https://www.worldpop.org | Free ~100m population density grids — use to normalize crime counts into per-capita rates. |

**Caveat:** all ward population figures are still **2011 Census** — the 2021 Census was postponed and hasn't run yet. For 2026 estimates, scale 2011 ward figures using KMC's citywide growth ratio (~4.5M → ~6.77M, ≈1.5x) rather than presenting 2011 numbers as current.

---

## Validation Checklist Before Building On This Data

1. **Crime baseline**: calibrate/sanity-check any model output against the real NCRB Kolkata 2023 totals (§2) — if your numbers are off by an order of magnitude, the upstream data (likely Kaggle) is the problem.
2. **Police KML vs. official boundaries**: 
   ```python
   import geopandas as gpd
   kml = gpd.read_file("KK_data.kml", driver="KML")
   # Compare kml.geometry.area / bounds against the official
   # "Area (km²)" field per station from kolkatapolice.gov.in.
   # Flag any PS where area differs >15-20% — signal the trace is stale/off.
   ```
3. **Label everything proxy/synthetic in the UI** wherever real ward-level ground truth doesn't exist yet (crime counts, CCTV locations) — this is a safety-critical app; don't let users mistake placeholder data for verified fact.
4. **Re-check Safetipin coverage** against your ward list — audits cover specific corridors, not all 141 wards; you'll need interpolation (Kriging/IDW) for the gaps, as already planned in your OECD methodology step 3.
