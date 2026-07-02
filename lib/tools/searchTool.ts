import { TavilySearch } from "@langchain/tavily";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

export function createSearchTool(maxResults: number = 5) {
  const tSearch = new TavilySearch({ maxResults });
  return tool(
    async (input: any) => {
      const parseDomain = (val: any) => {
        if (!val) return undefined;
        if (val === "null" || val === "undefined") return undefined;
        if (Array.isArray(val)) return val.filter(v => typeof v === "string" && v.trim() !== "");
        if (typeof val === "string") {
          const trimmed = val.trim();
          if (trimmed === "null" || trimmed === "undefined" || trimmed === "") return undefined;
          if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
            const normalized = trimmed.replace(/'/g, '"');
            try {
              const parsed = JSON.parse(normalized);
              if (Array.isArray(parsed)) {
                return parsed.map(v => String(v).trim()).filter(v => v !== "" && v !== "null" && v !== "undefined");
              }
            } catch (e) {}
          }
          if (trimmed.includes(",")) {
            return trimmed.split(",").map(v => v.trim()).filter(v => v !== "" && v !== "null" && v !== "undefined");
          }
          return [trimmed];
        }
        return undefined;
      };

      let actualQuery = input.query || input.search_query || input.q;
      if (!actualQuery && typeof input === 'string') {
        actualQuery = input;
      }
      if (!actualQuery) {
        return "Error: You must provide a search query string.";
      }

      const cleanInput: any = { query: actualQuery };
      const incl = parseDomain(input.includeDomains);
      if (incl && incl.length > 0) {
        cleanInput.includeDomains = incl;
      }
      const excl = parseDomain(input.excludeDomains);
      if (excl && excl.length > 0) {
        cleanInput.excludeDomains = excl;
      }
      return tSearch.invoke(cleanInput);
    },
    {
      name: "web_search",
      description: "Search the web for up-to-date information.",
      schema: z.object({
        query: z.string().optional().describe("The search query"),
        search_query: z.string().optional().describe("Alternative field for search query"),
        q: z.string().optional().describe("Alternative field for search query"),
        includeDomains: z.union([z.string(), z.array(z.string())]).nullable().optional().describe("Optional domain(s) to include"),
        excludeDomains: z.union([z.string(), z.array(z.string())]).nullable().optional().describe("Optional domain(s) to exclude"),
      }),
    }
  );
}
