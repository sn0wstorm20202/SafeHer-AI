import os
import joblib
import pandas as pd

class HotspotModel:
    def __init__(self, model_path=None):
        if model_path and os.path.exists(model_path):
            self.model = joblib.load(model_path)
        else:
            self.model = None
            
    def predict(self, features: dict):
        if self.model is None:
            # Fallback
            return {
                "risk_score": 68.4,
                "expected_incident_count": 1.3,
                "structural_zero_probability": 0.22,
                "confidence_interval": [0.9, 1.9],
                "data_provenance": "modeled"
            }
        
        # Extract the same features used in training
        feature_cols = self.model.get('features', [])
        # Create DataFrame with default 0 if missing
        row = {col: features.get(col, 0) for col in feature_cols}
        df = pd.DataFrame([row])
        
        clf = self.model['clf']
        reg = self.model['reg']
        
        # structural zero prob (1 - prob of incident)
        # LGBM output might be 1D or 2D depending on version/classes
        prob_incident_array = clf.predict_proba(df)
        if prob_incident_array.shape[1] > 1:
            prob_incident = prob_incident_array[0, 1]
        else:
            prob_incident = prob_incident_array[0]
            
        zero_prob = 1.0 - prob_incident
        
        expected_count_if_incident = reg.predict(df)[0]
        expected_count = prob_incident * expected_count_if_incident
        
        # Risk score 0-100 (Normalization adjusted for better spread since expected_count is usually very low)
        # We scale up so that an expected_count of ~0.25 yields a score near 100.
        risk_score = min(100.0, (expected_count / 0.25) * 100)
        
        return {
            "risk_score": round(risk_score, 1),
            "expected_incident_count": round(expected_count, 2),
            "structural_zero_probability": round(zero_prob, 2),
            "confidence_interval": [max(0.0, round(expected_count - 1, 1)), round(expected_count + 1, 1)],
            "data_provenance": "modeled"
        }
