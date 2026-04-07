import { logForDebugging } from '../../utils/debug.js'

export async function translateAnthropicToOpenAI(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : (input as any).url;
  logForDebugging(`[OllamaShim] Intercepted request to ${url}`);
  
  if (!init || !init.body || typeof init.body !== 'string') {
    logForDebugging(`[OllamaShim] No body or non-string body, skipping shim`);
    return fetch(input, init);
  }

  try {
    const anthropicBody = JSON.parse(init.body);
    
    // Only shim /messages endpoint
    const urlObj = new URL(url);
    if (!urlObj.pathname.endsWith('/messages')) {
      return fetch(input, init);
    }

    const openaiUrl = url.replace('/messages', '/chat/completions');
    
    // Translate messages
    const messages = anthropicBody.messages.map((m: any) => {
      let content = '';
      if (typeof m.content === 'string') {
        content = m.content;
      } else if (Array.isArray(m.content)) {
        content = m.content.map((c: any) => (c.type === 'text' ? c.text : '')).join('\n');
      }
      return { role: m.role, content };
    });

    // Add system prompt as a system message if present
    if (anthropicBody.system) {
      messages.unshift({ role: 'system', content: anthropicBody.system });
    }

    const openaiBody = {
      model: anthropicBody.model,
      messages,
      stream: anthropicBody.stream,
      max_tokens: anthropicBody.max_tokens,
      temperature: anthropicBody.temperature,
    };

    const response = await fetch(openaiUrl, {
      ...init,
      body: JSON.stringify(openaiBody),
    });

    if (!anthropicBody.stream) {
      const data = await response.json();
      if (response.ok) {
        return new Response(JSON.stringify({
          id: data.id,
          type: 'message',
          role: 'assistant',
          model: data.model,
          content: [{ type: 'text', text: data.choices[0].message.content }],
          stop_reason: data.choices[0].finish_reason === 'stop' ? 'end_turn' : data.choices[0].finish_reason,
          usage: {
            input_tokens: data.usage.prompt_tokens,
            output_tokens: data.usage.completion_tokens,
          }
        }), {
          status: response.status,
          headers: response.headers,
        });
      }
      return response;
    }

    // Handle streaming
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const reader = response.body?.getReader();

    if (!reader) return response;

    (async () => {
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      let buffer = '';

      try {
        // Anthropic stream starts with message_start
        await writer.write(encoder.encode(`event: message_start\ndata: ${JSON.stringify({
          type: 'message_start',
          message: {
            id: 'msg_' + Math.random().toString(36).slice(2),
            type: 'message',
            role: 'assistant',
            model: anthropicBody.model,
            content: [],
            usage: { input_tokens: 0, output_tokens: 0 }
          }
        })}\n\n`));

        // Start content block
        await writer.write(encoder.encode(`event: content_block_start\ndata: ${JSON.stringify({
          type: 'content_block_start',
          index: 0,
          content_block: { type: 'text', text: '' }
        })}\n\n`));

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.slice(6).trim();
              if (dataStr === '[DONE]') continue;

              try {
                const data = JSON.parse(dataStr);
                const delta = data.choices[0]?.delta?.content;
                if (delta) {
                  await writer.write(encoder.encode(`event: content_block_delta\ndata: ${JSON.stringify({
                    type: 'content_block_delta',
                    index: 0,
                    delta: { type: 'text_delta', text: delta }
                  })}\n\n`));
                }
              } catch (e) {
                // Ignore parse errors for partial lines
              }
            }
          }
        }

        // End content block and message
        await writer.write(encoder.encode(`event: content_block_stop\ndata: ${JSON.stringify({ type: 'content_block_stop', index: 0 })}\n\n`));
        await writer.write(encoder.encode(`event: message_delta\ndata: ${JSON.stringify({
          type: 'message_delta',
          delta: { stop_reason: 'end_turn', stop_sequence: null },
          usage: { output_tokens: 0 }
        })}\n\n`));
        await writer.write(encoder.encode(`event: message_stop\ndata: ${JSON.stringify({ type: 'message_stop' })}\n\n`));

      } catch (e) {
        console.error('Stream shim error:', e);
      } finally {
        await writer.close();
      }
    })();

    return new Response(readable, {
      status: response.status,
      headers: new Headers({
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        'connection': 'keep-alive',
      }),
    });

  } catch (e) {
    console.error('Shim translation error:', e);
    return fetch(input, init);
  }
}
