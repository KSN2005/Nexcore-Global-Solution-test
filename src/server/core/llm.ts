import "server-only";
/**
 * Replaceable model providers for CORE. Only Anthropic (Claude) is wired. Calls use
 * fetch (no SDK), a timeout and an output-token budget, and report token usage.
 */
export type LlmRequest = { system: string; user: string; model: "fast" | "strong"; maxTokens?: number };
export type LlmResult = { text: string; inputTokens: number; outputTokens: number; model: string; ms: number };
export interface LlmProvider { name: string; complete(r: LlmRequest): Promise<LlmResult> }

export function anthropicProvider(cfg: { apiKey: string; fast: string; strong: string; maxTokens: number; timeoutMs: number; fetchImpl?: typeof fetch }): LlmProvider {
  const f = cfg.fetchImpl ?? fetch;
  return {
    name: "anthropic",
    async complete(r) {
      const model = r.model === "strong" ? cfg.strong : cfg.fast;
      const t = Date.now();
      const res = await f("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": cfg.apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: Math.min(r.maxTokens ?? cfg.maxTokens, cfg.maxTokens), system: r.system, messages: [{ role: "user", content: r.user }] }),
        signal: AbortSignal.timeout(cfg.timeoutMs),
      });
      if (!res.ok) throw new Error(`model HTTP ${res.status}`);
      const j = (await res.json()) as { content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number } };
      return { text: (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join(""), inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0, model, ms: Date.now() - t };
    },
  };
}
