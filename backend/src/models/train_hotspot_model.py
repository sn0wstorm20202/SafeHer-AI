import os
import pandas as pd
import lightgbm as lgb
import joblib

def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    data_path = os.path.join(base_dir, 'data', 'model_features.csv')
    artifacts_dir = os.path.join(base_dir, 'artifacts')
    os.makedirs(artifacts_dir, exist_ok=True)
    
    if not os.path.exists(data_path):
        print(f"Data not found at {data_path}. Run synthetic_data_builder.py first.")
        return
        
    print(f"Loading data from {data_path}...")
    df = pd.read_csv(data_path)
    
    target = 'incident_count'
    features = [
        'lag_1_incidents', 'lag_7_incidents', 'rolling_7d_incidents', 
        'hour', 'day_of_week', 'is_weekend',
        'lighting_score', 'cctv_score', 'transport_score', 'police_presence',
        'spatial_lag_incidents'
    ]
    
    X = df[features].fillna(0)
    y = df[target].fillna(0)
    
    # Hurdle model
    y_clf = (y > 0).astype(int)
    
    X_reg = X[y > 0]
    y_reg = y[y > 0]
    
    print("Training classifier...")
    clf = lgb.LGBMClassifier(n_estimators=100, random_state=42)
    clf.fit(X, y_clf)
    
    print("Training regressor...")
    reg = lgb.LGBMRegressor(n_estimators=100, random_state=42, objective='poisson')
    if len(y_reg) > 0:
        reg.fit(X_reg, y_reg)
    else:
        reg.fit(X, y)
        
    model = {
        'clf': clf,
        'reg': reg,
        'features': features
    }
    
    model_out = os.path.join(artifacts_dir, 'hotspot_model.pkl')
    joblib.dump(model, model_out)
    print(f"Model trained and saved to {model_out}")

if __name__ == "__main__":
    main()
