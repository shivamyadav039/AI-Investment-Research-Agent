import { getModel } from "../llm";
import { createSearchTool } from "../tools/searchTool";
import type { ResearchStateType } from "../state";
import { CompetitiveRiskOutputSchema } from "../schemas";

const COMPETITIVE_RISK_PROMPT = `You are a competitive-positioning and risk analyst inside an AI investment research system, focused on ONE company.

Use your search tool to assess: who the company's main competitors are, whether its market position is strengthening or weakening, and what the biggest risks to the thesis are.

Rules:
- Name specific competitors, not vague categories.
- Risks should be concrete and falsifiable.
- If you cannot find enough information to assess this confidently, say so.

Respond ONLY in this JSON shape (no markdown, no extra text):
{
  "competitive_position": string,
  "key_competitors": string[],
  "top_risks": [{ "risk": string, "severity": "low" | "medium" | "high" }],
  "summary": string,
  "citations": [{ "claim": string, "source": string }]
}`;

export async function competitiveRiskNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  const ticker = state.resolvedCompany?.ticker;
  const companyName = state.resolvedCompany?.name || state.companyInput;
  const sector = state.resolvedCompany?.sector || "unknown sector";
  const traceStart = {
    node: "competitiveRisk", status: "running" as const,
    message: `Analyzing competitive position & risks for ${companyName}`,
    timestamp: new Date().toISOString(),
  };

  try {
    const model = getModel(0);
    const searchTool = createSearchTool(5);
    const modelWithTools = model.bindTools([searchTool], { parallel_tool_calls: false });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const messages: any[] = [
      { role: "system", content: COMPETITIVE_RISK_PROMPT },
      { role: "user", content: `Analyze competitive position & risks for ${companyName} (ticker: ${ticker}, sector: ${sector}).` },
    ];

    let response = await modelWithTools.invoke(messages);
    let toolCallCount = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const history: any[] = [...messages];

    while (response.tool_calls && response.tool_calls.length > 0 && toolCallCount < 4) {
      history.push(response);
      for (const toolCall of response.tool_calls) {
        const result = await searchTool.invoke(toolCall.args as { query: string });
        history.push({ role: "tool", content: typeof result === "string" ? result : JSON.stringify(result), tool_call_id: toolCall.id || "" });
      }
      response = await modelWithTools.invoke(history);
      toolCallCount++;
    }

    // In order to guarantee clean JSON output without tool-call interference,
    // we make one final call to the base model (without tools) to format the collected history into the requested JSON schema.
    const finalResponse = await model.invoke([
      ...history,
      { role: "user", content: "Now, please synthesize all the gathered competitive and risk data and output ONLY a JSON object that matches the schema described in the system instructions. Do not include any other conversational text or markdown codeblocks, just the JSON." }
    ]);

    const text = typeof finalResponse.content === "string" ? finalResponse.content : JSON.stringify(finalResponse.content);
    const { extractJSON } = require("../jsonParser");
    const parsed = CompetitiveRiskOutputSchema.parse(extractJSON(text));
    return {
      competitiveRisk: parsed,
      trace: [traceStart, { node: "competitiveRisk", status: "completed", message: `Competitors found: ${parsed.key_competitors.length}`, timestamp: new Date().toISOString() }],
    };
  } catch (error) {
    return {
      competitiveRisk: {
        competitive_position: "Unable to assess", key_competitors: [], top_risks: [],
        summary: `Error: ${error instanceof Error ? error.message : String(error)}`, citations: [],
      },
      trace: [traceStart, { node: "competitiveRisk", status: "error", message: `Error: ${error instanceof Error ? error.message : String(error)}`, timestamp: new Date().toISOString() }],
    };
  }
}
