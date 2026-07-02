"use client";

interface TraceStep {
  node: string;
  status: "running" | "completed" | "error";
  message: string;
  timestamp: string;
}

interface AgentTracePanelProps {
  steps: TraceStep[];
  isRunning: boolean;
}

const NODE_LABELS: Record<string, string> = {
  // Names used in trace steps emitted by agent functions
  resolver: "🔍 Company Resolver",
  fundamentals: "📊 Fundamentals & Valuation",
  newsSentiment: "📰 News & Sentiment",
  competitiveRisk: "⚔️ Competitive & Risk",
  industryMacro: "🌐 Industry & Macro",
  synthesizer: "🧠 Decision Synthesizer",
  critic: "🔬 Critic / Verifier",
  finalize: "✅ Finalize",
  // Names used by LangGraph node events (suffixed with Agent)
  resolverAgent: "🔍 Company Resolver",
  fundamentalsAgent: "📊 Fundamentals & Valuation",
  newsSentimentAgent: "📰 News & Sentiment",
  competitiveRiskAgent: "⚔️ Competitive & Risk",
  industryMacroAgent: "🌐 Industry & Macro",
  synthesizerAgent: "🧠 Decision Synthesizer",
  criticAgent: "🔬 Critic / Verifier",
  finalizeAgent: "✅ Finalize",
};

const STATUS_CLASSES: Record<string, string> = {
  running: "step-running",
  completed: "step-completed",
  error: "step-error",
};

export default function AgentTracePanel({ steps, isRunning }: AgentTracePanelProps) {
  if (steps.length === 0 && !isRunning) return null;

  // Deduplicate: show latest status per node
  const nodeStates = new Map<string, TraceStep>();
  for (const step of steps) {
    nodeStates.set(step.node, step);
  }

  return (
    <div className="trace-panel">
      <div className="trace-header">
        <h3>
          {isRunning ? (
            <>
              <span className="pulse-dot" /> Agent Pipeline Running
            </>
          ) : (
            "Agent Pipeline Complete"
          )}
        </h3>
      </div>

      <div className="trace-steps">
        {Array.from(nodeStates.entries()).map(([node, step]) => (
          <div key={node} className={`trace-step ${STATUS_CLASSES[step.status] || ""}`}>
            <div className="step-indicator">
              {step.status === "running" && <span className="spinner-sm" />}
              {step.status === "completed" && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              {step.status === "error" && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              )}
            </div>
            <div className="step-content">
              <span className="step-label">{NODE_LABELS[node] || node}</span>
              <span className="step-message">{step.message}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
