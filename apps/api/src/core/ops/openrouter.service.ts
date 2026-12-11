import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

/**
 * OpenRouter chat-completions client (ported from att-app-smce). Unlike the
 * SMCE original there is **no hardcoded fallback key** — configure
 * `OPENROUTER_API_KEY` in the environment (rotate the old SMCE key).
 */
@Injectable()
export class OpenRouterService {
  private readonly logger = new Logger(OpenRouterService.name);
  private readonly apiKey: string | undefined;
  private readonly model: string;
  private readonly maxTokens: number;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('OPENROUTER_API_KEY')?.trim() || undefined;
    this.model =
      this.config.get<string>('OPENROUTER_MODEL') || 'google/gemini-2.5-flash';
    this.maxTokens = Number(
      this.config.get<number>('OPENROUTER_MAX_TOKENS') || 1500,
    );
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  async generateJsonCompletion(
    messages: OpenRouterMessage[],
    systemPrompt: string,
  ): Promise<any> {
    if (!this.apiKey) {
      throw new Error(
        'OPENROUTER_API_KEY is not configured on the server',
      );
    }
    const payload = {
      model: this.model,
      max_tokens: this.maxTokens,
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    };

    this.logger.log(`Calling OpenRouter model=${this.model}`);

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      this.logger.error(
        `OpenRouter error: status=${res.status} body=${errorText}`,
      );
      throw new Error(`OpenRouter API failed with status ${res.status}`);
    }

    const data: any = await res.json();
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('Empty response received from OpenRouter');
    }

    try {
      return JSON.parse(rawContent);
    } catch {
      this.logger.warn('Failed to parse direct JSON, cleaning markdown fences');
      const cleaned = rawContent
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      return JSON.parse(cleaned);
    }
  }
}
