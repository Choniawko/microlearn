import { z } from 'zod';
import { LLMError, type LLMProvider, type LLMRequest, type LLMResult } from '../types';
import { jsonSchema, parseJson } from './anthropic';

/**
 * Dowolny serwer z interfejsem „chat completions”: Ollama, LM Studio, llama.cpp, vLLM i dostawcy zdalni.
 * To droga do modeli lokalnych, które działają bez wysyłania materiałów poza własną sieć.
 */
export class OpenAICompatibleProvider implements LLMProvider {
  readonly id = 'openai-compatible';
  readonly label = 'Serwer zgodny z OpenAI';
  constructor(private readonly opts: { baseUrl: string; model: string; apiKey?: string }) {}

  async generate<T>({ system, prompt, schema, signal }: LLMRequest<T>): Promise<LLMResult<T>> {
    const wrapped = z.object({ result: schema });
    let res: Response;
    try {
      res = await fetch(`${this.opts.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(this.opts.apiKey ? { authorization: `Bearer ${this.opts.apiKey}` } : {}) },
        body: JSON.stringify({
          model: this.opts.model,
          messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
          response_format: { type: 'json_schema', json_schema: { name: 'result', strict: true, schema: jsonSchema(wrapped) } },
        }),
        signal: signal ?? null,
      });
    } catch (e) {
      if (signal?.aborted) throw e;
      throw new LLMError('Nie udało się połączyć z serwerem modelu. Sprawdź adres i ustawienia CORS.');
    }
    if (!res.ok) throw new LLMError(`Serwer modelu zwrócił błąd ${res.status}.`);
    const reply = z.object({ model: z.string().optional(), choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).safeParse(await res.json());
    if (!reply.success) throw new LLMError('Serwer modelu zwrócił nieznany format odpowiedzi.');
    return { data: parseJson(reply.data.choices[0]?.message.content ?? '', wrapped).result, model: reply.data.model ?? this.opts.model };
  }
}
