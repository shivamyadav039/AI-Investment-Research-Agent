import { tool } from "@langchain/core/tools";
import { z } from "zod";

const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function getCached(key: string): unknown | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key: string, data: unknown) {
  cache.set(key, { data, timestamp: Date.now() });
}

async function finnhubRequest(
  endpoint: string,
  params: Record<string, string>
): Promise<unknown> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return { error: "FINNHUB_API_KEY not configured" };

  const cacheKey = `${endpoint}:${JSON.stringify(params)}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const url = new URL(`https://finnhub.io/api/v1/${endpoint}`);
  url.searchParams.set("token", apiKey);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  try {
    const res = await fetch(url.toString());
    if (res.status === 429) {
      return { error: "Finnhub rate limit reached. Try again shortly." };
    }
    if (!res.ok) {
      return { error: `Finnhub API error: ${res.status} ${res.statusText}` };
    }
    const data = await res.json();
    setCache(cacheKey, data);
    return data;
  } catch (err) {
    return { error: `Finnhub request failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export const getCompanyProfile = tool(
  async ({ symbol }: { symbol: string }) => {
    const data = await finnhubRequest("stock/profile2", { symbol });
    return JSON.stringify(data);
  },
  {
    name: "get_company_profile",
    description: "Get company profile: name, market cap, sector, industry, country, IPO date.",
    schema: z.object({ symbol: z.string().describe("Stock ticker symbol, e.g. AAPL") }),
  }
);

export const getBasicFinancials = tool(
  async ({ symbol }: { symbol: string }) => {
    const data = await finnhubRequest("stock/metric", { symbol, metric: "all" });
    return JSON.stringify(data);
  },
  {
    name: "get_basic_financials",
    description: "Get financial metrics: P/E, P/B, ROE, debt/equity, revenue growth, margins, FCF.",
    schema: z.object({ symbol: z.string().describe("Stock ticker symbol, e.g. AAPL") }),
  }
);

export const getQuote = tool(
  async ({ symbol }: { symbol: string }) => {
    const data = await finnhubRequest("quote", { symbol });
    return JSON.stringify(data);
  },
  {
    name: "get_stock_quote",
    description: "Get real-time quote: current price, change, percent change, high, low, open.",
    schema: z.object({ symbol: z.string().describe("Stock ticker symbol, e.g. AAPL") }),
  }
);

export const getRecommendationTrends = tool(
  async ({ symbol }: { symbol: string }) => {
    const data = await finnhubRequest("stock/recommendation", { symbol });
    return JSON.stringify(data);
  },
  {
    name: "get_recommendation_trends",
    description: "Get analyst recommendation trends: strong buy, buy, hold, sell, strong sell.",
    schema: z.object({ symbol: z.string().describe("Stock ticker symbol, e.g. AAPL") }),
  }
);

export const financialTools = [
  getCompanyProfile,
  getBasicFinancials,
  getQuote,
  getRecommendationTrends,
];
