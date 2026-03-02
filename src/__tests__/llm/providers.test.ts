import { describe, it, expect, vi, beforeEach } from "vitest";
import { createLLMProvider, callLLM } from "@/lib/llm/index";

describe("LLM Provider Layer", () => {
  beforeEach(() => {
    vi.mocked(fetch).mockReset();
  });

  describe("createLLMProvider", () => {
    it("returns OpenAI provider for 'openai'", () => {
      const provider = createLLMProvider("openai", "sk-test");
      expect(provider).toBeDefined();
      expect(typeof provider.call).toBe("function");
    });

    it("returns Anthropic provider for 'anthropic'", () => {
      const provider = createLLMProvider("anthropic", "sk-ant-test");
      expect(provider).toBeDefined();
      expect(typeof provider.call).toBe("function");
    });

    it("returns Google provider for 'google'", () => {
      const provider = createLLMProvider("google", "AIza-test");
      expect(provider).toBeDefined();
      expect(typeof provider.call).toBe("function");
    });

    it("throws for invalid provider", () => {
      expect(() => createLLMProvider("invalid", "key")).toThrow(
        "Unsupported provider: invalid"
      );
    });
  });

  describe("callLLM wrapper", () => {
    it("delegates to the correct provider", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "Hello from OpenAI" } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

      const result = await callLLM("sk-test", "openai", "Say hello");
      expect(result).toBe("Hello from OpenAI");
    });
  });

  describe("OpenAI provider", () => {
    it("formats API call correctly without image", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "response text" } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

      const provider = createLLMProvider("openai", "sk-test");
      await provider.call("test prompt", { temperature: 0.5, maxTokens: 1000 });

      expect(fetch).toHaveBeenCalledWith(
        "https://api.openai.com/v1/chat/completions",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer sk-test",
          }),
        })
      );

      const body = JSON.parse(
        (vi.mocked(fetch).mock.calls[0][1] as any).body
      );
      expect(body.model).toBe("gpt-4o-mini");
      expect(body.temperature).toBe(0.5);
      expect(body.max_tokens).toBe(1000);
      expect(body.messages[0].content).toBe("test prompt");
    });

    it("uses gpt-4o when image is provided", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "image analysis" } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

      const provider = createLLMProvider("openai", "sk-test");
      await provider.call("analyze this", { imageBase64: "base64data" });

      const body = JSON.parse(
        (vi.mocked(fetch).mock.calls[0][1] as any).body
      );
      expect(body.model).toBe("gpt-4o");
      expect(body.messages[0].content).toBeInstanceOf(Array);
      expect(body.messages[0].content[1].type).toBe("image_url");
    });

    it("throws on API error", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response("Rate limit exceeded", {
          status: 429,
          headers: { "content-type": "text/plain" },
        })
      );

      const provider = createLLMProvider("openai", "sk-test");
      await expect(provider.call("test")).rejects.toThrow(
        "OpenAI API error 429"
      );
    });
  });

  describe("Anthropic provider", () => {
    it("formats API call correctly without image", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [{ text: "response text" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

      const provider = createLLMProvider("anthropic", "sk-ant-test");
      const result = await provider.call("test prompt", { maxTokens: 2000 });

      expect(result).toBe("response text");
      expect(fetch).toHaveBeenCalledWith(
        "https://api.anthropic.com/v1/messages",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "x-api-key": "sk-ant-test",
            "anthropic-version": "2023-06-01",
          }),
        })
      );

      const body = JSON.parse(
        (vi.mocked(fetch).mock.calls[0][1] as any).body
      );
      expect(body.model).toBe("claude-haiku-4-5-20251001");
      expect(body.max_tokens).toBe(2000);
    });

    it("uses claude-sonnet when image is provided", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({ content: [{ text: "image result" }] }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

      const provider = createLLMProvider("anthropic", "sk-ant-test");
      await provider.call("analyze", { imageBase64: "base64data" });

      const body = JSON.parse(
        (vi.mocked(fetch).mock.calls[0][1] as any).body
      );
      expect(body.model).toBe("claude-sonnet-4-6-20250514");
      expect(body.messages[0].content[0].type).toBe("image");
      expect(body.messages[0].content[0].source.data).toBe("base64data");
    });

    it("throws on API error", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response("Unauthorized", {
          status: 401,
          headers: { "content-type": "text/plain" },
        })
      );

      const provider = createLLMProvider("anthropic", "bad-key");
      await expect(provider.call("test")).rejects.toThrow(
        "Anthropic API error 401"
      );
    });
  });

  describe("Google provider", () => {
    it("formats API call correctly without image", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "response text" }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

      const provider = createLLMProvider("google", "AIza-test");
      const result = await provider.call("test prompt", {
        temperature: 0.7,
        maxTokens: 3000,
      });

      expect(result).toBe("response text");
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          "generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash"
        ),
        expect.objectContaining({ method: "POST" })
      );

      // Verify API key is in URL
      const url = vi.mocked(fetch).mock.calls[0][0] as string;
      expect(url).toContain("key=AIza-test");

      const body = JSON.parse(
        (vi.mocked(fetch).mock.calls[0][1] as any).body
      );
      expect(body.generationConfig.temperature).toBe(0.7);
      expect(body.generationConfig.maxOutputTokens).toBe(3000);
    });

    it("handles image input correctly", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "image analysis" }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

      const provider = createLLMProvider("google", "AIza-test");
      await provider.call("analyze", { imageBase64: "imgdata" });

      const body = JSON.parse(
        (vi.mocked(fetch).mock.calls[0][1] as any).body
      );
      expect(body.contents[0].parts[0].inlineData).toEqual({
        mimeType: "image/png",
        data: "imgdata",
      });
    });

    it("throws on API error", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        new Response("Invalid API key", {
          status: 400,
          headers: { "content-type": "text/plain" },
        })
      );

      const provider = createLLMProvider("google", "bad-key");
      await expect(provider.call("test")).rejects.toThrow(
        "Google API error 400"
      );
    });
  });
});
