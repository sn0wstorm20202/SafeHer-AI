"use client";

import Link from "next/link";

const features = [
  {
    emoji: "🗺️",
    title: "Crime Forecast Map",
    description: "Real-time risk predictions across 141 KMC wards using a ZI-Neg-Binomial spatiotemporal model with choropleth visualisation.",
    href: "/forecast",
    color: "#f43f5e",
  },
  {
    emoji: "📊",
    title: "Women's Safety Index",
    description: "Composite safety scoring with AHP-weighted dimensions — crime rate, police presence, lighting, transport, CCTV, and community reports.",
    href: "/wsi",
    color: "#2dd4bf",
  },
  {
    emoji: "🧠",
    title: "Explainable AI",
    description: "SHAP-powered transparency into every prediction. Local and global feature attributions with Gemini-generated plain-language summaries.",
    href: "/xai",
    color: "#a78bfa",
  },
  {
    emoji: "✨",
    title: "AI Safety Companion",
    description: "Gemini-powered conversational assistant for querying risk data, understanding predictions, and exploring safety insights interactively.",
    href: "#",
    color: "#fbbf24",
    isAssistant: true,
  },
];

export default function Home() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Hero Section */}
      <section style={{ 
        padding: "80px 40px 60px", 
        textAlign: "center", 
        display: "flex", 
        flexDirection: "column", 
        alignItems: "center",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Background glow */}
        <div style={{
          position: "absolute",
          top: "-120px",
          left: "50%",
          transform: "translateX(-50%)",
          width: "600px",
          height: "600px",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,107,74,0.12) 0%, rgba(255,178,56,0.06) 40%, transparent 70%)",
          pointerEvents: "none",
          zIndex: 0,
        }} />

        <div style={{ position: "relative", zIndex: 1, maxWidth: "800px" }}>
          <h1 style={{ 
            fontSize: "3.5rem", 
            marginBottom: "16px", 
            lineHeight: "1.15",
          }}>
            <span style={{ 
              background: "var(--gradient-primary)", 
              WebkitBackgroundClip: "text", 
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>SafeHer</span>{" "}AI
          </h1>
          <p style={{ 
            fontSize: "1.35rem", 
            color: "var(--text-secondary)", 
            lineHeight: "1.6", 
            maxWidth: "650px", 
            margin: "0 auto 32px",
          }}>
            AI-Powered Predictive Safety Analytics for Kolkata
          </p>
          <p style={{ 
            fontSize: "1rem", 
            color: "var(--text-muted)", 
            lineHeight: "1.7", 
            maxWidth: "600px", 
            margin: "0 auto 40px",
          }}>
            Combining spatiotemporal crime forecasting, a multi-dimensional Women&apos;s Safety Index, 
            and explainable AI to empower data-driven urban safety policy for 141 KMC wards.
          </p>
          <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/forecast">
              <button className="btn btn-primary" style={{ fontSize: "1.05rem", padding: "14px 32px" }}>
                Explore Forecasts →
              </button>
            </Link>
            <Link href="/wsi">
              <button className="btn glass-panel" style={{ padding: "14px 32px", borderRadius: "8px", fontSize: "1.05rem" }}>
                View Safety Index
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section style={{ padding: "20px 40px 60px", maxWidth: "1200px", margin: "0 auto", width: "100%" }}>
        <div style={{ 
          display: "grid", 
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", 
          gap: "24px",
        }}>
          {features.map((f, idx) => (
            <Link key={idx} href={f.href} style={{ textDecoration: "none" }}>
              <div 
                className="glass-panel glow-effect" 
                style={{ 
                  height: "100%", 
                  display: "flex", 
                  flexDirection: "column", 
                  cursor: f.isAssistant ? "default" : "pointer",
                  transition: "transform 0.2s ease, box-shadow 0.2s ease",
                }}
                onMouseOver={(e) => { e.currentTarget.style.transform = "translateY(-4px)"; }}
                onMouseOut={(e) => { e.currentTarget.style.transform = "translateY(0)"; }}
              >
                <div style={{ fontSize: "2.2rem", marginBottom: "16px" }}>{f.emoji}</div>
                <h3 style={{ marginBottom: "12px", fontSize: "1.25rem", color: f.color }}>{f.title}</h3>
                <p style={{ fontSize: "0.92rem", lineHeight: "1.6", color: "var(--text-secondary)", flex: 1 }}>
                  {f.description}
                </p>
                {!f.isAssistant && (
                  <div style={{ marginTop: "16px", fontSize: "0.85rem", color: "var(--color-primary)", fontWeight: 600 }}>
                    Open Dashboard →
                  </div>
                )}
                {f.isAssistant && (
                  <div style={{ marginTop: "16px", fontSize: "0.85rem", color: "var(--text-muted)", fontWeight: 500 }}>
                    Click the ✨ button at bottom-right
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Track A / Track B Section */}
      <section style={{ padding: "40px", maxWidth: "1000px", margin: "0 auto 60px", width: "100%" }}>
        <div className="glass-panel" style={{ textAlign: "center" }}>
          <h2 style={{ marginBottom: "24px", fontSize: "1.8rem" }}>Development Roadmap</h2>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px" }}>
            <div style={{ textAlign: "left" }}>
              <h3 style={{ color: "var(--color-safe)", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ 
                  background: "var(--color-safe)", 
                  color: "var(--bg-night)", 
                  padding: "2px 10px", 
                  borderRadius: "4px", 
                  fontSize: "0.8rem", 
                  fontFamily: "var(--font-body)" 
                }}>TRACK A</span>
                Prototype
              </h3>
              <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                <li>✅ Zero-Inflated Neg-Binomial forecasting</li>
                <li>✅ AHP-weighted Women&apos;s Safety Index</li>
                <li>✅ SHAP TreeExplainer attributions</li>
                <li>✅ Gemini AI safety companion</li>
                <li>✅ Night-mode glassmorphism UI</li>
              </ul>
            </div>
            <div style={{ textAlign: "left" }}>
              <h3 style={{ color: "var(--color-primary)", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ 
                  background: "var(--gradient-primary)", 
                  color: "var(--bg-night)", 
                  padding: "2px 10px", 
                  borderRadius: "4px", 
                  fontSize: "0.8rem", 
                  fontFamily: "var(--font-body)" 
                }}>TRACK B</span>
                Production
              </h3>
              <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                <li>🔄 Real-time NCRB/KP data pipeline</li>
                <li>🔄 Crowd-sourced incident reporting</li>
                <li>🔄 Mobile-first responsive PWA</li>
                <li>🔄 Multi-city federation support</li>
                <li>🔄 Role-based access for civic bodies</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Ethical Warning */}
      <div style={{ textAlign: "center", padding: "20px", fontSize: "0.8rem", color: "var(--color-warning)" }}>
        * All data shown is Modeled / Illustrative. This is a prototype and not an emergency response system.
      </div>
    </div>
  );
}
