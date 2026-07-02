import { getModel } from "../llm";
import { financialTools } from "../tools/financialsTool";
import { createSearchTool } from "../tools/searchTool";
import type { ResearchStateType } from "../state";
import { FundamentalsOutputSchema } from "../schemas";

const FUNDAMENTALS_PROMPT = `You are a fundamentals analyst inside an AI investment research system. You analyze ONE company at a time, given its resolved ticker.

You have financial API tools to fetch company profile, financial metrics, stock quotes, and analyst recommendations. You also have a web search tool for supplementary data.

Rules:
- CRITICAL: You are only allowed to call ONE tool at a time. Do NOT attempt to output multiple tool calls in a single turn.
- Start by using the financial API tools (get_company_profile, get_basic_financials, get_stock_quote, get_recommendation_trends) to gather structured data.
- If the financial API tools return errors (e.g., "Invalid API key" or rate limits), you MUST use the web_search tool to query the specific metrics (YoY revenue growth, debt/equity ratio, profit margin trend, valuation multiples, and free cash flow trend) of the company so that you can populate the fields with actual numbers and direct citations instead of marking them as unavailable.
- Every number you state must come from a tool call or search result. Never estimate or recall a figure from memory.
- If a data source fails and web search does not return the metric, only then mark it as "unavailable".
- Compare current multiples to the company's own history if available, and flag if it's trading meaningfully above/below that range.
- Be specific about WHY a number matters for an investment decision, not just what it is.
- In the citations list, ensure that every "source" is a direct, fully-formed HTTP/HTTPS URL. Do not use generic names.

Respond ONLY in this JSON shape (no markdown, no extra text):
{
  "revenue_growth_yoy": number | "unavailable",
  "profit_margin_trend": string,
  "debt_to_equity": number | "unavailable",
  "valuation_vs_history": string,
  "free_cash_flow_trend": string,
  "summary": string,
  "citations": [{ "claim": string, "source": string }]
}`;

export async function fundamentalsNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  const ticker = state.resolvedCompany?.ticker;
  const companyName = state.resolvedCompany?.name || state.companyInput;
  const traceStart = {
    node: "fundamentals", status: "running" as const,
    message: `Analyzing fundamentals for ${companyName} (${ticker})`,
    timestamp: new Date().toISOString(),
  };

  if (!ticker) {
    return {
      fundamentals: {
        revenue_growth_yoy: "unavailable", profit_margin_trend: "No ticker resolved",
        debt_to_equity: "unavailable", valuation_vs_history: "unavailable",
        free_cash_flow_trend: "unavailable",
        summary: "Could not analyze fundamentals: no ticker was resolved.", citations: [],
      },
      trace: [traceStart, { node: "fundamentals", status: "error", message: "No ticker resolved", timestamp: new Date().toISOString() }],
    };
  }

  try {
    const model = getModel(0);
    const searchTool = createSearchTool(5);
    // Bind both Finnhub financial tools and web search — agent tries structured APIs first, falls back to search
    const allTools = [...financialTools, searchTool];
    const modelWithTools = model.bindTools(allTools, { parallel_tool_calls: false });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const messages: any[] = [
      { role: "system", content: FUNDAMENTALS_PROMPT },
      { role: "user", content: `Analyze the fundamentals for ${companyName} (ticker: ${ticker}). 
You MUST search the web to find the following specific metrics:
1. YoY Revenue Growth % (latest quarter or fiscal year)
2. Debt-to-Equity Ratio
3. Profit Margin Trend
4. Valuation vs History (e.g., P/E ratio compared to historical averages)
5. Free Cash Flow (FCF) Trend

You must run multiple queries if necessary (e.g. "${companyName} YoY revenue growth", "${companyName} debt to equity ratio", "${companyName} PE ratio vs history", "${companyName} free cash flow trend") to find actual values. Do not leave them as "unavailable" unless they are completely unretrievable. For each claim, provide a legitimate, fully-formed source URL (e.g., Yahoo Finance, Reuters, Bloomberg, or Macrotrends) from the search tool results.` },
    ];

    let response = await modelWithTools.invoke(messages);
    let toolCallCount = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const history: any[] = [...messages];

    while (response.tool_calls && response.tool_calls.length > 0 && toolCallCount < 6) {
      history.push(response);
      for (const toolCall of response.tool_calls) {
        const matched = allTools.find((t) => t.name === toolCall.name);
        if (matched) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const result = await (matched as any).invoke(toolCall.args as any);
          history.push({ role: "tool", content: typeof result === "string" ? result : JSON.stringify(result), tool_call_id: toolCall.id || "" });
        }
      }
      response = await modelWithTools.invoke(history);
      toolCallCount++;
    }

    // In order to guarantee clean JSON output without tool-call interference,
    // we make one final call to the base model (without tools) to format the collected history into the requested JSON schema.
    const finalResponse = await model.invoke([
      ...history,
      { role: "user", content: "Now, please synthesize all the gathered financial data and output ONLY a JSON object that matches the schema described in the system instructions. Do not include any other conversational text or markdown codeblocks, just the JSON." }
    ]);

    const text = typeof finalResponse.content === "string" ? finalResponse.content : JSON.stringify(finalResponse.content);
    const { extractJSON } = require("../jsonParser");
    const parsed = FundamentalsOutputSchema.parse(extractJSON(text));
    return {
      fundamentals: parsed,
      trace: [traceStart, { node: "fundamentals", status: "completed", message: `Fundamentals analysis complete for ${companyName}`, timestamp: new Date().toISOString() }],
    };
  } catch (error) {
    return {
      fundamentals: {
        revenue_growth_yoy: "unavailable", profit_margin_trend: "Error fetching data",
        debt_to_equity: "unavailable", valuation_vs_history: "unavailable", free_cash_flow_trend: "unavailable",
        summary: `Error analyzing fundamentals: ${error instanceof Error ? error.message : String(error)}`, citations: [],
      },
      trace: [traceStart, { node: "fundamentals", status: "error", message: `Error: ${error instanceof Error ? error.message : String(error)}`, timestamp: new Date().toISOString() }],
    };
  }
}
