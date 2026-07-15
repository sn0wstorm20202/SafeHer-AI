"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { API_BASE } from "@/lib/api";

const WSIMap = dynamic(() => import("@/components/WSIMap"), { ssr: false });

export default function WSIDashboard() {
  const [searchQuery, setSearchQuery] = useState("KMC-74");
  const [wardId, setWardId] = useState("KMC-74");
  const [wsiData, setWsiData] = useState<any>(null);
  const [wardsGeoJSON, setWardsGeoJSON] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch ward geometries on mount (F2)
  useEffect(() => {
    const fetchWards = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/wards`);
        if (!res.ok) throw new Error("Failed to fetch wards");
        const data = await res.json();
        setWardsGeoJSON(data);
      } catch {
        // Map will remain empty
      }
    };
    fetchWards();
  }, []);

  // Fetch WSI data when ward changes
  useEffect(() => {
    const fetchWSI = async () => {
      if (!wardId) return;
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_BASE}/api/v1/wsi/${wardId}`);
        if (!res.ok) throw new Error("Failed to fetch WSI data");
        const data = await res.json();
        setWsiData(data);
      } catch (err: any) {
        setError(err.message || "An error occurred");
      } finally {
        setIsLoading(false);
      }
    };
    fetchWSI();
  }, [wardId]);

  const handleSearch = () => {
    setWardId(searchQuery.toUpperCase());
  };

  const handleSelectWard = (newWardId: string) => {
    setWardId(newWardId);
    setSearchQuery(newWardId);
  };

  const getComponentScore = (factor: string, idx: number) => {
    if (!wsiData || !wsiData.component_breakdown) return 0;
    return wsiData.component_breakdown[factor] || 0;
  };

  const componentsList = [
    { key: "crime_rate", label: "Crime Rate (Predicted)" },
    { key: "police_presence", label: "Police Presence" },
    { key: "street_lighting", label: "Street Lighting" },
    { key: "public_transport", label: "Public Transport" },
    { key: "community_reports", label: "Community Reports" },
    { key: "cctv_coverage", label: "CCTV Coverage" }
  ];

  return (
    <div style={{ padding: "40px", maxWidth: "1200px", margin: "0 auto" }}>
      <header style={{ marginBottom: "32px" }}>
        <h1 style={{ fontSize: "2.5rem", marginBottom: "8px" }}>Women&apos;s Safety Index</h1>
        <p className="text-secondary">Composite scoring and dimensional breakdown per ward.</p>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
        
        {/* Left Column: Map and Search */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div className="glass-panel" style={{ display: "flex", gap: "16px", alignItems: "center" }}>
            <input 
              type="text" 
              placeholder="Search ward name or ID (e.g., Alipore or KMC-74)" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              style={{ flex: 1, padding: "12px 16px", borderRadius: "8px", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--text-primary)", outline: "none" }} 
            />
            <button className="btn btn-primary" onClick={handleSearch}>Search</button>
          </div>
          {/* Ward Map — F2 */}
          <div className="glass-panel glow-effect" style={{ flex: 1, minHeight: "400px", position: "relative", overflow: "hidden", padding: 0 }}>
            <WSIMap
              geojsonData={wardsGeoJSON}
              selectedWardId={wardId}
              onSelectWard={handleSelectWard}
            />
            <div style={{ position: "absolute", bottom: "16px", right: "16px", background: "rgba(0,0,0,0.6)", padding: "4px 8px", borderRadius: "4px", fontSize: "0.8rem", color: "var(--color-warning)", zIndex: 1000 }}>
              * Modeled / Illustrative Data
            </div>
          </div>
        </div>

        {/* Right Column: Score Breakdown and Comparison */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div className="glass-panel">
            {isLoading ? (
              <div style={{ textAlign: "center", padding: "40px" }}>Loading WSI data...</div>
            ) : error ? (
              <div style={{ color: "var(--color-danger)", padding: "40px" }}>{error}</div>
            ) : wsiData ? (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
                  <div>
                    <h2>{(() => {
                      const feat = wardsGeoJSON?.features?.find((f: any) => f.properties?.ward_id === wardId);
                      const name = feat?.properties?.ward_name;
                      return name ? `${name} (${wardId})` : wardId;
                    })()}</h2>
                  </div>
                  <div style={{ background: "var(--color-safe)", color: "var(--bg-night)", padding: "8px 16px", borderRadius: "20px", fontWeight: "bold", fontSize: "1.2rem" }}>
                    WSI: {wsiData.wsi_score != null ? wsiData.wsi_score.toFixed(1) : "N/A"}
                  </div>
                </div>
                
                <h4 style={{ marginBottom: "16px", color: "var(--text-secondary)" }}>Component Breakdown</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "16px" }}>
                  {componentsList.map((comp, idx) => {
                    const score = getComponentScore(comp.key, idx);
                    return (
                      <div key={idx}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem", marginBottom: "4px" }}>
                          <span>{comp.label}</span>
                          {/* F7: Fixed 0-1 scale display */}
                          <span>{(score * 100).toFixed(0)}%</span>
                        </div>
                        <div style={{ width: "100%", background: "rgba(255,255,255,0.1)", height: "6px", borderRadius: "3px" }}>
                          {/* F7: Fixed bar width to use score * 100 */}
                          <div style={{ width: `${Math.min(100, Math.max(0, score * 100))}%`, background: "var(--gradient-primary)", height: "100%", borderRadius: "3px", transition: "width 0.3s ease" }}></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div style={{ padding: "40px", textAlign: "center", color: "var(--text-muted)" }}>Search for a ward to see its WSI.</div>
            )}
            <div style={{ fontSize: "0.8rem", color: "var(--color-warning)", textAlign: "right", marginTop: "16px" }}>
              * Modeled / Illustrative Data
            </div>
          </div>

          <div className="glass-panel" style={{ height: "150px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ textAlign: "center" }}>
              <h4>Ward Comparison Tool</h4>
              <p className="text-muted" style={{ fontSize: "0.9rem" }}>Select another ward to compare components.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
