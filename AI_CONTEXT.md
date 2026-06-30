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
| Financial data | Finnhub (primary, no fallback for now) |
| Streaming | SSE via Next.js Route Handler |
| Deployment | Vercel |

## Architecture

7-node LangGraph graph (Sequential execution to manage rate limits):
1. **Resolver** — company name → ticker/exchange (handles ambiguity)
2. **Fundamentals & Valuation** — uses Finnhub tools (with 2s delay)
3. **News & Sentiment** — uses Tavily search (with 2s delay)
4. **Competitive & Risk** — uses Tavily search (with 2s delay)
5. **Decision Synthesizer** — combines 3 reports into INVEST/PASS/WATCH (with 2s delay)
6. **Critic/Verifier** — checks draft, can retry once
7. **Finalize** — formats the final report and appends unresolved caveats if needed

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

## Scope

### In Scope
- Multi-agent graph with sequential execution and delay mitigation
- Company resolution with ambiguity handling
- Fundamentals, news/sentiment, competitive/risk research
- Structured INVEST/PASS/WATCH decision with clickable citations
- Critic/verifier loop (max 1 retry)
- SSE streaming to frontend
- Live agent trace panel in UI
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
