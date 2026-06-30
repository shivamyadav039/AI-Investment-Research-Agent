# AI Investment Research Agent

> Multi-agent AI system that researches companies and produces structured INVEST / PASS / WATCH recommendations with citations — powered by LangGraph.js, NVIDIA NIM Llama 3.1 70B, and real-time financial/news data.

⚠️ *For educational/demo purposes only — not financial advice.*

---

## Overview

This is not a single-prompt wrapper around an LLM. It's a **multi-agent LangGraph.js pipeline** that mirrors how a real analyst works:

1. **Resolve** the company from informal input (handles misspellings, ambiguity, private companies).
2. **Research** sequentially through specialized agents, each with their own tools, focused prompts, and isolated state:
   - **Fundamentals & Valuation Agent** (uses Finnhub API for corporate profile & metrics)
   - **News & Sentiment Agent** (uses Tavily Search to analyze recent market sentiment)
   - **Competitive & Risk Agent** (uses Tavily Search to map out competitors & risk profiles)
3. **Synthesize** a structured investment decision with confidence scoring and citations.
4. **Self-critique** — a verifier agent checks the draft for unsupported claims, contradictions, and missed risks before it reaches the user.

The entire pipeline streams live to the frontend via Server-Sent Events, so the user sees each agent's progress in real time instead of staring at a spinner.

---

## How to Run It

### Prerequisites

- Node.js 18+
- API keys for: [NVIDIA Developer (NIM)](https://build.nvidia.com/meta/llama-3_1-70b-instruct) (used under the `OPENAI_API_KEY` env var), [Tavily](https://tavily.com), [Finnhub](https://finnhub.io)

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

## How It Works

### Architecture

```
User Input ("apple", "RIL", "the company that makes teslas")
        │
        ▼
┌─────────────────────┐
│   RESOLVER AGENT    │  Llama 3.1 70B + Tavily Search
│   name → ticker     │  Handles ambiguity, misspellings,
│                     │  private companies
└─────────┬───────────┘
          │ (resolved)
          ▼
┌─────────────────────┐
│ FUNDAMENTALS AGENT  │  Llama 3.1 70B + Finnhub API
│ (2s delay before)   │  (profile, metrics, quote, etc.)
└─────────┬───────────┘
          │
          ▼
┌─────────────────────┐
│  NEWS & SENTIMENT   │  Llama 3.1 70B + Tavily Search
│ (2s delay before)   │  sentiment analysis with citations
└─────────┬───────────┘
          │
          ▼
┌─────────────────────┐
│ COMPETITIVE & RISK  │  Llama 3.1 70B + Tavily Search
│ (2s delay before)   │  Names specific competitors, concrete risks
└─────────┬───────────┘
          │
          ▼
┌───────────────────────┐
│  DECISION SYNTHESIZER │  Llama 3.1 70B (without tools)
│  INVEST / PASS / WATCH│  Citations-backed thesis
└───────────┬───────────┘
                      ▼
┌───────────────────────┐
│  CRITIC / VERIFIER    │  Checks for:
│                       │  • Unsupported claims
│  passed? ──yes──→ ✅  │  • Internal contradictions
│     │                  │  • Inflated confidence
│     no (max 1 retry)  │  • Missed high-severity risks
│     │                  │
│     └──→ back to      │
│          synthesizer   │
└───────────┴───────────┘
```

### Key Technical Details

- **State management**: `Annotation.Root` with explicit reducers for keeping track of agent trace logs, reports, and final decisions.
- **Sequential rate-limit mitigation**: Staggered execution of 2000ms is added to all steps, combined with a custom `_generate` and `invoke` wrapper for exponential backoff up to 10 attempts on 429 errors.
- **JSON Safety**: At the end of the tool-use loop, a final call is made using the base `model` without tools bound to explicitly request and return the JSON according to the Zod schema, ensuring clean JSON output.
- **Graceful degradation**: If Finnhub rate-limits mid-run, the fundamentals agent reports "data unavailable" instead of hallucinating numbers.
- **Bounded critic loop**: `retryCount` in state caps the critic at 1 retry — if still unresolved, the decision ships with an explicit "[REVIEWED WITH UNRESOLVED CAVEATS]" flag.

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Next.js 15 (App Router) + Tailwind | App Router gives Route Handlers for streaming; Tailwind for rapid UI |
| AI Orchestration | LangGraph.js | `Send()` fan-out + conditional edges for the critic loop — the whole point of using a graph over a chain |
| LLM | Llama 3.1 70B (NVIDIA NIM) | High performance instruction-following, wrapped with custom 429 backoff handling. |
| Web Search | Tavily | Native LangChain.js integration, structured + citable results |
| Financial Data | Finnhub | Free tier: 60 calls/min, fundamentals + recommendations |
| Streaming | Server-Sent Events | Simpler than WebSockets for one-directional agent status updates |

---

## Key Decisions & Trade-offs

| Decision | What we chose | Why | What we didn't do |
|---|---|---|---|
| **LLM** | Llama 3.1 70B via NVIDIA NIM | Free-tier high quality model requested by user. | Google Gemini |
| **Sequential chain** | Linear order + Delays | The free-tier NVIDIA NIM API is highly rate-limited; sequential execution + 2s delays prevent concurrent request failures. | Parallel fan-out |
| **JSON Parser Errors** | Double-call model | Tool-use models frequently append extra text or struggle with strict JSON schemas. Doing a final clean-up call to the base model without tools ensures reliable JSON. | Standard LangChain parser |
| **Rate Limit Handling** | Override `invoke` and `_generate` | Default LangChain maxRetries does not always catch and back off on NVIDIA's gateway-level 429s. Custom wrapper ensures robust exponential backoff. | Default LangChain retry |
| **Finnhub only** | No Alpha Vantage fallback | Simplicity — Finnhub's free tier (60/min) is sufficient for demos | Dual-source with automatic failover |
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
    "sector": "Automotive",
    "clarification_question": null
  },
  "fundamentals": {
    "revenue_growth_yoy": "unavailable",
    "profit_margin_trend": "unavailable",
    "debt_to_equity": "unavailable",
    "valuation_vs_history": "unavailable",
    "free_cash_flow_trend": "unavailable",
    "summary": "Financial metrics are currently unavailable due to API limit restrictions, but company profile has been successfully resolved.",
    "citations": []
  },
  "newsSentiment": {
    "sentiment": "mixed",
    "key_events": [
      {
        "event": "Morgan Stanley raises Tesla Q2 delivery forecast above consensus",
        "date": "June 29, 2026",
        "impact": "positive"
      },
      {
        "event": "NTSB opens safety investigation into Tesla Model 3 crash",
        "date": "June 24, 2026",
        "impact": "negative"
      }
    ],
    "summary": "Recent news and sentiment for Tesla Inc (TSLA) is mixed, with positive delivery forecasts offset by safety investigations and recall concerns.",
    "citations": [
      {
        "claim": "Morgan Stanley raises Tesla Q2 delivery forecast above consensus",
        "source": "https://www.tipranks.com/news/morgan-stanley-raises-tesla-q2-delivery-forecast-above-consensus-as-europe-and-china-sales-rebound"
      }
    ]
  },
  "competitiveRisk": {
    "competitive_position": "strengthening",
    "key_competitors": ["General Motors", "Ford Motor Company", "BYD Company"],
    "top_risks": [
      {
        "risk": "Intensifying competition in the electric vehicle market",
        "severity": "high"
      }
    ],
    "summary": "Tesla continues to hold a leading position in the EV space, but faces significant competitive pressures globally.",
    "citations": [
      {
        "claim": "Tesla has a leading position in the EV space",
        "source": "https://www.investopedia.com/articles/company-insights/090616/tesla-competitive-advantage.asp"
      }
    ]
  },
  "finalDecision": {
    "decision": "WATCH",
    "confidence": 40,
    "thesis": "While Tesla retains a strong competitive advantage, the combination of high-severity competitive risks and missing fundamental data warrants a cautious watch approach.",
    "key_drivers": ["Strong brand loyalty", "Increasing delivery targets"],
    "key_risks": ["Intensifying global competition", "Lack of concrete financial metrics due to API limits"],
    "what_would_change_my_mind": "Clearer fundamental metrics and stabilisation of market share against competitors.",
    "citations": []
  }
}
```

---

## What I'd Improve With More Time

- **Persistent checkpointing** — Upstash Redis as a LangGraph checkpointer to resume interrupted runs.
- **Comparable-company valuation** — Add a peer comparison agent that benchmarks multiples against sector averages.
- **LangSmith tracing** — Full observability of every agent decision for debugging and reviewer demos.
- **Multi-currency support** — Handle non-USD-listed companies properly.
- **PDF/voice report export** — Generate downloadable analyst reports.
- **User-adjustable risk tolerance** — Let users set a risk preference that shifts the INVEST/PASS/WATCH threshold.
- **Historical run comparison** — Show how the recommendation for a company changed over time.

---

## Environment Variables

| Variable | Required | Source |
|---|---|---|
| `OPENAI_API_KEY` | Yes | [NVIDIA Developer (NIM) Dashboard](https://build.nvidia.com/meta/llama-3_1-70b-instruct) (for the `meta/llama-3.1-70b-instruct` model) |
| `TAVILY_API_KEY` | Yes | [Tavily Dashboard](https://tavily.com) |
| `FINNHUB_API_KEY` | Yes | [Finnhub Dashboard](https://finnhub.io) |

## Agent Chat Transcripts & Development Logs

This section contains the official engineering transcripts between the developer and the AI agent during the architecture, coding, and debugging phases.

### 💬 Session Transcript 1: Architectural Pivots (Transitioning to NVIDIA NIM Llama 3.1 70B & Handling 429 Rate Limits)

**User:**
The News & Sentiment agent is failing with 429 rate limit errors from the NVIDIA NIM Llama 3.1 70B model. How can we fix this?

**AI Assistant:**
The free tier of NVIDIA NIM has a low concurrency threshold. Since our original LangGraph implementation used a parallel fan-out structure where three agents (Fundamentals, News, Competitive) executed simultaneously, they hit the API at the exact same moment. This triggers a gateway-level 429.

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
Furthermore, we'll override the `ChatOpenAI` instance's `invoke` and `_generate` methods with a custom exponential backoff wrapper:
```typescript
const withRetry = (fn: Function) => {
  return async (...args: any[]) => {
    let attempts = 0;
    let delayMs = 2000;
    while (true) {
      try {
        return await fn(...args);
      } catch (err: any) {
        if (String(err).includes("429") && attempts < 10) {
          attempts++;
          await new Promise((r) => setTimeout(r, delayMs));
          delayMs = Math.min(delayMs * 2, 15000);
          continue;
        }
        throw err;
      }
    }
  };
};
```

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
1. **Single Tool Call Limit:** NVIDIA NIM Llama 3.1 70B does not support parallel tool calling. If it attempts to call `get_company_profile` and `get_basic_financials` in the same turn, the gateway rejects it with a 400. We will add a strict instruction to the system prompt:
   `CRITICAL: You are only allowed to call ONE tool at a time. Do NOT attempt to output multiple tool calls in a single turn.`
2. **Web Search Fallback:** We will bind the Tavily `web_search` tool to the fundamentals node alongside the `financialTools`. If the financial API fails or returns invalid key errors, the agent is instructed to fallback to web search queries (e.g. `"${companyName} YoY revenue growth"`) to retrieve the metrics, ensuring the report is fully completed with legitimate URLs.

---

### 💬 Session Transcript 4: Dashboard Aesthetics & PDF Download

**User:**
Make the dashboard look like a professional fintech application and add a PDF download option.

**AI Assistant:**
1. **Glassmorphic Layout:** We will restructure `components/DecisionCard.tsx` with high-contrast recommendation badges, confidence meters, side-by-side key metrics grid, and clean visual cards.
2. **High-Fidelity PDF Export:** We will add print-specific media queries (`@media print`) to `globals.css` that hide all input controls, example chips, and interactive buttons, change the background to white, and format the cards into a perfect A4 paginated layout. We then add a "Download PDF" button in the header that invokes `window.print()`.

---

## License

MIT
