import type {
  AiProvider,
  AiProviderChatRequest,
  AiProviderResponse,
} from "@/lib/services/ai-provider";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const GEMINI_MODEL = "gemini-3.6-flash";

const SYSTEM_PROMPT =
  "You are LNKADEMY's course AI tutor. Answer the student's questions about the " +
  "course material using only the provided transcript context when given. Be " +
  "concise, accurate, and do not invent facts that are not in the context.";

/**
 * Gemini provider backed by the public REST API (free tier friendly).
 * Reads GEMINI_API_KEY from the environment — never hardcode it.
 */
export class GeminiProvider implements AiProvider {
  readonly name = "gemini";
  private readonly apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? process.env.GEMINI_API_KEY ?? "";
  }

  private buildContents(request: AiProviderChatRequest) {
    const parts: { role: "user" | "assistant"; parts: { text: string }[] }[] =
      (request.history ?? []).map((message) => ({
        role: message.role,
        parts: [{ text: message.content }],
      }));

    const promptWithContext = request.context
      ? `${request.prompt}\n\n--- Course material context ---\n${request.context}`
      : request.prompt;

    parts.push({ role: "user", parts: [{ text: promptWithContext }] });

    return { contents: parts };
  }

  async chat(request: AiProviderChatRequest): Promise<AiProviderResponse> {
    if (!this.apiKey) {
      throw new Error("AI_NOT_CONFIGURED: GEMINI_API_KEY is not set");
    }

    const { contents } = this.buildContents(request);

    const response = await fetch(
      `${GEMINI_BASE_URL}/models/${GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          contents,
          systemInstruction: {
            parts: [{ text: request.systemPrompt ?? SYSTEM_PROMPT }],
          },
          generationConfig: {
            maxOutputTokens: request.maxOutputTokens ?? 1024,
          },
        }),
      }
    );

    if (!response.ok) {
      let detail = "";
      try {
        const errorBody = (await response.json()) as {
          error?: { message?: string };
        };
        detail = errorBody.error?.message ?? "";
      } catch {
        // ignore parse failures; fall through to status text
      }
      throw new Error(
        `AI_PROVIDER_ERROR: Gemini returned ${response.status} ${response.statusText}${
          detail ? ` — ${detail}` : ""
        }`
      );
    }

    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      promptFeedback?: { blockReason?: string };
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("") ?? "";

    if (!text && data.promptFeedback?.blockReason) {
      throw new Error(
        `AI_BLOCKED: Request was blocked by the provider (${data.promptFeedback.blockReason})`
      );
    }

    const usage = data.usageMetadata
      ? {
          inputTokens: data.usageMetadata.promptTokenCount ?? 0,
          outputTokens: data.usageMetadata.candidatesTokenCount ?? 0,
        }
      : undefined;

    return { text, usage };
  }
}