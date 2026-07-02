import { z } from "zod";

export const ResolverOutputSchema = z.object({
  status: z.enum(["resolved", "ambiguous", "not_public", "error"]),
  name: z.string().nullable(),
  ticker: z.string().nullable(),
  exchange: z.string().nullable(),
  sector: z.string().nullable(),
  clarification_question: z.string().nullable(),
});
export type ResolverOutput = z.infer<typeof ResolverOutputSchema>;

export const CitationSchema = z.object({
  claim: z.string(),
  source: z.string(),
});
export type Citation = z.infer<typeof CitationSchema>;

export const FundamentalsOutputSchema = z.object({
  revenue_growth_yoy: z.union([z.number(), z.literal("unavailable")]),
  profit_margin_trend: z.string(),
  debt_to_equity: z.union([z.number(), z.literal("unavailable")]),
  valuation_vs_history: z.string(),
  free_cash_flow_trend: z.string(),
  summary: z.string(),
  citations: z.array(CitationSchema),
});
export type FundamentalsOutput = z.infer<typeof FundamentalsOutputSchema>;

export const KeyEventSchema = z.object({
  event: z.string(),
  date: z.string(),
  impact: z.string(),
});

export const NewsSentimentOutputSchema = z.object({
  sentiment: z.enum(["positive", "neutral", "negative", "mixed"]),
  key_events: z.array(KeyEventSchema),
  summary: z.string(),
  citations: z.array(CitationSchema),
});
export type NewsSentimentOutput = z.infer<typeof NewsSentimentOutputSchema>;

export const RiskItemSchema = z.object({
  risk: z.string(),
  severity: z.enum(["low", "medium", "high"]),
});

export const CompetitiveRiskOutputSchema = z.object({
  competitive_position: z.string(),
  key_competitors: z.array(z.string()),
  top_risks: z.array(RiskItemSchema),
  summary: z.string(),
  citations: z.array(CitationSchema),
});
export type CompetitiveRiskOutput = z.infer<typeof CompetitiveRiskOutputSchema>;

export const MacroFactorSchema = z.object({
  factor: z.string(),
  impact: z.string(),
  direction: z.enum(["tailwind", "headwind", "neutral"]),
});

export const IndustryMacroOutputSchema = z.object({
  sector_outlook: z.string(),
  macro_factors: z.array(MacroFactorSchema),
  regulatory_risks: z.string(),
  summary: z.string(),
  citations: z.array(CitationSchema),
});
export type IndustryMacroOutput = z.infer<typeof IndustryMacroOutputSchema>;

export const DecisionSchema = z.object({
  decision: z.enum(["INVEST", "PASS", "WATCH"]),
  confidence: z.number().min(0).max(100),
  thesis: z.string(),
  key_drivers: z.array(z.string()),
  key_risks: z.array(z.string()),
  what_would_change_my_mind: z.string(),
  citations: z.array(CitationSchema),
});
export type Decision = z.infer<typeof DecisionSchema>;

export const CritiqueOutputSchema = z.object({
  passed: z.boolean(),
  issues: z.array(z.string()),
  additional_research_needed: z.string().nullable(),
});
export type CritiqueOutput = z.infer<typeof CritiqueOutputSchema>;

export const AgentStepSchema = z.object({
  node: z.string(),
  status: z.enum(["running", "completed", "error"]),
  message: z.string(),
  timestamp: z.string(),
});
export type AgentStep = z.infer<typeof AgentStepSchema>;
