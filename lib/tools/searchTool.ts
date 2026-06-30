import { TavilySearch } from "@langchain/tavily";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

export function createSearchTool(maxResults: number = 5) {
  const tSearch = new TavilySearch({ maxResults });
  return tool(
    async (input) => {
      const parseDomain = (val: any) => {
        if (!val) return undefined;
        if (Array.isArray(val)) return val.filter(v => typeof v === "string" && v.trim() !== "");
        if (typeof val === "string") {
          const trimmed = val.trim();
          if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
            try {
              const parsed = JSON.parse(trimmed);
              if (Array.isArray(parsed)) return parsed.map(v => String(v).trim()).filter(v => v !== "");
            } catch (e) {}
          }
          return trimmed ? [trimmed] : undefined;
        }
        return undefined;
      };

      const cleanInput: any = { query: input.query };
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
        query: z.string().describe("The search query"),
        includeDomains: z.union([z.string(), z.array(z.string())]).nullable().optional().describe("Optional domain(s) to include"),
        excludeDomains: z.union([z.string(), z.array(z.string())]).nullable().optional().describe("Optional domain(s) to exclude"),
      }),
    }
  );
}
