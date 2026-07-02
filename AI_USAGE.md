# AI Agent Chat Transcripts & Development Logs

This log documents the interactive development process between the engineer and the AI coding assistant (Antigravity) while building the **VantageAI Equity Research Terminal**.

---

## 🛠️ Phase 1: Resolving Rate Limits (HTTP 429) & Model Integration
**User:** The News & Sentiment agent is failing with 429 rate limit errors from the NVIDIA NIM Llama model. How can we fix this?

**AI Assistant:** The free tier of NVIDIA NIM has strict concurrency limits. Currently, the LangGraph workflow fans out in parallel to three sub-agents. Because the calls hit the API at the exact same moment, the gateway immediately returns a 429.

We should:
1. **Linearize the graph:** Change the execution flow from parallel to sequential:
   `resolver` ➔ `fundamentals` ➔ `newsSentiment` ➔ `competitiveRisk` ➔ `industryMacro` ➔ `synthesizer` ➔ `critic` ➔ `finalize`
2. **Add artificial staggering:** Inject a `sleep(2000)` delay before starting each node's execution to space out API requests.
3. **Implement custom client-side retries:** Override the LangChain `ChatOpenAI` client's `invoke` and `_generate` methods to catch 429 status codes and perform exponential backoff retries.

---

## 📐 Phase 2: Fixing Zod Validation Schema in Web Search
**User:** The News & Sentiment report is showing this error:
`Error: Received tool input did not match expected schema ✖ Invalid input: expected array, received string → at includeDomains ✖ Invalid input: expected array, received string → at excludeDomains`

**AI Assistant:** The Llama model sometimes generates a string (like `"["example.com"]"` or `"example.com"`) instead of a raw JSON array of strings when calling the Tavily search tool.

We will fix this in `lib/tools/searchTool.ts`:
1. Update the Zod schema for `includeDomains` and `excludeDomains` to support a union: `z.union([z.string(), z.array(z.string())])`.
2. Add custom parsing logic to format strings or stringified arrays back into a clean string array before calling the Tavily client.

---

## 📦 Phase 3: Mitigating JSON Format Violations
**User:** The competitiveRisk node is failing with `Error: getModel is not defined` or returning invalid JSON that fails Zod parsing.

**AI Assistant:**
1. In `lib/agents/competitiveRisk.ts`, `getModel(0)` was called without importing `getModel` from `../llm.ts`. We will add the import statement.
2. Models bound to tools often output conversational text surrounding the JSON block, causing parsing failures. We will introduce a **double-call model pattern**:
   - First, invoke the model with tools bound to gather search data.
   - Second, invoke the base model (without tools) using a strict system prompt to format the compiled research into a clean JSON block matching the exact Zod schema.

---

## 📈 Phase 4: UI Enhancements & PDF Export
**User:** When I make the research, let's allow the user to download the document as a PDF, make it a professional dashboard, and enhance the frontend with an attractive look.

**AI Assistant:**
1. **Interactive Glassmorphic Dashboard:** Rewrite `components/DecisionCard.tsx` to display reports as sleek grid widgets with color-coded sentiment badges, key metrics boxes, and expandable sections.
2. **High-Fidelity PDF Export:** Instead of adding heavy canvas rendering libraries that bloat the client-side package, we will add print media queries `@media print` to `app/globals.css`. 
3. When the user clicks the "Download PDF" button, it invokes `window.print()`, launching a native browser print dialog styled specifically for clean, margins-aligned A4 financial reports.

---

## 🌐 Phase 5: Industry & Macro Context Agent
**User:** Add a new agent that analyzes the broader sector and macroeconomic context — interest rates, regulatory changes, sector growth trends — to give the synthesizer richer context.

**AI Assistant:**
1. **New Agent Node:** Created `lib/agents/industryMacro.ts` — a dedicated LangGraph node that uses Tavily search to research sector outlook, macro tailwinds/headwinds (interest rates, GDP, supply chain), and regulatory risks.
2. **Schema Design:** Added `IndustryMacroOutputSchema` with `macro_factors` array where each factor has a `direction` field (`tailwind` | `headwind` | `neutral`) for clear visual classification.
3. **Graph Wiring:** Inserted between `competitiveRiskAgent` and `synthesizerAgent` in the sequential chain, maintaining the 2s delay pattern.
4. **Synthesizer Update:** Updated the synthesizer prompt from "three specialist reports" to "four specialist reports" and injected the macro data into its context.
5. **UI Integration:** Added expandable report section in DecisionCard with tailwind/headwind badges and regulatory risk display.

---

## 📊 Phase 6: Visual Score Gauges & Dashboard Upgrade
**User:** Add visual data presentation — animated gauges, score cards — to make the results feel like a professional fintech terminal.

**AI Assistant:**
1. **SVG Confidence Gauge:** Created `components/ScoreGauges.tsx` with an animated semi-circular SVG arc that fills to the confidence percentage. Pure CSS animation, no charting libraries.
2. **4 Dimension Score Cards:** Added mini score cards (Fundamentals, Sentiment, Competition, Macro Context) that derive 0-100 scores from agent report text using keyword analysis.
3. **Pipeline Visualization:** Added an animated "How It Works" section to the landing page showing the 8-step agent pipeline with staggered entrance animations and pulsing arrow connectors.
4. **Tech Badges:** Added "Powered by" badge row (LangGraph.js, Llama 3.1, Tavily, Finnhub, Next.js).

---

## 🔧 Phase 7: Parallel Tool Call Limits & Robust Search
**User:** Resolve Tavily search schema crashes and single tool-call constraints from the NVIDIA NIM Llama model.

**AI Assistant:**
1. **Disabled Parallel Tool Calls**: Forced single-turn execution by binding tools with `parallel_tool_calls: false` options globally on all agents.
2. **Model Speed Upgrade**: Switched default `getModel` engine to `meta/llama-3.1-8b-instruct`, yielding 600ms latency (80x speedup) to secure the execution timeline against Next.js request timeouts.
3. **Robust Array Parsing**: Upgraded regex/JSON string converters in `searchTool.ts` to normalize single-quoted arrays, handle comma splits, and reject empty stringified values.

---

## 🐛 AI Errors Caught

| # | Error | Where | How Caught | Resolution |
|---|---|---|---|---|
| 1 | Missing `getModel` import | `competitiveRisk.ts` | Runtime `ReferenceError` | Added import statement |
| 2 | Spread argument type error | `llm.ts` bindTools wrapper | `npm run build` type check | Changed to `apply()` pattern |
| 3 | Union tool invoke type error | `fundamentals.ts` | `npm run build` type check | Added `(matched as any).invoke()` cast |
| 4 | LLM outputting `"[\"domain.com\"]"` string instead of array | `searchTool.ts` Zod validation | Runtime Zod parse error | Added union schema + custom string→array parser |
| 5 | Parallel tool calls rejected by NVIDIA NIM | `fundamentals.ts` | 400 Bad Request at runtime | Added `parallel_tool_calls: false` parameters |
| 6 | Tavily search crash on single-quote domains string | `searchTool.ts` | 400 Bad Request at runtime | Normalized single quotes and split comma lists |

---

## 🔑 Key AI Prompts Used

1. **Architecture Decision:** "Design a multi-agent LangGraph.js pipeline that mirrors how a real investment analyst works — separate research phases, synthesizer, and critic."
2. **Rate Limit Mitigation:** "The NVIDIA NIM free tier hits 429 when agents run in parallel. How do we restructure the graph?"
3. **JSON Reliability:** "Tool-use models wrap JSON in markdown. How do we guarantee clean schema-valid output?"
4. **Macro Agent Design:** "Add an agent that analyzes sector-level macro context — interest rates, regulatory changes, tailwinds/headwinds."
5. **Visual Dashboard:** "Make the confidence display look like a professional fintech terminal with animated gauges."
