import { getModel } from "../llm";
import type { ResearchStateType } from "../state";
import { DecisionSchema } from "../schemas";

const SYNTHESIZER_PROMPT = `You are the lead investment analyst synthesizing a final recommendation from four specialist reports: fundamentals, news/sentiment, competitive/risk, and industry/macro context.

You must produce ONE decision: INVEST, PASS, or WATCH.
- INVEST: the case for upside clearly outweighs the risks on the evidence given.
- PASS: the risks/evidence clearly outweigh the case for upside.
- WATCH: evidence is genuinely mixed, missing, or time-dependent.

Rules:
- Base your reasoning ONLY on the four reports provided. Do not introduce new facts.
- Every claim in your thesis must trace back to a citation from one of the four reports.
- State your confidence (0-100) and justify it.
- Be explicit about what would change your mind.
- Consider macro tailwinds and headwinds when assessing the investment thesis.
- In the citations list, ensure that every "source" is a direct, fully-formed HTTP/HTTPS URL from the reports. Do not use generic names like "Yahoo Finance" or "Reuters" unless no URL is available.

Respond ONLY in this JSON shape (no markdown, no extra text):
{
  "decision": "INVEST" | "PASS" | "WATCH",
  "confidence": number,
  "thesis": string,
  "key_drivers": string[],
  "key_risks": string[],
  "what_would_change_my_mind": string,
  "citations": [{ "claim": string, "source": string }]
}`;

export async function synthesizerNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  const companyName = state.resolvedCompany?.name || state.companyInput;
  const traceStart = {
    node: "synthesizer", status: "running" as const,
    message: state.retryCount > 0 ? `Re-synthesizing decision for ${companyName}` : `Synthesizing decision for ${companyName}`,
    timestamp: new Date().toISOString(),
  };

  try {
    const model = getModel(0);

    const reportsContext = `
## Company: ${companyName} (${state.resolvedCompany?.ticker} on ${state.resolvedCompany?.exchange})

### Fundamentals Report
${state.fundamentals ? JSON.stringify(state.fundamentals, null, 2) : "NOT AVAILABLE"}

### News & Sentiment Report
${state.newsSentiment ? JSON.stringify(state.newsSentiment, null, 2) : "NOT AVAILABLE"}

### Competitive & Risk Report
${state.competitiveRisk ? JSON.stringify(state.competitiveRisk, null, 2) : "NOT AVAILABLE"}

### Industry & Macro Context Report
${state.industryMacro ? JSON.stringify(state.industryMacro, null, 2) : "NOT AVAILABLE"}
${
  state.critique && !state.critique.passed
    ? `\n### Critic Feedback\n${state.critique.issues.map((i) => `- ${i}`).join("\n")}`
    : ""
}`;

    const response = await model.invoke([
      { role: "system", content: SYNTHESIZER_PROMPT },
      { role: "user", content: reportsContext },
    ]);

    const text = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
    const { extractJSON } = require("../jsonParser");
    const parsed = DecisionSchema.parse(extractJSON(text));
    return {
      draftDecision: parsed,
      retryCount: state.retryCount + (state.critique && !state.critique.passed ? 1 : 0),
      trace: [traceStart, { node: "synthesizer", status: "completed", message: `Recommendation: ${parsed.decision}`, timestamp: new Date().toISOString() }],
    };
  } catch (error) {
    return {
      draftDecision: {
        decision: "WATCH", confidence: 0,
        thesis: `Error: ${error instanceof Error ? error.message : String(error)}`,
        key_drivers: [], key_risks: ["Synthesis failed"], what_would_change_my_mind: "Re-run", citations: [],
      },
      trace: [traceStart, { node: "synthesizer", status: "error", message: `Error: ${error instanceof Error ? error.message : String(error)}`, timestamp: new Date().toISOString() }],
    };
  }
}
