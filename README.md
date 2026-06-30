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

---

## Agent Chat Transcripts & Logs

All transcripts and logs showing the step-by-step development process, AI thought processes, and error resolutions are stored in the local repository database and the `.gemini/` app directory for full review.

---

## License

MIT
