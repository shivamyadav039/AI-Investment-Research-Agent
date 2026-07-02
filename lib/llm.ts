import { ChatOpenAI } from "@langchain/openai";

/**
 * Returns a ChatOpenAI model configured to use the NVIDIA NIM API.
 * Wraps both invoke and _generate methods to perform manual exponential backoff on 429 rate limits.
 */
export function getModel(temperature: number = 0, modelType: "8b" | "70b" = "8b") {
  const modelName = modelType === "70b" 
    ? "meta/llama-3.1-70b-instruct" 
    : "meta/llama-3.1-8b-instruct";

  const chatModel = new ChatOpenAI({
    modelName,
    configuration: {
      baseURL: "https://integrate.api.nvidia.com/v1",
    },
    temperature,
    maxRetries: 5,
  });

  // Helper to wrap any async function with 429 retry logic
  const withRetry = (fn: Function) => {
    return async (...args: any[]) => {
      let attempts = 0;
      const maxAttempts = 10;
      let delayMs = 2000;
      while (true) {
        try {
          attempts++;
          return await fn(...args);
        } catch (err: any) {
          const errString = String(err);
          const isRateLimit =
            errString.includes("429") ||
            errString.toLowerCase().includes("rate limit") ||
            err.status === 429;
          
          if (isRateLimit && attempts < maxAttempts) {
            console.warn(`[getModel] Rate limit 429 hit. Retrying in ${delayMs}ms (Attempt ${attempts}/${maxAttempts})...`);
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            delayMs = Math.min(delayMs * 2, 15000); // capped at 15s
            continue;
          }
          throw err;
        }
      }
    };
  };

  // Wrap both public invoke and internal _generate
  chatModel.invoke = withRetry(chatModel.invoke.bind(chatModel));
  
  // Also wrap bindTools so the bound model benefits from retries
  const originalBindTools = chatModel.bindTools.bind(chatModel);
  // @ts-ignore — spread argument workaround for complex LangChain generics
  chatModel.bindTools = (...bindArgs: any[]) => {
    const boundModel = originalBindTools.apply(chatModel, bindArgs as any);
    boundModel.invoke = withRetry(boundModel.invoke.bind(boundModel));
    return boundModel;
  };

  // @ts-ignore
  if (chatModel._generate) {
    // @ts-ignore
    chatModel._generate = withRetry(chatModel._generate.bind(chatModel));
  }

  return chatModel;
}
