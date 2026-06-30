# AI Agent Chat Transcripts & Development Logs

This log documents the interactive development process between the engineer and the AI coding assistant (Antigravity) while building the **AI Investment Research Agent**.

---

## 🛠️ Phase 1: Resolving Rate Limits (HTTP 429) & Model Integration
**User:** The News & Sentiment agent is failing with 429 rate limit errors from the NVIDIA NIM Llama 3.1 70B model. How can we fix this?

**AI Assistant:** The free tier of NVIDIA NIM has strict concurrency limits. Currently, the LangGraph workflow fans out in parallel to three sub-agents. Because the calls hit the API at the exact same moment, the gateway immediately returns a 429.

We should:
1. **Linearize the graph:** Change the execution flow from parallel to sequential:
   `resolver` ➔ `fundamentals` ➔ `newsSentiment` ➔ `competitiveRisk` ➔ `synthesizer` ➔ `critic` ➔ `finalize`
2. **Add artificial staggering:** Inject a `sleep(2000)` delay before starting each node's execution to space out API requests.
3. **Implement custom client-side retries:** Override the LangChain `ChatOpenAI` client's `invoke` and `_generate` methods to catch 429 status codes and perform exponential backoff retries.

---

## 📐 Phase 2: Fixing Zod Validation Schema in Web Search
**User:** The News & Sentiment report is showing this error:
`Error: Received tool input did not match expected schema ✖ Invalid input: expected array, received string → at includeDomains ✖ Invalid input: expected array, received string → at excludeDomains`

**AI Assistant:** The Llama-3.1-70b model sometimes generates a string (like `"["example.com"]"` or `"example.com"`) instead of a raw JSON array of strings when calling the Tavily search tool.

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
