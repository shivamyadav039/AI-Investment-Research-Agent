import { getModel } from "../llm";
import type { ResearchStateType } from "../state";
import { CritiqueOutputSchema } from "../schemas";

const CRITIC_PROMPT = `You are a skeptical reviewing analyst. You receive a draft investment decision plus the three specialist reports it was built from. Your job is to find problems BEFORE this goes to the user.

Check for:
1. Any claim in the draft that is not actually supported by a citation in the underlying reports.
2. Internal contradictions.
3. A confidence score that doesn't match the actual strength/completeness of the evidence.
4. Missing consideration of a major risk that one of the reports flagged as "high" severity.

If the draft has no material issues, approve it.
If it has fixable issues, fail it and state EXACTLY what additional research or correction is needed.

Respond ONLY in this JSON shape (no markdown, no extra text):
{
  "passed": boolean,
  "issues": string[],
  "additional_research_needed": string | null
}`;

export async function criticNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  const companyName = state.resolvedCompany?.name || state.companyInput;
  const traceStart = {
    node: "critic", status: "running" as const,
    message: `Verifying draft decision for ${companyName}`,
    timestamp: new Date().toISOString(),
  };

  try {
    const model = getModel(0);

    const reviewContext = `
## Draft Decision
${state.draftDecision ? JSON.stringify(state.draftDecision, null, 2) : "No draft decision available"}

## Source Reports

### Fundamentals Report
${state.fundamentals ? JSON.stringify(state.fundamentals, null, 2) : "NOT AVAILABLE"}

### News & Sentiment Report
${state.newsSentiment ? JSON.stringify(state.newsSentiment, null, 2) : "NOT AVAILABLE"}

### Competitive & Risk Report
${state.competitiveRisk ? JSON.stringify(state.competitiveRisk, null, 2) : "NOT AVAILABLE"}

## Retry Status
Attempt ${state.retryCount} of 1.`;

    const response = await model.invoke([
      { role: "system", content: CRITIC_PROMPT },
      { role: "user", content: reviewContext },
    ]);

    const text = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
    const { extractJSON } = require("../jsonParser");
    const parsed = CritiqueOutputSchema.parse(extractJSON(text));
    return {
      critique: parsed,
      trace: [traceStart, { node: "critic", status: "completed", message: parsed.passed ? "Approved" : "Revision requested", timestamp: new Date().toISOString() }],
    };
  } catch (error) {
    return {
      critique: { passed: true, issues: [`Error: ${error instanceof Error ? error.message : String(error)}`], additional_research_needed: null },
      trace: [traceStart, { node: "critic", status: "error", message: `Passed with warning: ${error instanceof Error ? error.message : String(error)}`, timestamp: new Date().toISOString() }],
    };
  }
}
