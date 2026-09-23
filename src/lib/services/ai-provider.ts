import { GeminiProvider } from "@/lib/services/ai-providers/gemini-provider";

// ─── Provider Abstraction (AI Chatbots) ─────────────────
// Mirrors the NotificationTransport pattern (src/lib/services/notification.ts):
// a small interface, concrete implementations in their own module, and a
// get/set accessor that resolves the active provider from environment.

export interface AiProviderMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiProviderChatRequest {
  /** The latest user message / prompt to answer. */
  prompt: string;
  /** Optional background context (e.g. course transcript text). */
  context?: string;
  /** Optional ordered conversation history (oldest first). */
  history?: AiProviderMessage[];
  /** Optional cap on output tokens for the reply. */
  maxOutputTokens?: number;
  /**
   * Optional system prompt. When omitted, the provider uses its own default.
   * Passing one overrides the provider-level default entirely.
   */
  systemPrompt?: string;
}

export interface AiProviderUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiProviderResponse {
  text: string;
  usage?: AiProviderUsage;
}

export interface AiProvider {
  readonly name: string;
  chat(request: AiProviderChatRequest): Promise<AiProviderResponse>;
}

export class UnconfiguredAiProvider implements AiProvider {
  readonly name = "unconfigured";

  async chat(_request: AiProviderChatRequest): Promise<AiProviderResponse> {
    throw new Error(
      "AI_NOT_CONFIGURED: No AI provider is configured. Set GEMINI_API_KEY in the environment."
    );
  }
}

let activeProvider: AiProvider | null = null;

export function setAiProvider(provider: AiProvider): void {
  activeProvider = provider;
}

function resolveAiProvider(): AiProvider {
  if (activeProvider) return activeProvider;

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);

  if (hasGeminiKey) {
    try {
      activeProvider = new GeminiProvider();
      console.log("[ai-provider] Provider: GeminiProvider (GEMINI_API_KEY detected)");
    } catch (e) {
      console.error(
        "[ai-provider] Failed to initialize GeminiProvider:",
        e instanceof Error ? e.message : e
      );
      activeProvider = new UnconfiguredAiProvider();
    }
  } else {
    activeProvider = new UnconfiguredAiProvider();
    console.log("[ai-provider] Provider: UnconfiguredAiProvider (no GEMINI_API_KEY)");
  }

  return activeProvider;
}

export function getAiProvider(): AiProvider {
  return resolveAiProvider();
}

export function clearAiProvider(): void {
  activeProvider = null;
}