import { getModel } from "../llm";
import { createSearchTool } from "../tools/searchTool";
import type { ResearchStateType } from "../state";
import { ResolverOutputSchema } from "../schemas";

const RESOLVER_PROMPT = `You are a company resolution agent for an investment research system.

Input: a raw company name or description typed by a user (may be informal, misspelled, or ambiguous,
e.g. "apple", "the company that makes teslas", "RIL").

Your job:
1. Identify the most likely publicly-traded company and its primary stock ticker + exchange.
2. If the name is genuinely ambiguous between two plausible public companies (not just "Apple Inc is
   obviously Apple"), return a clarification request instead of guessing.
3. If the company is privately held / not publicly traded, say so clearly — do not invent a ticker.

You have a web_search tool. Use it to confirm the ticker and exchange before answering — do not rely
on memory alone, tickers and listings change.

Respond ONLY in this JSON shape (no markdown, no extra text):
{
  "status": "resolved" | "ambiguous" | "not_public",
  "name": string | null,
  "ticker": string | null,
  "exchange": string | null,
  "sector": string | null,
  "clarification_question": string | null
}`;

export async function resolverNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  const traceStart = {
    node: "resolver",
    status: "running" as const,
    message: `Resolving company: "${state.companyInput}"`,
    timestamp: new Date().toISOString(),
  };

  try {
    const model = getModel(0);
    const searchTool = createSearchTool(3);
    const modelWithTools = model.bindTools([searchTool], { parallel_tool_calls: false });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const history: any[] = [
      { role: "system", content: RESOLVER_PROMPT },
      { role: "user", content: state.companyInput },
    ];

    let response = await modelWithTools.invoke(history);

    let toolCallCount = 0;
    while (response.tool_calls && response.tool_calls.length > 0 && toolCallCount < 3) {
      history.push(response);
      for (const toolCall of response.tool_calls) {
        const result = await searchTool.invoke(toolCall.args as { query: string });
        history.push({
          role: "tool" as const,
          content: typeof result === "string" ? result : JSON.stringify(result),
          tool_call_id: toolCall.id || "",
        });
      }
      response = await modelWithTools.invoke(history);
      toolCallCount++;
    }

    // In order to guarantee clean JSON output without tool-call interference,
    // we make one final call to the base model (without tools) to format the collected history into the requested JSON schema.
    const finalResponse = await model.invoke([
      ...history,
      response,
      { role: "user", content: "Now, please resolve the company and output ONLY a JSON object that matches the schema described in the system instructions. Do not include any other conversational text or markdown codeblocks, just the JSON." }
    ]);

    const text = typeof finalResponse.content === "string" ? finalResponse.content : JSON.stringify(finalResponse.content);
    const { extractJSON } = require("../jsonParser");
    const parsed = ResolverOutputSchema.parse(extractJSON(text));

    return {
      resolvedCompany: parsed,
      trace: [
        traceStart,
        {
          node: "resolver",
          status: "completed",
          message: parsed.status === "resolved"
            ? `Resolved: ${parsed.name} (${parsed.ticker} on ${parsed.exchange})`
            : parsed.status === "ambiguous"
            ? `Ambiguous — ${parsed.clarification_question}`
            : `Not publicly traded: ${parsed.name || state.companyInput}`,
          timestamp: new Date().toISOString(),
        },
      ],
    };
  } catch (error) {
    return {
      resolvedCompany: {
        status: "error", name: null, ticker: null, exchange: null, sector: null,
        clarification_question: `Error resolving company: ${error instanceof Error ? error.message : String(error)}`,
      },
      trace: [
        traceStart,
        { node: "resolver", status: "error", message: `Error: ${error instanceof Error ? error.message : String(error)}`, timestamp: new Date().toISOString() },
      ],
    };
  }
}
