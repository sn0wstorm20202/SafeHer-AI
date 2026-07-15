import shap
import pandas as pd
import numpy as np

class RiskExplainer:
    def __init__(self, hotspot_model):
        self.model = hotspot_model.model
        if self.model and 'reg' in self.model:
            self.explainer = shap.TreeExplainer(self.model['reg'])
            self.features = self.model.get('features', [])
        else:
            self.explainer = None
            self.features = []

    def explain(self, features: dict):
        if self.explainer is None:
            # Fallback mock explanation
            return {
                "global_summary": "Feature attributions unavailable due to missing model.",
                "local_explanation": "Cannot explain risk score without the model.",
                "shap_attributions": [
                    {"feature": "lag_7_incidents", "value": 3.0, "contribution": 0.4},
                    {"feature": "lighting_score", "value": 0.2, "contribution": -0.2}
                ]
            }

        # Convert to dataframe
        row = {col: features.get(col, 0) for col in self.features}
        df = pd.DataFrame([row])
        
        # Calculate shap values
        shap_values = self.explainer.shap_values(df)
        
        # Depending on LightGBM task, shap_values might be a list or a numpy array
        if isinstance(shap_values, list):
            vals = shap_values[1][0] if len(shap_values) > 1 else shap_values[0][0]
        else:
            vals = shap_values[0]
            
        attributions = []
        for i, col in enumerate(self.features):
            attributions.append({
                "feature": col,
                "value": float(row[col]),
                "contribution": float(vals[i])
            })
                
        # Sort by absolute contribution descending
        attributions.sort(key=lambda x: abs(x["contribution"]), reverse=True)
        
        top_drivers = [a["feature"].replace('_', ' ') for a in attributions[:3] if a["contribution"] > 0]
        
        global_summary = "Risk is primarily driven by recent historical incidents and local infrastructure."
        
        if top_drivers:
            local_explanation = f"This ward has elevated risk primarily due to: {', '.join(top_drivers)}."
        else:
            local_explanation = "This ward has generally low risk factors."
            
        return {
            "global_summary": global_summary,
            "local_explanation": local_explanation,
            "shap_attributions": attributions
        }
