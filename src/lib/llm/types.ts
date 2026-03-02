export interface LLMOptions {
  temperature?: number;
  maxTokens?: number;
  imageBase64?: string;
}

export interface LLMProvider {
  call(prompt: string, options?: LLMOptions): Promise<string>;
}
