import { getModel } from "../llm";
import { createSearchTool } from "../tools/searchTool";
import type { ResearchStateType } from "../state";
import { NewsSentimentOutputSchema } from "../schemas";

const NEWS_SENTIMENT_PROMPT = `You are a news and sentiment analyst inside an AI investment research system, focused on ONE company.

Use your search tool to find news from the last 3-6 months covering: major announcements, earnings surprises, leadership changes, lawsuits/regulatory action, and analyst sentiment shifts.

Rules:
- Prioritize recency. Old news that's no longer relevant should be dropped.
- Distinguish between confirmed facts and speculation/rumor explicitly.
- Do not quote articles verbatim beyond a short phrase — paraphrase and cite the source.
- Produce a directional sentiment read (positive / neutral / negative / mixed) with your reasoning.
- In the citations list, ensure that every "source" is a direct, fully-formed HTTP/HTTPS URL from the search tool results. Do not use generic names like "Yahoo Finance" or "Reuters" unless no URL is available.

Respond ONLY in this JSON shape (no markdown, no extra text):
{
  "sentiment": "positive" | "neutral" | "negative" | "mixed",
  "key_events": [{ "event": string, "date": string, "impact": string }],
  "summary": string,
  "citations": [{ "claim": string, "source": string }]
}`;

export async function newsSentimentNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  const ticker = state.resolvedCompany?.ticker;
  const companyName = state.resolvedCompany?.name || state.companyInput;
  const traceStart = {
    node: "newsSentiment",
    status: "running" as const,
    message: `Analyzing news & sentiment for ${companyName}`,
    timestamp: new Date().toISOString(),
  };

  try {
    const model = getModel(0);
    const searchTool = createSearchTool(5);
    const modelWithTools = model.bindTools([searchTool], { parallel_tool_calls: false });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const messages: any[] = [
      { role: "system", content: NEWS_SENTIMENT_PROMPT },
      { role: "user", content: `Analyze recent news and sentiment for ${companyName} (ticker: ${ticker}).` },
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
      { role: "user", content: "Now, please synthesize all the gathered news and sentiment data and output ONLY a JSON object that matches the schema described in the system instructions. Do not include any other conversational text or markdown codeblocks, just the JSON." }
    ]);

    const text = typeof finalResponse.content === "string" ? finalResponse.content : JSON.stringify(finalResponse.content);
    const { extractJSON } = require("../jsonParser");
    const parsed = NewsSentimentOutputSchema.parse(extractJSON(text));
    return {
      newsSentiment: parsed,
      trace: [traceStart, { node: "newsSentiment", status: "completed", message: `Sentiment: ${parsed.sentiment}`, timestamp: new Date().toISOString() }],
    };
  } catch (error) {
    return {
      newsSentiment: {
        sentiment: "neutral", key_events: [],
        summary: `Error: ${error instanceof Error ? error.message : String(error)}`, citations: [],
      },
      trace: [traceStart, { node: "newsSentiment", status: "error", message: `Error: ${error instanceof Error ? error.message : String(error)}`, timestamp: new Date().toISOString() }],
    };
  }
}
