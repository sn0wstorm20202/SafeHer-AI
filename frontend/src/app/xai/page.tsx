"use client";

import { useState, useEffect } from "react";
import { API_BASE } from "@/lib/api";

interface ShapAttribution {
  feature: string;
  value: number;
  contribution: number;
}

interface Ward {
  ward_id: string;
  ward_name?: string;
}

// Human-readable feature labels with descriptions and icons
const FEATURE_LABELS: Record<string, { label: string; description: string; icon: string }> = {
  "hour": { label: "Time of Day", description: "Late night hours typically see higher risk", icon: "🕐" },
  "day_of_week": { label: "Day of Week", description: "Weekend vs weekday patterns in incident frequency", icon: "📅" },
  "is_weekend": { label: "Weekend Factor", description: "Whether this is a weekend, which affects crowd patterns", icon: "📆" },
  "lighting_score": { label: "Street Lighting Quality", description: "How well-lit the area is — better lighting correlates with lower risk", icon: "💡" },
  "cctv_score": { label: "CCTV Coverage", description: "Density and operational status of surveillance cameras", icon: "📹" },
  "transport_score": { label: "Public Transport Access", description: "Proximity and frequency of buses, metro, and auto-rickshaws", icon: "🚌" },
  "police_presence": { label: "Police Presence", description: "Density of police patrols and stations in the area", icon: "👮" },
  "lag_1_incidents": { label: "Recent Incidents (4h)", description: "Number of incidents in the previous 4-hour block", icon: "⏱️" },
  "lag_7_incidents": { label: "Weekly Pattern", description: "Incidents at this same time slot 7 days ago", icon: "📊" },
  "rolling_7d_incidents": { label: "7-Day Trend", description: "Total incidents in the past 7 days — indicates sustained risk", icon: "📈" },
  "spatial_lag_incidents": { label: "Neighboring Area Risk", description: "Average recent incidents in adjacent wards — crime often clusters", icon: "🗺️" },
};

function getFeatureInfo(raw: string) {
  return FEATURE_LABELS[raw] || { label: raw.replace(/_/g, " "), description: "", icon: "📌" };
}

function getRiskLevel(score: number): { label: string; color: string } {
  if (score < 20) return { label: "Low Risk", color: "#2dd4bf" };
  if (score < 40) return { label: "Moderate Risk", color: "#fbbf24" };
  if (score < 60) return { label: "Elevated Risk", color: "#fb923c" };
  if (score < 80) return { label: "High Risk", color: "#f43f5e" };
  return { label: "Very High Risk", color: "#dc2626" };
}

export default function XAIDashboard() {
  const [explainData, setExplainData] = useState<any>(null);
  const [riskData, setRiskData] = useState<any>(null);
  const [wsiData, setWsiData] = useState<any>(null);
  const [aiExplanation, setAiExplanation] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wardId, setWardId] = useState("KMC-74");
  const [wardsList, setWardsList] = useState<Ward[]>([]);

  // Fetch ward list
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/wards`)
      .then(r => r.json())
      .then(data => {
        if (data?.features) {
          setWardsList(data.features.map((f: any) => ({
            ward_id: f.properties?.ward_id || "",
            ward_name: f.properties?.ward_name || "",
          })));
        }
      }).catch(() => {});
  }, []);

  // Fetch SHAP explanation
  useEffect(() => {
    setIsLoading(true);
    setError(null);
    fetch(`${API_BASE}/api/v1/explain`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ward_id: wardId, timestamp: new Date().toISOString() })
    })
      .then(r => { if (!r.ok) throw new Error("Failed to fetch"); return r.json(); })
      .then(setExplainData)
      .catch((err: any) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [wardId]);

  // Fetch risk prediction
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/hotspot/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ward_id: wardId, timestamp: new Date().toISOString(), horizon: "tonight" })
    }).then(r => r.json()).then(setRiskData).catch(() => {});
  }, [wardId]);

  // Fetch WSI for infrastructure profile
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/wsi/${wardId}`)
      .then(r => r.json()).then(setWsiData).catch(() => {});
  }, [wardId]);

  // Generate Gemini plain-language explanation
  useEffect(() => {
    if (!explainData?.shap_attributions || explainData.shap_attributions.length === 0) return;
    setAiLoading(true);
    const topFactors = [...explainData.shap_attributions]
      .sort((a: ShapAttribution, b: ShapAttribution) => Math.abs(b.contribution) - Math.abs(a.contribution))
      .slice(0, 5)
      .map((a: ShapAttribution) => {
        const info = getFeatureInfo(a.feature);
        return `${info.label}: contribution ${a.contribution > 0 ? "increases" : "decreases"} risk by ${Math.abs(a.contribution).toFixed(3)}`;
      })
      .join("; ");

    const wardName = wardsList.find(w => w.ward_id === wardId)?.ward_name || wardId;

    fetch(`${API_BASE}/api/v1/assistant/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `Explain this safety prediction in simple terms for a non-technical person. The area "${wardName}" (${wardId}) in Kolkata has these top risk factors from our AI analysis: ${topFactors}. The model says: "${explainData.local_explanation}". Write 3-4 clear, friendly sentences explaining what this means for someone visiting or living in this area. Use plain language, no jargon. Start directly without saying "Based on" or "According to".`
      })
    })
      .then(r => r.json())
      .then(data => setAiExplanation(data.answer || ""))
      .catch(() => setAiExplanation(""))
      .finally(() => setAiLoading(false));
  }, [explainData, wardId, wardsList]);

  const currentWardName = wardsList.find(w => w.ward_id === wardId)?.ward_name || "";
  const riskScore = riskData?.risk_score ?? 0;
  const riskLevel = getRiskLevel(riskScore);

  return (
    <div style={{ padding: "40px", maxWidth: "1200px", margin: "0 auto" }}>
      <header style={{ marginBottom: "32px", textAlign: "center" }}>
        <h1 style={{ fontSize: "2.5rem", marginBottom: "8px" }}>Explainable AI (XAI)</h1>
        <p className="text-secondary">Understand why our AI predicts specific risk levels — in plain language.</p>

        <div style={{ marginTop: "16px", display: "inline-flex", gap: "16px", alignItems: "center" }}>
          <span className="text-muted">Analyzing:</span>
          <select
            className="glass-panel"
            style={{ padding: "8px 16px", color: "var(--text-primary)", outline: "none" }}
            value={wardId}
            onChange={(e) => setWardId(e.target.value)}
          >
            {wardsList.length > 0 ? (
              wardsList.map((w) => (
                <option key={w.ward_id} value={w.ward_id}>
                  {w.ward_name ? `${w.ward_name} (${w.ward_id})` : w.ward_id}
                </option>
              ))
            ) : (
              <>
                <option value="KMC-74">Alipore (KMC-74)</option>
                <option value="KMC-63">Park Circus (KMC-63)</option>
                <option value="KMC-83">Tollygunge (KMC-83)</option>
              </>
            )}
          </select>
        </div>
      </header>

      {/* ===== ROW 1: Risk Score + Infrastructure Profile ===== */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "24px" }}>

        {/* Risk Score Summary Card */}
        <div className="glass-panel glow-effect" style={{ textAlign: "center" }}>
          <h3 style={{ marginBottom: "8px", color: "var(--text-secondary)", fontSize: "1rem" }}>
            {currentWardName ? `${currentWardName} (${wardId})` : wardId}
          </h3>
          <div style={{ fontSize: "3.5rem", fontWeight: "bold", color: riskLevel.color, margin: "12px 0" }}>
            {riskScore.toFixed(1)}
          </div>
          <div style={{
            display: "inline-block",
            padding: "6px 20px",
            borderRadius: "20px",
            background: riskLevel.color + "22",
            border: `1px solid ${riskLevel.color}`,
            color: riskLevel.color,
            fontWeight: "bold",
            fontSize: "0.95rem",
            marginBottom: "16px",
          }}>
            {riskLevel.label}
          </div>

          {/* Risk gauge bar */}
          <div style={{ margin: "16px auto 0", maxWidth: "300px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "4px" }}>
              <span>Low</span><span>Moderate</span><span>High</span><span>Very High</span>
            </div>
            <div style={{ height: "10px", borderRadius: "5px", background: "linear-gradient(to right, #2dd4bf, #fbbf24, #fb923c, #f43f5e, #dc2626)", position: "relative" }}>
              <div style={{
                position: "absolute",
                left: `${Math.min(riskScore, 100)}%`,
                top: "-4px",
                width: "18px", height: "18px",
                borderRadius: "50%",
                background: "white",
                border: `3px solid ${riskLevel.color}`,
                transform: "translateX(-50%)",
                boxShadow: `0 0 8px ${riskLevel.color}`,
              }} />
            </div>
          </div>

          {riskData && (
            <div style={{ marginTop: "16px", display: "flex", justifyContent: "center", gap: "24px", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              <div>Expected incidents: <strong style={{ color: "var(--text-primary)" }}>{riskData.expected_incident_count}</strong></div>
              <div>Zero probability: <strong style={{ color: "var(--text-primary)" }}>{(riskData.structural_zero_probability * 100).toFixed(0)}%</strong></div>
            </div>
          )}
        </div>

        {/* Infrastructure Profile */}
        <div className="glass-panel">
          <h3 style={{ marginBottom: "20px" }}>🏗️ Infrastructure Profile</h3>
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "16px" }}>
            Physical safety infrastructure scores for this ward (higher is better):
          </p>
          {wsiData?.component_breakdown ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {[
                { key: "street_lighting", label: "💡 Street Lighting", color: "#fbbf24" },
                { key: "cctv_coverage", label: "📹 CCTV Coverage", color: "#a78bfa" },
                { key: "public_transport", label: "🚌 Public Transport", color: "#2dd4bf" },
                { key: "police_presence", label: "👮 Police Presence", color: "#60a5fa" },
              ].map(item => {
                const val = wsiData.component_breakdown[item.key] || 0;
                return (
                  <div key={item.key}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", marginBottom: "5px" }}>
                      <span>{item.label}</span>
                      <span style={{ fontWeight: "bold", color: item.color }}>{(val * 100).toFixed(0)}%</span>
                    </div>
                    <div style={{ width: "100%", background: "rgba(255,255,255,0.08)", height: "8px", borderRadius: "4px" }}>
                      <div style={{
                        width: `${val * 100}%`,
                        background: item.color,
                        height: "100%",
                        borderRadius: "4px",
                        transition: "width 0.5s ease",
                      }} />
                    </div>
                  </div>
                );
              })}
              <div style={{ marginTop: "8px", fontSize: "0.8rem", color: "var(--text-muted)" }}>
                WSI Composite Score: <strong style={{ color: "var(--color-safe)" }}>{wsiData.wsi_score?.toFixed(1)}</strong> / 100
              </div>
            </div>
          ) : (
            <p className="text-muted">Loading infrastructure data...</p>
          )}
        </div>
      </div>

      {/* ===== ROW 2: SHAP Chart + AI Explanation ===== */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "24px" }}>

        {/* SHAP Feature Attribution Chart */}
        <div className="glass-panel glow-effect" style={{ display: "flex", flexDirection: "column", minHeight: "480px" }}>
          <h3 style={{ marginBottom: "4px", paddingBottom: "8px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
            🧠 What Factors Drive This Prediction?
          </h3>
          <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: "16px" }}>
            Each bar shows how much a factor pushes risk up (red) or down (green). Longer bars mean stronger influence.
          </p>
          {isLoading ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <p className="text-muted">Loading SHAP attributions...</p>
            </div>
          ) : error ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <p style={{ color: "var(--color-danger)" }}>{error}</p>
            </div>
          ) : explainData?.shap_attributions && explainData.shap_attributions.length > 0 ? (() => {
            const sorted = [...explainData.shap_attributions].sort(
              (a: ShapAttribution, b: ShapAttribution) => Math.abs(b.contribution) - Math.abs(a.contribution)
            );
            const maxAbs = Math.max(...sorted.map((a: ShapAttribution) => Math.abs(a.contribution)), 0.01);
            return (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "10px", justifyContent: "center" }}>
                {sorted.map((attr: ShapAttribution, idx: number) => {
                  const info = getFeatureInfo(attr.feature);
                  const isPositive = attr.contribution > 0;
                  const barWidth = (Math.abs(attr.contribution) / maxAbs) * 100;
                  return (
                    <div key={idx}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <div style={{ width: "160px", textAlign: "right", fontSize: "0.82rem", color: "var(--text-secondary)", flexShrink: 0 }}>
                          {info.icon} {info.label}
                        </div>
                        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "6px" }}>
                          <div style={{ flex: 1, background: "rgba(255,255,255,0.05)", borderRadius: "4px", height: "20px", overflow: "hidden" }}>
                            <div style={{
                              width: `${Math.min(barWidth, 100)}%`,
                              height: "100%",
                              borderRadius: "4px",
                              background: isPositive ? "#f43f5e" : "#2dd4bf",
                              transition: "width 0.5s ease",
                            }} />
                          </div>
                          <span style={{ fontSize: "0.78rem", fontWeight: "bold", color: isPositive ? "#f43f5e" : "#2dd4bf", minWidth: "55px" }}>
                            {isPositive ? "+" : ""}{attr.contribution.toFixed(3)}
                          </span>
                        </div>
                      </div>
                      <div style={{ marginLeft: "170px", fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "1px" }}>
                        {info.description}
                      </div>
                    </div>
                  );
                })}
                <div style={{ marginTop: "8px", display: "flex", gap: "20px", justifyContent: "center", fontSize: "0.78rem" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#f43f5e", display: "inline-block" }} />
                    Increases Risk
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#2dd4bf", display: "inline-block" }} />
                    Reduces Risk
                  </span>
                </div>
              </div>
            );
          })() : (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <p className="text-muted">No SHAP attributions available.</p>
            </div>
          )}
        </div>

        {/* AI Explanation Panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>

          {/* Gemini-powered plain language explanation */}
          <div className="glass-panel" style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <h3 style={{ marginBottom: "12px", color: "var(--color-primary)", display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "1.5rem" }}>✨</span> What Does This Mean for You?
            </h3>

            {aiLoading ? (
              <div style={{ padding: "20px 0", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "8px" }}>
                <span className="typing-indicator">Generating explanation with AI...</span>
              </div>
            ) : aiExplanation ? (
              <p style={{ lineHeight: "1.8", fontSize: "0.95rem", color: "var(--text-primary)" }}>
                {aiExplanation}
              </p>
            ) : explainData?.local_explanation ? (
              <p style={{ lineHeight: "1.7", color: "var(--text-primary)" }}>
                {explainData.local_explanation}
              </p>
            ) : (
              <p className="text-muted">No explanation available.</p>
            )}

            {explainData?.global_summary && (
              <div style={{ background: "rgba(255,255,255,0.04)", padding: "12px", borderRadius: "8px", marginTop: "16px" }}>
                <h4 style={{ fontSize: "0.85rem", color: "var(--color-primary)", marginBottom: "6px" }}>🌍 City-Wide Context</h4>
                <p style={{ lineHeight: "1.6", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                  {explainData.global_summary}
                </p>
              </div>
            )}

            <div style={{ fontSize: "0.8rem", color: "var(--color-warning)", marginTop: "auto", borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: "12px" }}>
              * The explanation above is derived from modeled/illustrative data via SHAP TreeExplainer and synthesized by the AI.
            </div>
          </div>

          {/* Feature Importance Ranking */}
          <div className="glass-panel">
            <h3 style={{ marginBottom: "12px" }}>📊 Feature Importance Ranking</h3>
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginBottom: "12px" }}>
              Top factors influencing safety in this ward, ranked by impact strength:
            </p>
            {!isLoading && !error && explainData?.shap_attributions ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {[...explainData.shap_attributions]
                  .sort((a: ShapAttribution, b: ShapAttribution) => Math.abs(b.contribution) - Math.abs(a.contribution))
                  .map((attr: ShapAttribution, idx: number) => {
                    const info = getFeatureInfo(attr.feature);
                    return (
                      <div key={idx} style={{
                        background: "rgba(255,255,255,0.05)",
                        padding: "10px 14px",
                        borderRadius: "8px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}>
                        <span style={{ fontSize: "0.88rem" }}>{info.icon} {info.label}</span>
                        <span style={{
                          color: attr.contribution > 0 ? "#f43f5e" : "#2dd4bf",
                          fontWeight: "bold",
                          fontSize: "0.85rem"
                        }}>
                          {attr.contribution > 0 ? "↑ Increases" : "↓ Reduces"} Risk
                        </span>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div style={{ color: "var(--text-muted)", padding: "10px 0" }}>
                {isLoading ? "Loading..." : "No data available."}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
