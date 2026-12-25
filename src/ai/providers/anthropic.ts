import { z } from 'zod';
import { LLMError, type LLMProvider, type LLMRequest, type LLMResult } from '../types';

/** Claude przez oficjalne SDK. Biblioteka ładuje się dopiero przy pierwszym użyciu. */
export class AnthropicProvider implements LLMProvider {
  readonly id = 'anthropic';
  readonly label = 'Claude';
  constructor(private readonly opts: { apiKey: string; model: string }) {}

  async generate<T>({ system, prompt, schema, signal }: LLMRequest<T>): Promise<LLMResult<T>> {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    // Klucz należy do użytkownika i pozostaje w jego przeglądarce, dlatego świadomie wywołujemy API bez serwera.
    const client = new Anthropic({ apiKey: this.opts.apiKey, dangerouslyAllowBrowser: true });
    // Structured outputs wymagają obiektu na najwyższym poziomie.
    const wrapped = z.object({ result: schema });
    let message;
    try {
      message = await client.beta.messages.stream({
        model: this.opts.model,
        max_tokens: 32_000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        messages: [{ role: 'user', content: prompt }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: jsonSchema(wrapped) } },
      }, { signal }).finalMessage();
    } catch (e) {
      if (signal?.aborted) throw e;
      if (e instanceof Anthropic.AuthenticationError) throw new LLMError('Klucz API został odrzucony.');
      if (e instanceof Anthropic.RateLimitError) throw new LLMError('Przekroczono limit zapytań. Spróbuj ponownie za chwilę.');
      if (e instanceof Anthropic.APIConnectionError) throw new LLMError('Brak połączenia z API Claude.');
      if (e instanceof Anthropic.APIError) throw new LLMError(`API Claude zwróciło błąd ${e.status ?? ''}: ${e.message}`);
      throw e;
    }
    if (message.stop_reason !== 'end_turn') throw new LLMError(`Model nie dokończył odpowiedzi (${message.stop_reason}).`);
    const text = message.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
    return { data: parseJson(text, wrapped).result, model: message.model };
  }
}

export function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  // Dostawcy obsługują tylko podzbiór JSON Schema. Zakresy liczb i tak sprawdza Zod po odebraniu odpowiedzi.
  const strip = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(strip);
    if (v === null || typeof v !== 'object') return v;
    return Object.fromEntries(Object.entries(v)
      .filter(([k, x]) => k !== '$schema' && !(['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum'].includes(k) && typeof x === 'number'))
      .map(([k, x]) => [k, strip(x)]));
  };
  return strip(z.toJSONSchema(schema)) as Record<string, unknown>;
}

export function parseJson<T>(text: string, schema: z.ZodType<T>): T {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ''));
  } catch {
    throw new LLMError('Model nie zwrócił poprawnego JSON.');
  }
  const res = schema.safeParse(raw);
  if (!res.success) throw new LLMError(`Odpowiedź modelu nie pasuje do schematu (${res.error.issues[0]?.path.join('.')}).`);
  return res.data;
}
