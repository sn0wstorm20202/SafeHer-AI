"use client";

import Link from "next/link";

export default function Navbar() {
  return (
    <nav className="glass-panel" style={{ 
      display: "flex", 
      justifyContent: "space-between", 
      alignItems: "center", 
      padding: "16px 32px",
      borderRadius: "0",
      borderBottom: "1px solid rgba(248, 250, 252, 0.08)",
      borderTop: "none",
      borderLeft: "none",
      borderRight: "none",
      position: "sticky",
      top: 0,
      zIndex: 50,
      background: "rgba(10, 14, 26, 0.8)",
      backdropFilter: "blur(16px)"
    }}>
      <div style={{ fontSize: "1.5rem", fontWeight: "bold", fontFamily: "var(--font-heading)" }}>
        <Link href="/">
          <span style={{ color: "var(--color-primary)" }}>SafeHer</span> AI
        </Link>
      </div>
      <div style={{ display: "flex", gap: "24px", alignItems: "center" }}>
        <Link href="/forecast" className="text-secondary" style={{ transition: "color 0.2s" }} onMouseOver={(e) => e.currentTarget.style.color = "var(--text-primary)"} onMouseOut={(e) => e.currentTarget.style.color = "var(--text-secondary)"}>
          Forecast
        </Link>
        <Link href="/wsi" className="text-secondary" style={{ transition: "color 0.2s" }} onMouseOver={(e) => e.currentTarget.style.color = "var(--text-primary)"} onMouseOut={(e) => e.currentTarget.style.color = "var(--text-secondary)"}>
          WSI Analytics
        </Link>
        <Link href="/xai" className="text-secondary" style={{ transition: "color 0.2s" }} onMouseOver={(e) => e.currentTarget.style.color = "var(--text-primary)"} onMouseOut={(e) => e.currentTarget.style.color = "var(--text-secondary)"}>
          Explainability (XAI)
        </Link>
      </div>
    </nav>
  );
}
