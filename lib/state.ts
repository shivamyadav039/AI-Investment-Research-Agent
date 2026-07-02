import { Annotation } from "@langchain/langgraph";
import type {
  ResolverOutput,
  FundamentalsOutput,
  NewsSentimentOutput,
  CompetitiveRiskOutput,
  IndustryMacroOutput,
  Decision,
  CritiqueOutput,
  AgentStep,
} from "./schemas";

export const ResearchState = Annotation.Root({
  companyInput: Annotation<string>,

  resolvedCompany: Annotation<ResolverOutput | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  fundamentals: Annotation<FundamentalsOutput | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  newsSentiment: Annotation<NewsSentimentOutput | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  competitiveRisk: Annotation<CompetitiveRiskOutput | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  industryMacro: Annotation<IndustryMacroOutput | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  draftDecision: Annotation<Decision | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  critique: Annotation<CritiqueOutput | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  retryCount: Annotation<number>({
    reducer: (_prev, next) => next,
    default: () => 0,
  }),

  finalDecision: Annotation<Decision | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),

  trace: Annotation<AgentStep[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
});

export type ResearchStateType = typeof ResearchState.State;
