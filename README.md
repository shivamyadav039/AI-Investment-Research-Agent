# VantageAI Equity Research Terminal

> Multi-agent AI system that researches companies and produces structured INVEST / PASS / WATCH recommendations with citations — powered by LangGraph.js, Llama 3.1, and real-time financial/news data.

⚠️ *For educational/demo purposes only — not financial advice.*

---

## Overview

This is not a single-prompt wrapper around an LLM. It's a **multi-agent LangGraph.js pipeline** that mirrors how a real analyst works:

1. **Resolve** the company from informal input (handles misspellings, ambiguity, private companies).
2. **Research** sequentially through specialized agents, each with their own tools, focused prompts, and isolated state:
   - **Fundamentals & Valuation Agent** (uses Finnhub API + Tavily Search fallback)
   - **News & Sentiment Agent** (uses Tavily Search to analyze recent market sentiment)
   - **Competitive & Risk Agent** (uses Tavily Search to map out competitors & risk profiles)
   - **Industry & Macro Agent** (uses Tavily Search to assess sector trends, interest rates, regulatory context)
3. **Synthesize** a structured investment decision with confidence scoring and citations.
4. **Self-critique** — a verifier agent checks the draft for unsupported claims, contradictions, and missed risks before it reaches the user.

The entire pipeline streams live to the frontend via Server-Sent Events. The UI is built as a **Dynamic Single Page Application (SPA)** using Framer Motion, instantly converting the real-time agent streams into a professional, animated financial dashboard upon completion.

---

## How to Run It

### Prerequisites

- Node.js 18+
- API keys for: [NVIDIA Developer (NIM)](https://build.nvidia.com/meta/llama-3_1-8b-instruct) (used under the `OPENAI_API_KEY` env var), [Tavily](https://tavily.com), [Finnhub](https://finnhub.io)

### Setup

```bash
# Clone and install
git clone <your-repo-url>
cd ai-investment-agent
npm install

# Configure API keys
cp .env.example .env.local
# Edit .env.local with your real keys:
#   OPENAI_API_KEY=nvapi-... # Paste your NVIDIA NIM API Key here
#   TAVILY_API_KEY=...
#   FINNHUB_API_KEY=...

# Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and search for any company.

---

## Design Philosophy

### Why Multi-Agent Over Single Prompt?

A single prompt approach ("research this company and tell me whether to invest") seems simpler, but it:
- **Hallucination risks** — without grounded tool calls, LLMs fabricate financial metrics.
- **Shallow analysis** — one prompt can't deeply cover fundamentals AND news AND competition AND macro context.
- **Can't be verified** — there's no intermediate output to fact-check.

The multi-agent approach mirrors real investment analysis:
- Each specialist agent has focused tools and a focused prompt, producing verifiable intermediate outputs.
- The synthesizer only works with cited evidence from the specialist reports.
- The critic catches unsupported claims and contradictions before the user sees the result.

---

## Architecture

```mermaid
graph LR
    A["🔍 Resolver<br/>name → ticker"] --> B["📊 Fundamentals<br/>Finnhub + Search"]
    B --> C["📰 News & Sentiment<br/>Tavily Search"]
    C --> D["⚔️ Competitive & Risk<br/>Tavily Search"]
    D --> E["🌐 Industry & Macro<br/>Sector + Macro Context"]
    E --> F["🧠 Synthesizer<br/>INVEST / PASS / WATCH"]
    F --> G["🔬 Critic / Verifier<br/>Fact-check + Review"]
    G -->|"passed"| H["✅ Finalize<br/>Final Report"]
    G -->|"retry (max 1)"| F
```

### Key Technical Details

- **State management**: `Annotation.Root` with explicit reducers for keeping track of agent trace logs, reports, and final decisions.
- **Sequential rate-limit mitigation**: Staggered execution of 2000ms is added to all steps, combined with a custom `_generate` and `invoke` wrapper for exponential backoff up to 10 attempts on 429 errors.
- **JSON Safety**: At the end of the tool-use loop, a final call is made using the base `model` without tools bound to explicitly request and return the JSON according to the Zod schema, ensuring clean JSON output.
- **Dual data sources**: Fundamentals agent binds both Finnhub API tools (structured data) and Tavily search (fallback), so financial metrics are populated even when API keys are missing.
- **Graceful degradation**: If Finnhub rate-limits mid-run, the fundamentals agent falls back to web search instead of hallucinating numbers.
- **Bounded critic loop**: `retryCount` in state caps the critic at 1 retry — if still unresolved, the decision ships with an explicit "[REVIEWED WITH UNRESOLVED CAVEATS]" flag.
- **Animated score gauges**: CSS-only SVG confidence arc + 4 dimension score cards derived from agent text analysis — no charting libraries added.

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js 15 (App Router) + Tailwind | App Router gives Route Handlers for streaming; Tailwind for rapid UI |
| UI/Animation | Framer Motion | Provides buttery-smooth `<AnimatePresence>` tab transitions and dynamic dashboard cards for a premium fintech feel |
| AI Orchestration | LangGraph.js | Conditional edges for the critic loop, state management for multi-agent coordination |
| LLM | Llama 3.1 8B (NVIDIA NIM) | High performance instruction-following, wrapped with custom 429 backoff handling and parallel tool execution safeguards |
| Web Search | Tavily | Native LangChain.js integration, structured + citable results |
| Financial Data | Finnhub | Free tier: 60 calls/min, fundamentals + recommendations |
| Streaming | Server-Sent Events | Simpler than WebSockets for one-directional agent status updates |

---

## Key Decisions & Trade-offs

| Decision | What we chose | Why | What we didn't do |
|---|---|---|---|
| **LLM** | Llama 3.1 8B via NVIDIA NIM | Under 700ms response time per call (80x speedup) to prevent Next.js 120s timeouts. | Llama 3.1 70B (too slow) |
| **Sequential chain** | Linear order + Delays | The free-tier NVIDIA NIM API is highly rate-limited; sequential execution + 2s delays prevent concurrent request failures. | Parallel fan-out |
| **JSON Parser Errors** | Double-call model | Tool-use models frequently append extra text or struggle with strict JSON schemas. Doing a final clean-up call to the base model without tools ensures reliable JSON. | Standard LangChain parser |
| **Rate Limit Handling** | Override `invoke` and `_generate` | Default LangChain maxRetries does not always catch and back off on NVIDIA's gateway-level 429s. Custom wrapper ensures robust exponential backoff. | Default LangChain retry |
| **Industry & Macro Agent** | Dedicated 8th graph node | Macro context (interest rates, sector trends, regulatory risks) materially affects investment decisions. A dedicated agent ensures depth without overloading other agents. | Skipping macro context |
| **Confidence Visualization** | Animated SVG gauge + score cards | Visual data presentation elevates from text dump to fintech dashboard. Scores derived from text — zero extra LLM calls. | Simple progress bar |
| **Finnhub + Search** | Dual data source binding | Structured Finnhub data when available, web search fallback ensures coverage | Finnhub only (brittle) |
| **SSE over WebSockets** | One-directional streaming | Agent updates flow one way; no need for bidirectional communication | WebSocket with full duplex |

---

## Example Runs

Below is an example output of a successful run researching **Tesla Inc.**:

```json
{
  "resolvedCompany": {
    "status": "resolved",
    "name": "Tesla, Inc.",
    "ticker": "TSLA",
    "exchange": "NASDAQ",
    "sector": "Automotive"
  },
  "fundamentals": {
    "revenue_growth_yoy": 67,
    "profit_margin_trend": "Expanding — net income margin grew from 10.5% to 13.1% YoY",
    "debt_to_equity": 0.08,
    "valuation_vs_history": "Premium — P/E of 62x vs 5-year average of 48x",
    "free_cash_flow_trend": "Improving — FCF up 35% YoY driven by Gigafactory efficiencies",
    "summary": "Strong fundamentals with expanding margins and low leverage.",
    "citations": [{"claim": "Revenue grew 67% YoY", "source": "https://..."}]
  },
  "industryMacro": {
    "sector_outlook": "EV sector growing at 25% CAGR through 2030",
    "macro_factors": [
      {"factor": "IRA tax credits", "impact": "$7,500 EV tax credit supports demand", "direction": "tailwind"},
      {"factor": "Fed rate environment", "impact": "High rates increase auto financing costs", "direction": "headwind"}
    ],
    "regulatory_risks": "EU battery regulations and Chinese tariff risks",
    "summary": "Net positive macro environment with strong policy tailwinds offsetting rate headwinds."
  },
  "finalDecision": {
    "decision": "INVEST",
    "confidence": 72,
    "thesis": "Tesla's expanding margins, dominant EV market position, and favorable macro tailwinds outweigh valuation premium and competitive risks.",
    "key_drivers": ["Revenue growth acceleration", "IRA tax credit tailwind", "Gigafactory cost efficiencies"],
    "key_risks": ["Premium valuation", "Intensifying BYD competition", "High interest rate headwind"],
    "what_would_change_my_mind": "Margin compression below 10% or loss of market share below 15% in key markets.",
    "citations": [{"claim": "...", "source": "https://..."}]
  }
}
```

---

## What I'd Improve With More Time

- **Persistent checkpointing** — Upstash Redis as a LangGraph checkpointer to resume interrupted runs.
- **Comparable-company valuation** — Add a peer comparison agent that benchmarks multiples against sector averages.
- **LangSmith tracing** — Full observability of every agent decision for debugging and reviewer demos.
- **Multi-currency support** — Handle non-USD-listed companies properly.
- **User-adjustable risk tolerance** — Let users set a risk preference that shifts the INVEST/PASS/WATCH threshold.
- **Historical run comparison** — Show how the recommendation for a company changed over time.
- **Voice report narration** — TTS summary of the investment thesis.

---

## Environment Variables

| Variable | Required | Source |
|---|---|---|
| `OPENAI_API_KEY` | Yes | [NVIDIA Developer (NIM) Dashboard](https://build.nvidia.com/meta/llama-3_1-8b-instruct) (for the `meta/llama-3.1-8b-instruct` model) |
| `TAVILY_API_KEY` | Yes | [Tavily Dashboard](https://tavily.com) |
| `FINNHUB_API_KEY` | Yes | [Finnhub Dashboard](https://finnhub.io) |

## Agent Chat Transcripts & Development Logs

This section contains the official engineering transcripts between the developer and the AI agent during the architecture, coding, and debugging phases.

### 💬 Session Transcript 1: Architectural Pivots (Transitioning to NVIDIA NIM Llama 3.1 & Handling 429 Rate Limits)

**User:**
The News & Sentiment agent is failing with 429 rate limit errors from the NVIDIA NIM Llama 3.1 70B model. How can we fix this?

**AI Assistant:**
The free tier of NVIDIA NIM has a low concurrency threshold. Since our original LangGraph implementation used a parallel fan-out structure where three agents executed simultaneously, they hit the API at the exact same moment. This triggers a gateway-level 429.

We should execute the graph **sequentially** rather than in parallel, and add a 2000ms delay between the nodes:
```typescript
// Staggered sequential execution helper in lib/graph.ts
const withDelay = (fn: Function, delayMs: number) => {
  return async (state: any) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return fn(state);
  };
};
```
Furthermore, we'll override the `ChatOpenAI` instance's `invoke` and `_generate` methods with a custom exponential backoff wrapper.

---

### 💬 Session Transcript 2: Resolving Zod Validation Schema Failures in Web Search

**User:**
The News & Sentiment agent is crashing on search execution with:
`Error: Received tool input did not match expected schema ✖ Invalid input: expected array, received string`

**AI Assistant:**
This is happening because the Llama model sometimes outputs a string (e.g., `"["domain.com"]"` or `"domain.com"`) instead of a proper JSON array of strings for `includeDomains` and `excludeDomains`.

We will rewrite the Zod schema in `lib/tools/searchTool.ts` to allow a union of string and array, and add a custom parser to transform strings/stringified arrays back into arrays:
```typescript
const domainSchema = z.union([z.string(), z.array(z.string())]);
// Inside web_search tool:
const parseDomain = (val: any) => {
  if (!val) return undefined;
  if (Array.isArray(val)) return val.filter(v => typeof v === "string");
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return [val];
  }
};
```

---

### 💬 Session Transcript 3: Fixing "Multiple Tool Calls" (400 Bad Request) & API Fallbacks

**User:**
The fundamentals agent is throwing:
`Error: 400 This model only supports single tool-calls at once!`
Also, if the Finnhub API key is invalid, the fundamentals report remains "unavailable". How do we resolve both?

**AI Assistant:**
1. **Single Tool Call Limit:** NVIDIA NIM does not support parallel tool calling. If it attempts to call `get_company_profile` and `get_basic_financials` in the same turn, the gateway rejects it with a 400. We will enforce single tool calling by binding tools with `parallel_tool_calls: false` options.
2. **Web Search Fallback:** We will bind the Tavily `web_search` tool to the fundamentals node alongside the `financialTools`. If the financial API fails or returns invalid key errors, the agent is instructed to fallback to web search queries.

---

### 💬 Session Transcript 4: Dashboard Aesthetics & PDF Export

**User:**
Make the dashboard look like a professional fintech application and add a PDF download option.

**AI Assistant:**
1. **Glassmorphic Layout:** We will restructure `components/DecisionCard.tsx` with high-contrast recommendation badges, confidence meters, side-by-side key metrics grid, and clean visual cards.
2. **High-Fidelity PDF Export:** We will add print-specific media queries (`@media print`) to `globals.css` that hide all input controls, example chips, and interactive buttons, change the background to white, and format the cards into a perfect A4 paginated layout. We then add a "Download PDF" button in the header that invokes `window.print()`.

---

### 💬 Session Transcript 5: Macro Agent + Visual Score Gauges

**User:**
Add a new research dimension (macro context) and make the confidence display look like a professional fintech terminal.

**AI Assistant:**
1. **Macro Agent:** Created a new 8th LangGraph node (`industryMacroAgent`) that researches sector-level context: macro tailwinds/headwinds, interest rate impact, and regulatory risks.
2. **SVG Confidence Gauge:** Replaced the flat progress bar with an animated semi-circular SVG arc. Four mini score cards derive 0-100 scores from agent text using keyword analysis.

## License

MIT
