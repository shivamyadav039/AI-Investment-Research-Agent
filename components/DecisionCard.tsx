"use client";
import ScoreGauges from "@/components/ScoreGauges";
import { motion } from "framer-motion";
import type {
  Decision,
  ResolverOutput,
  FundamentalsOutput,
  NewsSentimentOutput,
  CompetitiveRiskOutput,
  IndustryMacroOutput,
  CritiqueOutput,
} from "@/lib/schemas";

interface DecisionCardProps {
  decision: Decision;
  resolvedCompany: ResolverOutput | null;
  fundamentals: FundamentalsOutput | null;
  newsSentiment: NewsSentimentOutput | null;
  competitiveRisk: CompetitiveRiskOutput | null;
  industryMacro: IndustryMacroOutput | null;
  critique: CritiqueOutput | null;
}

const DECISION_CONFIG = {
  INVEST: {
    color: "var(--color-invest)",
    bg: "var(--color-invest-bg)",
    icon: "📈",
    label: "INVEST",
  },
  PASS: {
    color: "var(--color-pass)",
    bg: "var(--color-pass-bg)",
    icon: "📉",
    label: "PASS",
  },
  WATCH: {
    color: "var(--color-watch)",
    bg: "var(--color-watch-bg)",
    icon: "👀",
    label: "WATCH",
  },
};

export default function DecisionCard({
  decision,
  resolvedCompany,
  fundamentals,
  newsSentiment,
  competitiveRisk,
  industryMacro,
  critique,
}: DecisionCardProps) {
  const config = DECISION_CONFIG[decision.decision];

  // Aggregate citations from all sources for a clean professional view
  const allCitations = [
    ...decision.citations,
    ...(fundamentals?.citations || []),
    ...(newsSentiment?.citations || []),
    ...(competitiveRisk?.citations || []),
    ...(industryMacro?.citations || []),
  ].filter((item, index, self) => 
    self.findIndex(c => c.claim === item.claim && c.source === item.source) === index
  );

  const handleDownloadPDF = () => {
    window.print();
  };

  return (
    <motion.div 
      className="decision-card"
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      {/* Header: Company + Decision Badge + Download Button */}
      <div className="decision-header">
        <div className="company-info">
          <h2>{resolvedCompany?.name || "Unknown Company"}</h2>
          <div className="flex items-center gap-2 mt-1">
            {resolvedCompany?.ticker && (
              <span className="ticker-badge">
                {resolvedCompany.ticker} · {resolvedCompany.exchange}
              </span>
            )}
            {resolvedCompany?.sector && (
              <span className="sector-tag">{resolvedCompany.sector}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleDownloadPDF} className="download-btn print-hide">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download PDF
          </button>
          <div
            className="decision-badge"
            style={{
              backgroundColor: config.bg,
              color: config.color,
              borderColor: config.color,
            }}
          >
            <span className="badge-icon">{config.icon}</span>
            <span className="badge-label">{config.label}</span>
          </div>
        </div>
      </div>

      {/* Score Gauges — animated confidence arc + 4 dimension score cards */}
      <ScoreGauges
        confidence={decision.confidence}
        decisionColor={config.color}
        fundamentalsSummary={fundamentals?.summary || null}
        sentiment={newsSentiment?.sentiment || null}
        competitivePosition={competitiveRisk?.competitive_position || null}
        sectorOutlook={industryMacro?.sector_outlook || null}
      />

      {/* Thesis */}
      <div className="card-section">
        <h3>Investment Thesis</h3>
        <p className="thesis-text">{decision.thesis}</p>
      </div>

      {/* Key Drivers & Risks side by side */}
      <div className="drivers-risks-grid">
        <div className="card-section drivers">
          <h3>📈 Key Upside Drivers</h3>
          <ul>
            {decision.key_drivers.map((driver, i) => (
              <li key={i}>{driver}</li>
            ))}
          </ul>
        </div>
        <div className="card-section risks">
          <h3>⚠️ Key Investment Risks</h3>
          <ul>
            {decision.key_risks.map((risk, i) => (
              <li key={i}>{risk}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* What Would Change My Mind */}
      {decision.what_would_change_my_mind && (
        <div className="card-section mind-change">
          <h3>🔄 What Would Flip This Recommendation</h3>
          <p>{decision.what_would_change_my_mind}</p>
        </div>
      )}

      {/* Critic Review Status */}
      {critique && (
        <div className={`card-section critic-status ${critique.passed ? "critic-passed" : "critic-flagged"}`}>
          <h3>{critique.passed ? "✅ Pipeline Verification Passed" : "⚠️ Critic Review Caveats"}</h3>
          {critique.issues.length > 0 && (
            <ul>
              {critique.issues.map((issue, i) => (
                <li key={i}>{issue}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Expandable Research Reports */}
      <div className="reports-accordion">
        <h3>📋 Detailed Research Reports</h3>

        {fundamentals && (
          <details className="report-details" open>
            <summary>📊 Fundamentals & Valuation Report Summary</summary>
            <div className="report-content">
              <p className="mb-4">{fundamentals.summary}</p>
              <div className="metrics-grid">
                <div className="metric">
                  <span className="metric-label">Revenue Growth (YoY)</span>
                  <span className="metric-value">
                    {fundamentals.revenue_growth_yoy === "unavailable"
                      ? "N/A"
                      : `${fundamentals.revenue_growth_yoy}%`}
                  </span>
                </div>
                <div className="metric">
                  <span className="metric-label">Debt/Equity Ratio</span>
                  <span className="metric-value">
                    {fundamentals.debt_to_equity === "unavailable"
                      ? "N/A"
                      : fundamentals.debt_to_equity}
                  </span>
                </div>
                <div className="metric">
                  <span className="metric-label">Profit Margin Status</span>
                  <span className="metric-value">{fundamentals.profit_margin_trend}</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Valuation vs History</span>
                  <span className="metric-value">{fundamentals.valuation_vs_history}</span>
                </div>
                <div className="metric">
                  <span className="metric-label">FCF Trend</span>
                  <span className="metric-value">{fundamentals.free_cash_flow_trend}</span>
                </div>
              </div>
            </div>
          </details>
        )}

        {newsSentiment && (
          <details className="report-details" open>
            <summary>
              📰 News & Sentiment Report
              <span className={`sentiment-badge sentiment-${newsSentiment.sentiment} ml-auto`}>
                {newsSentiment.sentiment}
              </span>
            </summary>
            <div className="report-content">
              <p className="mb-4">{newsSentiment.summary}</p>
              {newsSentiment.key_events.length > 0 && (
                <div className="events-list">
                  <div className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-2">Key Events Timeline</div>
                  {newsSentiment.key_events.map((evt, i) => (
                    <div key={i} className="event-item">
                      <span className="event-date">{evt.date}</span>
                      <span className="event-text">{evt.event}</span>
                      <span className="event-impact">{evt.impact}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>
        )}

        {competitiveRisk && (
          <details className="report-details" open>
            <summary>⚔️ Competitive & Risk Analysis Report</summary>
            <div className="report-content">
              <p className="mb-4">{competitiveRisk.summary}</p>
              <div className="competitors mb-4">
                <strong>Key Market Competitors:</strong>{" "}
                <div className="flex gap-2 flex-wrap mt-1">
                  {competitiveRisk.key_competitors.map((comp, i) => (
                    <span key={i} className="bg-white/5 border border-white/10 rounded px-2.5 py-1 text-xs">{comp}</span>
                  ))}
                </div>
              </div>
              {competitiveRisk.top_risks.length > 0 && (
                <div className="risk-list">
                  <div className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-2">High Severity Risks</div>
                  {competitiveRisk.top_risks.map((risk, i) => (
                    <div key={i} className="risk-item">
                      <span className={`severity-badge severity-${risk.severity}`}>
                        {risk.severity}
                      </span>
                      <span>{risk.risk}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </details>
        )}

        {industryMacro && (
          <details className="report-details" open>
            <summary>🌐 Industry & Macro Context Report</summary>
            <div className="report-content">
              <p className="mb-4">{industryMacro.summary}</p>
              <div className="metrics-grid mb-4">
                <div className="metric" style={{ gridColumn: "1 / -1" }}>
                  <span className="metric-label">Sector Outlook</span>
                  <span className="metric-value">{industryMacro.sector_outlook}</span>
                </div>
              </div>
              {industryMacro.macro_factors.length > 0 && (
                <div className="macro-factors-list">
                  <div className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-2">Macro Factors</div>
                  {industryMacro.macro_factors.map((factor, i) => (
                    <div key={i} className="risk-item">
                      <span className={`severity-badge severity-${factor.direction === "tailwind" ? "low" : factor.direction === "headwind" ? "high" : "medium"}`}>
                        {factor.direction === "tailwind" ? "↑ Tailwind" : factor.direction === "headwind" ? "↓ Headwind" : "→ Neutral"}
                      </span>
                      <div>
                        <span style={{ fontWeight: 600 }}>{factor.factor}</span>
                        <br />
                        <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>{factor.impact}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {industryMacro.regulatory_risks && (
                <div style={{ marginTop: "1rem" }}>
                  <div className="font-semibold text-xs text-muted-foreground uppercase tracking-wider mb-2">Regulatory Risks</div>
                  <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", margin: 0 }}>{industryMacro.regulatory_risks}</p>
                </div>
              )}
            </div>
          </details>
        )}
      </div>

      {/* Citations */}
      {allCitations.length > 0 && (
        <div className="card-section citations-section">
          <h3>📎 Citations & Sources Info</h3>
          <div className="citations-list">
            {allCitations.map((citation, i) => {
              const isUrl = citation.source.startsWith("http://") || citation.source.startsWith("https://");
              const linkUrl = isUrl 
                ? citation.source 
                : `https://www.google.com/search?q=${encodeURIComponent(citation.source + " " + (resolvedCompany?.name || ""))}`;

              return (
                <div key={i} className="citation-item">
                  <span className="citation-claim">"{citation.claim}"</span>
                  <span className="citation-source">
                    Source:{" "}
                    <a
                      href={linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 underline transition-colors"
                    >
                      {citation.source}
                    </a>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="disclaimer">
        ⚠️ For educational/demo purposes only — not financial advice. AI-generated analysis may contain errors.
      </div>
    </motion.div>
  );
}
