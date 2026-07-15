"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { apiUrl } from "@/lib/api";

const ForecastMap = dynamic(() => import("@/components/ForecastMap"), { ssr: false });

interface Ward {
  ward_id: string;
  ward_name?: string;
}

export default function ForecastDashboard() {
  const [horizon, setHorizon] = useState("tonight");
  const [ward, setWard] = useState("All Wards");
  const [forecastData, setForecastData] = useState<any[]>([]);
  const [geojsonData, setGeojsonData] = useState<any>(null);
  const [wardsList, setWardsList] = useState<Ward[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch ward list on mount (F9)
  useEffect(() => {
    const fetchWards = async () => {
      try {
        const res = await fetch(apiUrl("/api/v1/wards"));
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.features) {
          const wards = data.features.map((f: any) => ({
            ward_id: f.properties?.ward_id || "",
            ward_name: f.properties?.ward_name || "",
          }));
          setWardsList(wards);
        }
      } catch {
        // Silently fail - wards dropdown will just have "All Wards"
      }
    };
    fetchWards();
  }, []);

  // Fetch forecast table data
  useEffect(() => {
    const fetchForecast = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(apiUrl(`/api/v1/forecast?horizon=${horizon}`));
        if (!res.ok) throw new Error("Failed to fetch forecast data");
        const data = await res.json();
        setForecastData(Array.isArray(data) ? data : data.forecasts || data.wards || []);
      } catch (err: any) {
        setError(err.message || "An error occurred");
      } finally {
        setIsLoading(false);
      }
    };
    fetchForecast();
  }, [horizon]);

  // Fetch GeoJSON for the map (F1)
  useEffect(() => {
    const fetchGeoJSON = async () => {
      try {
        const res = await fetch(apiUrl(`/api/v1/forecast/geojson?horizon=${horizon}`));
        if (!res.ok) throw new Error("Failed to fetch geojson");
        const data = await res.json();
        setGeojsonData(data);
      } catch {
        // Map will remain empty
      }
    };
    fetchGeoJSON();
  }, [horizon]);

  return (
    <div style={{ padding: "40px", maxWidth: "1200px", margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "32px", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <h1 style={{ fontSize: "2.5rem", marginBottom: "8px" }}>Forecast Dashboard</h1>
          <p className="text-secondary">Predictive risk analysis across Kolkata.</p>
        </div>
        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          <select 
            className="glass-panel" 
            style={{ padding: "8px 16px", color: "var(--text-primary)", outline: "none" }}
            value={ward}
            onChange={(e) => setWard(e.target.value)}
          >
            <option value="All Wards">All Wards</option>
            {wardsList.map((w) => (
              <option key={w.ward_id} value={w.ward_id}>
                {w.ward_name ? `${w.ward_name} (${w.ward_id})` : w.ward_id}
              </option>
            ))}
          </select>
          <div className="glass-panel" style={{ display: "flex", padding: "4px", gap: "4px" }}>
            {["tonight", "tomorrow", "weekend"].map((h) => (
              <button 
                key={h}
                className={`btn ${horizon === h ? "btn-primary" : ""}`} 
                style={{ padding: "8px 16px", borderRadius: "4px" }}
                onClick={() => setHorizon(h)}
              >
                {h.charAt(0).toUpperCase() + h.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
        {/* Choropleth Map — F1 */}
        <div className="glass-panel glow-effect" style={{ minHeight: "500px", position: "relative", overflow: "hidden", padding: 0 }}>
          <ForecastMap geojsonData={geojsonData} />
          <div style={{ position: "absolute", bottom: "16px", right: "16px", background: "rgba(0,0,0,0.6)", padding: "4px 8px", borderRadius: "4px", fontSize: "0.8rem", color: "var(--color-warning)", zIndex: 1000 }}>
            * Modeled / Illustrative Data
          </div>
          {/* Legend */}
          <div style={{ position: "absolute", bottom: "16px", left: "16px", background: "rgba(0,0,0,0.7)", padding: "10px 14px", borderRadius: "8px", zIndex: 1000, fontSize: "0.75rem" }}>
            <div style={{ marginBottom: "6px", fontWeight: "bold" }}>Risk Level</div>
            {[
              { color: "#fee5d9", label: "Very Low" },
              { color: "#fcae91", label: "Low" },
              { color: "#fb6a4a", label: "Moderate" },
              { color: "#de2d26", label: "High" },
              { color: "#a50f15", label: "Very High" },
            ].map((item) => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
                <div style={{ width: "14px", height: "10px", borderRadius: "2px", background: item.color }} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div className="glass-panel" style={{ flex: 1, overflowY: "auto" }}>
            <h3 style={{ marginBottom: "16px", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "12px" }}>Top Highest-Risk Wards</h3>
            
            {isLoading && <p className="text-muted">Loading forecast...</p>}
            {error && <p style={{ color: "var(--color-danger)" }}>{error}</p>}
            
            {!isLoading && !error && forecastData.length === 0 && (
              <p className="text-muted">No forecast data available.</p>
            )}

            {!isLoading && !error && forecastData.length > 0 && (
              <ul style={{ listStyle: "none", padding: 0 }}>
                {forecastData.slice(0, 10).map((w: any, i: number) => (
                  <li key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <span>{w.ward_name ? `${w.ward_name} (${w.ward_id})` : w.ward_id}</span>
                    <span style={{ color: "var(--color-danger)", fontWeight: "bold" }}>{w.risk_score != null ? `${w.risk_score.toFixed(1)}` : "N/A"}</span>
                  </li>
                ))}
              </ul>
            )}
            <div style={{ marginTop: "16px", fontSize: "0.8rem", color: "var(--color-warning)", textAlign: "right" }}>
              * Modeled / Illustrative Data
            </div>
          </div>
          <div className="glass-panel" style={{ height: "150px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center" }}>
              <h4>Trend Sparkline</h4>
              <p className="text-muted" style={{ fontSize: "0.9rem" }}>Chart placeholder</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
