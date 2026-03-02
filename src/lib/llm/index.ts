import { LLMProvider, LLMOptions } from "./types";
import { OpenAIProvider } from "./openai";
import { AnthropicProvider } from "./anthropic";
import { GoogleProvider } from "./google";

export type { LLMProvider, LLMOptions };

export function createLLMProvider(provider: string, apiKey: string): LLMProvider {
  switch (provider) {
    case "openai":
      return new OpenAIProvider(apiKey);
    case "anthropic":
      return new AnthropicProvider(apiKey);
    case "google":
      return new GoogleProvider(apiKey);
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

/** Backward-compatible wrapper — delegates to provider classes */
export async function callLLM(
  apiKey: string,
  provider: string,
  prompt: string,
  options?: LLMOptions
): Promise<string> {
  return createLLMProvider(provider, apiKey).call(prompt, options);
}
