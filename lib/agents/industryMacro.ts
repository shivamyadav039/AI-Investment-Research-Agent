import { getModel } from "../llm";
import { createSearchTool } from "../tools/searchTool";
import type { ResearchStateType } from "../state";
import { IndustryMacroOutputSchema } from "../schemas";

const INDUSTRY_MACRO_PROMPT = `You are an industry and macroeconomic analyst inside an AI investment research system.

You analyze the SECTOR and MACRO ENVIRONMENT around a specific company — not the company itself (other agents handle that).

Use your search tool to research:
1. Current sector/industry growth trends and outlook
2. Interest rate environment and how it affects this sector
3. Regulatory changes or upcoming legislation that could impact the company
4. Macroeconomic tailwinds or headwinds (GDP growth, consumer spending, supply chain, geopolitics)

Rules:
- Focus on factors that materially affect investment decisions for THIS specific sector.
- Each macro_factor must include whether it's a "tailwind" (positive for investment), "headwind" (negative), or "neutral".
- Be specific — don't say "the economy is uncertain", say "Fed rate holds at 5.25% creating headwinds for growth-stage tech companies with high debt loads."
- In the citations list, ensure that every "source" is a direct, fully-formed HTTP/HTTPS URL from the search tool results.

Respond ONLY in this JSON shape (no markdown, no extra text):
{
  "sector_outlook": string,
  "macro_factors": [{ "factor": string, "impact": string, "direction": "tailwind" | "headwind" | "neutral" }],
  "regulatory_risks": string,
  "summary": string,
  "citations": [{ "claim": string, "source": string }]
}`;

export async function industryMacroNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  const companyName = state.resolvedCompany?.name || state.companyInput;
  const sector = state.resolvedCompany?.sector || "unknown sector";
  const traceStart = {
    node: "industryMacro", status: "running" as const,
    message: `Analyzing industry & macro context for ${sector}`,
    timestamp: new Date().toISOString(),
  };

  try {
    const model = getModel(0);
    const searchTool = createSearchTool(5);
    const modelWithTools = model.bindTools([searchTool], { parallel_tool_calls: false });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const messages: any[] = [
      { role: "system", content: INDUSTRY_MACRO_PROMPT },
      { role: "user", content: `Analyze the industry and macroeconomic context for ${companyName} in the ${sector} sector. What macro tailwinds or headwinds affect this investment thesis?` },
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

    // Final clean JSON call without tools bound (double-call pattern to avoid tool-call interference)
    const finalResponse = await model.invoke([
      ...history,
      { role: "user", content: "Now, please synthesize all the gathered industry and macro data and output ONLY a JSON object that matches the schema described in the system instructions. Do not include any other conversational text or markdown codeblocks, just the JSON." }
    ]);

    const text = typeof finalResponse.content === "string" ? finalResponse.content : JSON.stringify(finalResponse.content);
    const { extractJSON } = require("../jsonParser");
    const parsed = IndustryMacroOutputSchema.parse(extractJSON(text));
    return {
      industryMacro: parsed,
      trace: [traceStart, { node: "industryMacro", status: "completed", message: `Macro factors found: ${parsed.macro_factors.length}`, timestamp: new Date().toISOString() }],
    };
  } catch (error) {
    return {
      industryMacro: {
        sector_outlook: "Unable to assess", macro_factors: [], regulatory_risks: "Unable to assess",
        summary: `Error: ${error instanceof Error ? error.message : String(error)}`, citations: [],
      },
      trace: [traceStart, { node: "industryMacro", status: "error", message: `Error: ${error instanceof Error ? error.message : String(error)}`, timestamp: new Date().toISOString() }],
    };
  }
}
