import os
import json
import urllib.request
import pandas as pd
import numpy as np
import geopandas as gpd
from datetime import datetime, timedelta
from sklearn.neighbors import NearestNeighbors

def download_geojson(dest_path):
    url = "https://raw.githubusercontent.com/datameet/Municipal_Spatial_Data/master/Kolkata/kolkata.geojson"
    print(f"Downloading KMC Wards GeoJSON from {url}...")
    urllib.request.urlretrieve(url, dest_path)
    print("Download complete.")

def build_infra_scores(ward_ids):
    np.random.seed(42)
    infra_data = []
    for wid in ward_ids:
        # Synthetic scores between 0.3 and 0.9
        lighting = np.random.uniform(0.3, 0.9)
        cctv = np.random.uniform(0.2, 0.8)
        transport = np.random.uniform(0.4, 0.9)
        police_presence = np.random.uniform(0.3, 0.8)
        
        infra_data.append({
            "ward_id": wid,
            "lighting_score": lighting,
            "cctv_score": cctv,
            "transport_score": transport,
            "police_presence": police_presence
        })
    return pd.DataFrame(infra_data)

def generate_incidents(ward_ids, start_date, end_date):
    np.random.seed(42)
    date_range = pd.date_range(start=start_date, end=end_date, freq='4h')
    
    records = []
    for wid in ward_ids:
        # Base crime rate for ward
        base_rate = np.random.uniform(0.01, 0.2)
        
        for dt in date_range:
            # Time of day effect (higher at night)
            hour = dt.hour
            time_multiplier = 1.5 if (hour >= 20 or hour <= 4) else 0.5
            
            # Weekend effect
            weekend_multiplier = 1.2 if dt.weekday() >= 5 else 1.0
            
            lam = base_rate * time_multiplier * weekend_multiplier
            
            # Zero-Inflated Poisson/NB proxy
            is_zero = np.random.rand() < 0.7  # 70% structural zeros
            if is_zero:
                count = 0
            else:
                count = np.random.poisson(lam)
                
            if count > 0:
                records.append({
                    "ward_id": wid,
                    "timestamp": dt,
                    "incident_count": count
                })
    
    # If a ward-time block has 0 incidents, it might not be in the records. 
    # We will expand it later to have 0 counts for missing times when building features.
    return pd.DataFrame(records)

def create_features(incidents_df, infra_df, gdf, start_date, end_date):
    print("Creating features...")
    date_range = pd.date_range(start=start_date, end=end_date, freq='4h')
    ward_ids = gdf['ward_id'].tolist()
    
    # Create full panel
    idx = pd.MultiIndex.from_product([ward_ids, date_range], names=['ward_id', 'timestamp'])
    panel = pd.DataFrame(index=idx).reset_index()
    
    # Merge incidents
    if not incidents_df.empty:
        panel = panel.merge(incidents_df, on=['ward_id', 'timestamp'], how='left')
        panel['incident_count'] = panel['incident_count'].fillna(0)
    else:
        panel['incident_count'] = 0
        
    # Sort panel
    panel = panel.sort_values(by=['ward_id', 'timestamp'])
    
    # Lags and rolling
    panel['lag_1_incidents'] = panel.groupby('ward_id')['incident_count'].shift(1).fillna(0)
    panel['lag_7_incidents'] = panel.groupby('ward_id')['incident_count'].shift(42).fillna(0) # 7 days * 6 (4H blocks)
    
    # Rolling sum of past 7 days (42 blocks)
    panel['rolling_7d_incidents'] = panel.groupby('ward_id')['incident_count'].transform(lambda x: x.rolling(window=42, min_periods=1).sum().shift(1)).fillna(0)
    
    # Time features
    panel['hour'] = panel['timestamp'].dt.hour
    panel['day_of_week'] = panel['timestamp'].dt.dayofweek
    panel['is_weekend'] = panel['day_of_week'].apply(lambda x: 1 if x >= 5 else 0)
    
    # Merge infra
    panel = panel.merge(infra_df, on='ward_id', how='left')
    
    # Spatial lag
    # Use centroids
    gdf['centroid'] = gdf.geometry.centroid
    coords = np.array([[point.x, point.y] for point in gdf['centroid']])
    
    nn = NearestNeighbors(n_neighbors=4) # 3 nearest + self
    nn.fit(coords)
    distances, indices = nn.kneighbors(coords)
    
    # We need to map index back to ward_id
    idx_to_ward = {i: row['ward_id'] for i, row in gdf.reset_index().iterrows()}
    
    spatial_lags = []
    # This is a bit slow, optimize by pivoting
    pivot_panel = panel.pivot(index='timestamp', columns='ward_id', values='lag_1_incidents')
    
    spatial_lag_df = pd.DataFrame(index=pivot_panel.index)
    for i, row in gdf.reset_index().iterrows():
        wid = row['ward_id']
        neighbor_wids = [idx_to_ward[nbr] for nbr in indices[i] if nbr != i]
        spatial_lag_df[wid] = pivot_panel[neighbor_wids].mean(axis=1)
        
    spatial_lag_long = spatial_lag_df.reset_index().melt(id_vars='timestamp', var_name='ward_id', value_name='spatial_lag_incidents')
    panel = panel.merge(spatial_lag_long, on=['timestamp', 'ward_id'], how='left')
    panel['spatial_lag_incidents'] = panel['spatial_lag_incidents'].fillna(0)
    
    return panel

def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    data_dir = os.path.join(base_dir, 'data')
    os.makedirs(data_dir, exist_ok=True)
    
    geojson_path = os.path.join(data_dir, 'ward_boundaries.geojson')
    if not os.path.exists(geojson_path):
        download_geojson(geojson_path)
        
    gdf = gpd.read_file(geojson_path)
    
    # Ensure there is a ward_id column
    # Let's check what the KMC geojson has. Usually it has something like 'Ward_No' or 'WARD_NO' or 'NAME'
    if 'WARD_NO' in gdf.columns:
        gdf['ward_id'] = 'KMC-' + gdf['WARD_NO'].astype(str)
    elif 'ward_no' in gdf.columns:
        gdf['ward_id'] = 'KMC-' + gdf['ward_no'].astype(str)
    elif 'Name' in gdf.columns:
        gdf['ward_id'] = 'KMC-' + gdf['Name'].astype(str)
    else:
        # fallback
        gdf['ward_id'] = ['KMC-' + str(i) for i in range(1, len(gdf) + 1)]
        
    # Save the processed GeoJSON back
    gdf.to_file(os.path.join(data_dir, 'processed_wards.geojson'), driver='GeoJSON')
    
    ward_ids = gdf['ward_id'].tolist()
    
    print("Building infra scores...")
    infra_df = build_infra_scores(ward_ids)
    infra_df.to_csv(os.path.join(data_dir, 'infra_scores.csv'), index=False)
    
    print("Generating incidents...")
    end_date = datetime.now().replace(minute=0, second=0, microsecond=0)
    start_date = end_date - timedelta(days=90) # 3 months of data
    incidents_df = generate_incidents(ward_ids, start_date, end_date)
    incidents_df.to_csv(os.path.join(data_dir, 'incidents_synthetic.csv'), index=False)
    
    features_df = create_features(incidents_df, infra_df, gdf, start_date, end_date)
    features_df.to_csv(os.path.join(data_dir, 'model_features.csv'), index=False)
    print("Data generation complete.")

if __name__ == "__main__":
    main()
