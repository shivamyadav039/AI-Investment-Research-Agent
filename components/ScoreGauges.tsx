"use client";

interface ScoreGaugesProps {
  confidence: number;
  decisionColor: string;
  fundamentalsSummary: string | null;
  sentiment: string | null;
  competitivePosition: string | null;
  sectorOutlook: string | null;
}

// Derive a 0-100 score from text descriptions for the mini score cards
function deriveScore(text: string | null, type: "sentiment" | "competitive" | "sector" | "fundamentals"): number {
  if (!text) return 0;
  const lower = text.toLowerCase();

  if (type === "sentiment") {
    if (lower === "positive") return 85;
    if (lower === "mixed") return 50;
    if (lower === "negative") return 20;
    return 50; // neutral
  }

  if (type === "competitive") {
    if (lower.includes("dominant") || lower.includes("leader") || lower.includes("strong")) return 85;
    if (lower.includes("strengthening") || lower.includes("growing")) return 75;
    if (lower.includes("weakening") || lower.includes("declining")) return 30;
    if (lower.includes("stable") || lower.includes("moderate")) return 60;
    return 50;
  }

  if (type === "sector") {
    if (lower.includes("strong growth") || lower.includes("booming") || lower.includes("bullish")) return 85;
    if (lower.includes("positive") || lower.includes("growing")) return 70;
    if (lower.includes("declining") || lower.includes("bearish") || lower.includes("contraction")) return 25;
    if (lower.includes("stable") || lower.includes("moderate") || lower.includes("mixed")) return 55;
    return 50;
  }

  // fundamentals — check for positive/negative keywords
  if (lower.includes("strong") || lower.includes("healthy") || lower.includes("robust")) return 80;
  if (lower.includes("weak") || lower.includes("poor") || lower.includes("declining")) return 30;
  if (lower.includes("unavailable") || lower.includes("error")) return 0;
  return 55;
}

function getScoreColor(score: number): string {
  if (score >= 70) return "var(--color-invest)";
  if (score >= 40) return "var(--color-watch)";
  return "var(--color-pass)";
}

export default function ScoreGauges({
  confidence,
  decisionColor,
  fundamentalsSummary,
  sentiment,
  competitivePosition,
  sectorOutlook,
}: ScoreGaugesProps) {
  const scores = [
    { label: "Fundamentals", score: deriveScore(fundamentalsSummary, "fundamentals"), icon: "📊" },
    { label: "Sentiment", score: deriveScore(sentiment, "sentiment"), icon: "📰" },
    { label: "Competition", score: deriveScore(competitivePosition, "competitive"), icon: "⚔️" },
    { label: "Macro Context", score: deriveScore(sectorOutlook, "sector"), icon: "🌐" },
  ];

  // SVG arc for the main confidence gauge
  const radius = 70;
  const circumference = Math.PI * radius; // semi-circle
  const fillLength = (confidence / 100) * circumference;

  return (
    <div className="score-gauges-container">
      {/* Main confidence gauge */}
      <div className="confidence-gauge">
        <svg viewBox="0 0 160 90" className="gauge-svg">
          {/* Background arc */}
          <path
            d="M 10 85 A 70 70 0 0 1 150 85"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Filled arc */}
          <path
            d="M 10 85 A 70 70 0 0 1 150 85"
            fill="none"
            stroke={decisionColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${fillLength} ${circumference}`}
            className="gauge-fill-arc"
          />
        </svg>
        <div className="gauge-value" style={{ color: decisionColor }}>
          {confidence}%
        </div>
        <div className="gauge-label">Confidence</div>
      </div>

      {/* Mini score cards */}
      <div className="score-cards-grid">
        {scores.map((item) => (
          <div key={item.label} className="score-card">
            <div className="score-card-header">
              <span className="score-card-icon">{item.icon}</span>
              <span className="score-card-label">{item.label}</span>
            </div>
            <div className="score-card-bar-container">
              <div
                className="score-card-bar-fill"
                style={{
                  width: `${item.score}%`,
                  backgroundColor: getScoreColor(item.score),
                }}
              />
            </div>
            <div className="score-card-value" style={{ color: getScoreColor(item.score) }}>
              {item.score > 0 ? `${item.score}/100` : "N/A"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
