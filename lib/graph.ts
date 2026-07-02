import { StateGraph, START } from "@langchain/langgraph";
import { ResearchState, type ResearchStateType } from "./state";
import { resolverNode } from "./agents/resolver";
import { fundamentalsNode } from "./agents/fundamentals";
import { newsSentimentNode } from "./agents/newsSentiment";
import { competitiveRiskNode } from "./agents/competitiveRisk";
import { industryMacroNode } from "./agents/industryMacro";
import { synthesizerNode } from "./agents/synthesizer";
import { criticNode } from "./agents/critic";

function routeAfterResolver(state: ResearchStateType): string {
  if (!state.resolvedCompany || state.resolvedCompany.status !== "resolved") {
    return "__end__";
  }
  return "fundamentalsAgent";
}

function routeAfterCritic(state: ResearchStateType): string {
  if (!state.critique) return "finalizeAgent";
  if (state.critique.passed) return "finalizeAgent";
  if (state.retryCount >= 1) return "finalizeAgent";
  return "synthesizerAgent";
}

function finalizeNode(state: ResearchStateType) {
  const hasUnresolvedCaveats =
    state.critique && !state.critique.passed && state.retryCount >= 1;

  const finalDecision = state.draftDecision
    ? {
        ...state.draftDecision,
        thesis: hasUnresolvedCaveats
          ? `[REVIEWED WITH UNRESOLVED CAVEATS] ${state.draftDecision.thesis}`
          : state.draftDecision.thesis,
      }
    : null;

  return {
    finalDecision,
    trace: [
      {
        node: "finalize",
        status: "completed" as const,
        message: hasUnresolvedCaveats
          ? "Finalized with unresolved caveats from critic"
          : "Research complete — final decision ready",
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const withDelay = (nodeFn: Function) => {
  return async (state: ResearchStateType) => {
    await delay(2000);
    return nodeFn(state);
  };
};

export function buildResearchGraph() {
  const graph = new StateGraph(ResearchState)
    .addNode("resolverAgent", resolverNode)
    .addNode("fundamentalsAgent", withDelay(fundamentalsNode))
    .addNode("newsSentimentAgent", withDelay(newsSentimentNode))
    .addNode("competitiveRiskAgent", withDelay(competitiveRiskNode))
    .addNode("industryMacroAgent", withDelay(industryMacroNode))
    .addNode("synthesizerAgent", withDelay(synthesizerNode))
    .addNode("criticAgent", withDelay(criticNode))
    .addNode("finalizeAgent", finalizeNode)

    .addEdge(START, "resolverAgent")
    // Route after resolver sequentially
    .addConditionalEdges("resolverAgent", routeAfterResolver, [
      "fundamentalsAgent",
      "__end__",
    ])

    // Sequential chain instead of parallel Send() fan-out
    .addEdge("fundamentalsAgent", "newsSentimentAgent")
    .addEdge("newsSentimentAgent", "competitiveRiskAgent")
    .addEdge("competitiveRiskAgent", "industryMacroAgent")
    .addEdge("industryMacroAgent", "synthesizerAgent")

    .addEdge("synthesizerAgent", "criticAgent")

    .addConditionalEdges("criticAgent", routeAfterCritic, [
      "finalizeAgent",
      "synthesizerAgent",
    ]);

  return graph.compile();
}
