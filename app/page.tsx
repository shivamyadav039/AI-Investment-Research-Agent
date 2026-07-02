"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import CompanyInput from "@/components/CompanyInput";
import AgentTracePanel from "@/components/AgentTracePanel";
import DecisionCard from "@/components/DecisionCard";
import type {
  Decision,
  ResolverOutput,
  FundamentalsOutput,
  NewsSentimentOutput,
  CompetitiveRiskOutput,
  IndustryMacroOutput,
  CritiqueOutput,
} from "@/lib/schemas";

interface TraceStep {
  node: string;
  status: "running" | "completed" | "error";
  message: string;
  timestamp: string;
}

interface ResearchResult {
  resolvedCompany: ResolverOutput | null;
  fundamentals: FundamentalsOutput | null;
  newsSentiment: NewsSentimentOutput | null;
  competitiveRisk: CompetitiveRiskOutput | null;
  industryMacro: IndustryMacroOutput | null;
  finalDecision: Decision | null;
  critique: CritiqueOutput | null;
}



function AnimatedStat({ value, suffix = "", duration = 1500 }: { value: number; suffix?: string; duration?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    if (start === end) return;

    const incrementTime = Math.max(Math.floor(duration / end), 15);
    
    const timer = setInterval(() => {
      start += 1;
      setCount(start);
      if (start >= end) {
        clearInterval(timer);
      }
    }, incrementTime);

    return () => clearInterval(timer);
  }, [value, duration]);

  return <span>{count}{suffix}</span>;
}

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [traceSteps, setTraceSteps] = useState<TraceStep[]>([]);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'dashboard' | 'research' | 'stats' | 'about'>('research');

  const focusTerminal = useCallback(() => {
    setActiveView('research');
    setTimeout(() => {
      const el = document.getElementById("company-search-input");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => el.focus(), 300);
      }
    }, 100);
  }, []);

  const handleResearch = useCallback(async (company: string) => {
    setIsLoading(true);
    setTraceSteps([]);
    setResult(null);
    setError(null);

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.error || `HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || ""; // keep incomplete line in buffer

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();

          if (payload === "[DONE]") continue;

          try {
            const event = JSON.parse(payload);

            if (event.type === "trace") {
              setTraceSteps((prev) => [...prev, event.data]);
            } else if (event.type === "result") {
              setResult(event.data);
              // Also add all trace steps from the final result
              if (event.data.trace) {
                setTraceSteps(event.data.trace);
              }
            } else if (event.type === "error") {
              setError(event.data.message);
            }
          } catch {
            // Skip malformed JSON lines
          }
        }
      }
      setActiveView('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <main className="app-container">
      {/* VantageAI Navigation Header */}
      <nav className="altuni-navbar print-hide">
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="nav-brand bg-transparent border-none cursor-pointer">
          VantageAI<span className="nav-brand-dot" style={{ backgroundColor: "#3b82f6" }} />
        </button>
        <div className="nav-links">
          <button onClick={() => setActiveView('dashboard')} className={`nav-link bg-transparent border-none cursor-pointer ${activeView === 'dashboard' ? 'text-white font-bold' : ''}`}>Dashboard</button>
          <button onClick={() => setActiveView('stats')} className={`nav-link bg-transparent border-none cursor-pointer ${activeView === 'stats' ? 'text-white font-bold' : ''}`}>Stats</button>
          <button onClick={focusTerminal} className={`nav-link bg-transparent border-none cursor-pointer ${activeView === 'research' ? 'text-white font-bold' : ''}`}>Research</button>
          <button onClick={() => setActiveView('about')} className={`nav-link bg-transparent border-none cursor-pointer ${activeView === 'about' ? 'text-white font-bold' : ''}`}>About</button>
        </div>
        <button onClick={focusTerminal} className="nav-cta bg-transparent border-none cursor-pointer">Launch Terminal</button>
      </nav>

      <AnimatePresence mode="wait">
        {activeView === 'research' && (
          <motion.div
            key="research"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {/* Hero Header */}
            <header className="hero">
              <div className="hero-glow" />
              <h1>
                We Build <span className="gradient-text">AI That Makes Investment Research Better</span>.
              </h1>
              <p className="hero-subtitle">
                Automate the research. Elevate your analysis. Scale your decisions. Multi-agent LangGraph analysis powered by Llama 3.1 70B.
              </p>
            </header>

            {/* Search Input */}
            <CompanyInput onSubmit={handleResearch} isLoading={isLoading} />

            {/* Error Display */}
            {error && (
              <div className="error-banner">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {/* Ambiguous / Not Public / Error handling */}
            {result?.resolvedCompany &&
              result.resolvedCompany.status !== "resolved" && (
                <div className="resolution-issue">
                  {result.resolvedCompany.status === "ambiguous" ? (
                    <>
                      <h3>🤔 Ambiguous Company</h3>
                      <p>{result.resolvedCompany.clarification_question}</p>
                    </>
                  ) : result.resolvedCompany.status === "error" ? (
                    <>
                      <h3>⚠️ Resolution Failed</h3>
                      <p>{result.resolvedCompany.clarification_question}</p>
                    </>
                  ) : (
                    <>
                      <h3>🏢 Not Publicly Traded</h3>
                      <p>
                        {result.resolvedCompany.name || "This company"} does not appear
                        to be publicly listed. We can only analyze publicly-traded companies.
                      </p>
                    </>
                  )}
                </div>
              )}

            {/* Agent Trace Panel */}
            <AgentTracePanel steps={traceSteps} isRunning={isLoading} />
          </motion.div>
        )}

        {activeView === 'dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {result?.finalDecision ? (
              <DecisionCard
                decision={result.finalDecision}
                resolvedCompany={result.resolvedCompany}
                fundamentals={result.fundamentals}
                newsSentiment={result.newsSentiment}
                competitiveRisk={result.competitiveRisk}
                industryMacro={result.industryMacro}
                critique={result.critique}
              />
            ) : (
              <div className="empty-dashboard-card" style={{ padding: "4rem", textAlign: "center", background: "var(--bg-card)", borderRadius: "var(--radius-xl)", border: "1px solid var(--border-color)", marginTop: "2rem" }}>
                <h2 style={{ fontSize: "1.5rem", marginBottom: "1rem" }}>No Active Research</h2>
                <p style={{ color: "var(--text-secondary)", marginBottom: "2rem" }}>Launch the terminal to analyze a company and view the dashboard results here.</p>
                <button onClick={focusTerminal} className="nav-cta bg-transparent border-none cursor-pointer" style={{ padding: "10px 24px", fontSize: "1rem" }}>Launch Terminal</button>
              </div>
            )}
          </motion.div>
        )}

        {activeView === 'stats' && (
          <motion.section 
            key="stats"
            id="stats-section" 
            className="client-cards-section print-hide"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <h2>Scale Your Investment Intelligence</h2>
            <div className="client-cards-grid">
              <div className="client-card charcoal">
                <div className="client-card-metric">
                  <AnimatedStat value={80} suffix="%" />+
                </div>
                <div className="client-card-title">Research hours eliminated through fully automated multi-agent retrieval.</div>
              </div>
              <div className="client-card off-white">
                <div className="client-card-metric">
                  <AnimatedStat value={3} suffix="x" />
                </div>
                <div className="client-card-title">More data dimensions covered compared to standard single-source API sweeps.</div>
              </div>
              <div className="client-card orange">
                <div className="client-card-metric">
                  <AnimatedStat value={90} suffix="%" />
                </div>
                <div className="client-card-title">Reduction in time-to-decision for public equities due to sequential pipeline verification.</div>
              </div>
            </div>
          </motion.section>
        )}

        {activeView === 'about' && (
          <motion.div
            key="about"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            style={{ padding: "3rem", background: "var(--bg-card)", borderRadius: "var(--radius-xl)", border: "1px solid var(--border-color)", marginTop: "2rem", lineHeight: "1.8" }}
          >
            <h2 style={{ fontSize: "2rem", marginBottom: "1.5rem", color: "white" }}>About VantageAI</h2>
            <p style={{ color: "var(--text-secondary)", marginBottom: "1rem" }}>
              VantageAI is a cutting-edge financial research terminal designed to automate the heavy lifting of investment analysis. Powered by LangGraph.js and advanced Llama 3.1 70B models, our multi-agent system systematically retrieves, verifies, and analyzes data across multiple dimensions: fundamentals, sentiment, macroeconomics, and competitive risks.
            </p>
            <p style={{ color: "var(--text-secondary)" }}>
              The architecture is designed to enforce sequential pipeline verification, ensuring high-confidence output that eliminates traditional research bottlenecks. By turning ambiguous inputs into structured insights, VantageAI empowers investors to make faster, data-driven decisions.
            </p>
          </motion.div>
        )}
      </AnimatePresence>



      {/* Footer */}
      <footer className="app-footer print-hide">
        VantageAI Equity Research Terminal · Powered by LangGraph.js © {new Date().getFullYear()}
      </footer>
    </main>
  );
}
