"use client";

import { useState, useCallback } from "react";
import CompanyInput from "@/components/CompanyInput";
import AgentTracePanel from "@/components/AgentTracePanel";
import DecisionCard from "@/components/DecisionCard";
import type {
  Decision,
  ResolverOutput,
  FundamentalsOutput,
  NewsSentimentOutput,
  CompetitiveRiskOutput,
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
  finalDecision: Decision | null;
  critique: CritiqueOutput | null;
}

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [traceSteps, setTraceSteps] = useState<TraceStep[]>([]);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <main className="app-container">
      {/* Hero Header */}
      <header className="hero">
        <div className="hero-glow" />
        <h1>
          <span className="gradient-text">AI Investment</span> Research Agent
        </h1>
        <p className="hero-subtitle">
          Multi-agent analysis powered by LangGraph — fundamentals, sentiment, and competitive research synthesized into one decision.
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

      {/* Decision Card */}
      {result?.finalDecision && (
        <DecisionCard
          decision={result.finalDecision}
          resolvedCompany={result.resolvedCompany}
          fundamentals={result.fundamentals}
          newsSentiment={result.newsSentiment}
          competitiveRisk={result.competitiveRisk}
          critique={result.critique}
        />
      )}
    </main>
  );
}
