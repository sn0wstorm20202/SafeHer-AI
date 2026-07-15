class WSIEngine:
    def __init__(self):
        # AHP-derived weights from the PRD (sum to 1.0)
        self.weights = {
            'crime_rate': 0.35,
            'police_presence': 0.20,
            'street_lighting': 0.15,
            'public_transport': 0.12,
            'community_reports': 0.10,
            'cctv_coverage': 0.08
        }

    def compute_wsi(self, factors: dict):
        """
        Computes the raw WSI for a single ward using weighted geometric
        aggregation.

        factors: dict of components normalized between 0.01 and 1.0.
                 Higher values mean 'safer' (e.g. crime_rate is inverted so a
                 low-crime ward has a high value here).
        """
        safe_factors = {k: max(0.01, min(1.0, v)) for k, v in factors.items()}

        product = 1.0
        for key, weight in self.weights.items():
            val = safe_factors.get(key, 0.5)
            product *= (val ** weight)

        wsi_score = product * 100.0
        return round(wsi_score, 1)

    def compute_all(self, ward_components: dict):
        """
        Compute a *relative* Women's Safety Index across every ward.

        A raw geometric mean of six mid-range factors compresses every ward
        into a narrow band (~55-70), which makes the dashboard look like every
        ward is identical. Following the OECD Composite Indicator Handbook, we
        turn the raw scores into a relative index by min-max normalizing them
        across the city into an interpretable band. This preserves the ranking
        and the geometric weighting while making genuine differences visible.

        ward_components: {ward_id: {component: value, ...}, ...}
        returns:         {ward_id: relative_wsi_float, ...}
        """
        raw = {wid: self.compute_wsi(comp) for wid, comp in ward_components.items()}
        if not raw:
            return {}

        values = list(raw.values())
        lo, hi = min(values), max(values)

        # Target display band for the relative index. We avoid 0/100 extremes
        # so the worst ward isn't "0 safety" and the best isn't "perfectly safe".
        band_lo, band_hi = 18.0, 95.0

        scaled = {}
        for wid, val in raw.items():
            if hi > lo:
                norm = (val - lo) / (hi - lo)
            else:
                norm = 0.5
            scaled[wid] = round(band_lo + norm * (band_hi - band_lo), 1)
        return scaled
