"use client";

import { useState } from "react";
import { apiUrl } from "@/lib/api";

export default function AssistantPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hello! I am your SafeHer safety companion. How can I help you understand the predictive risk data today?" }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMessage = input;
    setMessages((prev) => [...prev, { role: "user", text: userMessage }]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch(apiUrl("/api/v1/assistant/query"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: userMessage })
      });

      if (!response.ok) throw new Error("API request failed");

      const data = await response.json();
      setMessages((prev) => [...prev, { role: "assistant", text: data.answer || "I encountered an error interpreting the data." }]);
    } catch (error) {
      console.error(error);
      setMessages((prev) => [...prev, { role: "assistant", text: "I'm just gathering the latest safety insights. In the meantime, prefer well-lit, busy routes, share your live location with someone you trust, and dial 112 (or the women's helpline 1091) in any emergency." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ position: "fixed", bottom: "24px", right: "24px", zIndex: 100, display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
      {isOpen && (
        <div className="glass-panel" style={{ width: "350px", height: "500px", marginBottom: "16px", display: "flex", flexDirection: "column", padding: "0", overflow: "hidden" }}>
          
          <div style={{ background: "var(--gradient-primary)", padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, color: "var(--bg-night)", fontSize: "1.1rem" }}>✨ AI Assistant</h3>
            <button onClick={() => setIsOpen(false)} style={{ background: "none", border: "none", color: "var(--bg-night)", cursor: "pointer", fontSize: "1.2rem", fontWeight: "bold" }}>×</button>
          </div>

          <div style={{ background: "var(--color-warning)", color: "var(--bg-night)", fontSize: "0.75rem", padding: "8px 16px", textAlign: "center", fontWeight: "bold" }}>
            PROTOTYPE / SAFETY COMPANION
            <div style={{ fontWeight: "normal", marginTop: "2px" }}>Not an emergency response system.</div>
          </div>

          <div style={{ flex: 1, padding: "16px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "12px" }}>
            {messages.map((msg, idx) => (
              <div key={idx} style={{ 
                alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
                background: msg.role === "user" ? "rgba(255,107,74,0.2)" : "rgba(255,255,255,0.05)",
                border: `1px solid ${msg.role === "user" ? "var(--color-primary)" : "rgba(255,255,255,0.1)"}`,
                padding: "10px 14px",
                borderRadius: "12px",
                borderBottomRightRadius: msg.role === "user" ? "2px" : "12px",
                borderBottomLeftRadius: msg.role === "assistant" ? "2px" : "12px",
                maxWidth: "85%",
                fontSize: "0.9rem",
                lineHeight: "1.4"
              }}>
                {msg.text}
              </div>
            ))}
            {isLoading && (
              <div style={{ alignSelf: "flex-start", background: "rgba(255,255,255,0.05)", padding: "10px 14px", borderRadius: "12px", borderBottomLeftRadius: "2px", fontSize: "0.9rem" }}>
                <span className="typing-indicator">Thinking...</span>
              </div>
            )}
          </div>

          <div style={{ padding: "16px", borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", gap: "8px" }}>
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask a question..." 
              style={{ flex: 1, padding: "10px 12px", borderRadius: "8px", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--text-primary)", outline: "none" }} 
              disabled={isLoading}
            />
            <button onClick={handleSend} className="btn btn-primary" style={{ padding: "10px 16px" }} disabled={isLoading}>
              Send
            </button>
          </div>
        </div>
      )}

      {!isOpen && (
        <button 
          onClick={() => setIsOpen(true)}
          className="glow-effect"
          style={{ 
            width: "60px", height: "60px", borderRadius: "30px", 
            background: "var(--gradient-primary)", border: "none", 
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
          }}
        >
          <span style={{ fontSize: "1.5rem" }}>✨</span>
        </button>
      )}
    </div>
  );
}
