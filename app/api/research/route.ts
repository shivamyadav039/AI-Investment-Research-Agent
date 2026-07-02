import { NextRequest } from "next/server";
import { buildResearchGraph } from "@/lib/graph";

// Need Node.js runtime for streaming + long-running LLM calls
export const runtime = "nodejs";
// Increase timeout for multi-agent pipeline (can take 30-60s)
export const maxDuration = 120;

/**
 * POST /api/research
 *
 * Accepts { company: string } and streams the LangGraph research
 * pipeline as Server-Sent Events (SSE).
 *
 * Strategy: We use `graph.stream()` which yields state updates per
 * node. We stream trace events as they happen, then send the final
 * accumulated state at the end.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const company = body.company?.trim();

    if (!company) {
      return new Response(
        JSON.stringify({ error: "Missing 'company' field" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const graph = buildResearchGraph();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (data: unknown) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        };

        try {
          // Use stream() to get node-by-node updates
          // Each yielded value is { [nodeName]: partialStateUpdate }
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let accumulatedState: any = {};

          const nodeStream = await graph.stream(
            { companyInput: company },
            { streamMode: "updates" }
          );

          for await (const update of nodeStream) {
            // update is { nodeName: { ...stateFields } }
            for (const [nodeName, nodeOutput] of Object.entries(update)) {
              // Send trace steps if the node produced them
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const output = nodeOutput as any;
              if (output?.trace && Array.isArray(output.trace)) {
                for (const step of output.trace) {
                  sendEvent({ type: "trace", data: step });
                }
              }

              // Merge into accumulated state
              accumulatedState = { ...accumulatedState, ...output };
            }
          }

          // Send the final result
          sendEvent({
            type: "result",
            data: {
              resolvedCompany: accumulatedState.resolvedCompany ?? null,
              fundamentals: accumulatedState.fundamentals ?? null,
              newsSentiment: accumulatedState.newsSentiment ?? null,
              competitiveRisk: accumulatedState.competitiveRisk ?? null,
              industryMacro: accumulatedState.industryMacro ?? null,
              finalDecision: accumulatedState.finalDecision ?? null,
              critique: accumulatedState.critique ?? null,
              trace: accumulatedState.trace ?? [],
            },
          });

          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        } catch (error) {
          sendEvent({
            type: "error",
            data: {
              message:
                error instanceof Error ? error.message : String(error),
            },
          });
          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no", // disable nginx buffering if proxied
      },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
