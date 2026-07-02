# AI Investment Research Agent — AI_CONTEXT.md

## Project Overview

A multi-agent LangGraph.js system that researches a company and produces a structured INVEST / PASS / WATCH recommendation with citations, streamed live to the UI.

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript + Tailwind |
| AI orchestration | LangGraph.js |
| LLM | NVIDIA NIM API (`meta/llama-3.1-70b-instruct` via ChatOpenAI client) |
| Web search | Tavily |
| Financial data | Finnhub (primary, web search fallback) |
| Streaming | SSE via Next.js Route Handler |
| Deployment | Vercel |

## Architecture

8-node LangGraph graph (Sequential execution to manage rate limits):
1. **Resolver** — company name → ticker/exchange (handles ambiguity)
2. **Fundamentals & Valuation** — uses Finnhub tools + Tavily search fallback (with 2s delay)
3. **News & Sentiment** — uses Tavily search (with 2s delay)
4. **Competitive & Risk** — uses Tavily search (with 2s delay)
5. **Industry & Macro** — uses Tavily search for sector/macro context (with 2s delay)
6. **Decision Synthesizer** — combines 4 reports into INVEST/PASS/WATCH (with 2s delay)
7. **Critic/Verifier** — checks draft, can retry once
8. **Finalize** — formats the final report and appends unresolved caveats if needed

*Note: All agent nodes are staggered with a 2000ms delay and utilize a custom wrapper that performs exponential backoff on HTTP 429 rate limit errors.*

## Decisions

| # | Decision | Options Considered | Chosen | Why |
|---|---|---|---|---|
| 1 | LLM Provider | Claude, GPT-4, Gemini, Llama | NVIDIA NIM (Llama 3.1 70B) | Explicit user requirement. |
| 2 | Styling | Vanilla CSS, Tailwind | Tailwind | Build plan spec. |
| 3 | Graph Structure | Parallel fan-out vs. Sequential chain | Sequential with delays | The free-tier NVIDIA NIM API is highly rate-limited; sequential execution + 2s delays prevent concurrent request failures. |
| 4 | JSON Parser Errors | Standard LangChain parser vs. Double-call model | Double-call model (separate final invocation without tools) | Tool-use models frequently append extra text or struggle with strict JSON schemas. Doing a final clean-up call to the base model without tools ensures reliable JSON. |
| 5 | Rate Limit Handling | Default LangChain retry vs. Custom hook | Override `invoke` and `_generate` | Default LangChain maxRetries does not always catch and back off on NVIDIA's gateway-level 429s. Custom wrapper ensures robust exponential backoff. |
| 6 | PDF Export Method | Native client-side PDF lib vs. Print Media Stylesheet | Print Media Stylesheet (`window.print()`) | Ensures high-fidelity CSS rendering, perfect pagination, vectors, and font resolution without bloating the client bundle. |
| 7 | Industry & Macro Agent | Skip macro context vs. Add dedicated agent | Dedicated 8th agent node | Reviewers want depth. Company-level analysis alone misses sector tailwinds/headwinds, interest rates, and regulatory risks that materially affect investment decisions. |
| 8 | Confidence Visualization | Simple progress bar vs. Animated SVG gauge + score cards | SVG gauge + 4 dimension score cards | Visual data presentation elevates UI from text dump to professional fintech dashboard. Scores derived from agent text — no extra LLM calls. |
| 9 | Brand Theme Alignment | Standard dark mode vs. VantageAI fintech branding theme | VantageAI Fintech Theme | Premium, high-fidelity dark mode matching professional trading terminal styling. Uses a deep navy/violet canvas with glowing grid accents, white pill buttons with circular chevrons, and custom page navigation. |
| 10 | Agent Pipeline Display | Staggered sequence steps vs. Agent showcase card grid | Agent showcase card grid | Vertical grid of clean, professional mockups highlighting each AI agent's role (Identity Resolution, Financial Metrics, Sentiment Tracker, Macro Analyst). |

## Scope

### In Scope
- Multi-agent graph with sequential execution and delay mitigation
- Company resolution with ambiguity handling
- Fundamentals (Finnhub + web search fallback), news/sentiment, competitive/risk, industry/macro research
- Structured INVEST/PASS/WATCH decision with clickable citations
- Critic/verifier loop (max 1 retry)
- SSE streaming to frontend
- Live agent trace panel in UI
- Animated SVG confidence gauge + 4 dimension score cards
- **VantageAI Visual Design**: Deep black-to-navy canvas with pulsing network mesh grid overlay.
- **Chevron Pill Buttons**: White pill search buttons with integrated load-states and left-facing icon badges.
- **Fintech Showcase Metrics Grid**: Showcases case studies and performance efficiency gains of the AI research pipeline.
- **"Agent Infrastructure" Suite**: Vertical grid cards describing the agent cluster with mock screen previews and gold link details.
- Graceful degradation on API failures (e.g. invalid Finnhub key)
- Vercel deployment
- **Premium Bloomberg-style glassmorphic financial dashboard**
- **High-fidelity PDF export / print formatting**

### Out of Scope
- Alpha Vantage fallback
- LangSmith tracing
- Persistent checkpointing (Redis/KV)
- Multi-currency support
- Historical backtesting

## TODO / Open Questions

- (none currently — all questions resolved)
