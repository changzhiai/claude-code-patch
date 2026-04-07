# Tutorial: Running Claude Code with Local Ollama

This tutorial explains how to configure and run the Claude Code CLI using a local Ollama instance for agentic coding.

## Prerequisites

1.  **Ollama**: Install and run Ollama from [ollama.com](https://ollama.com/).
2.  **Bun**: Ensure you have Bun installed (`curl -fsSL https://bun.sh/install | bash`).
3.  **Local Model**: Pull a compatible model (e.g., `ollama pull llama3.2:latest`).

## Step 1: Environment Configuration

Claude Code expects a few environment variables to bypass standard Anthropic authentication and route requests to your local instance.

```bash
# Configuration for external users (bypassing cloud check)
export USER_TYPE=external

# Use a simplified TUI mode (optional, recommended for local models)
export CLAUDE_CODE_SIMPLE=1

# Specify the Ollama endpoint (normalized by our client)
export ANTHROPIC_BASE_URL=http://localhost:11434

# Specify the model name as it appears in 'ollama list'
export ANTHROPIC_MODEL=llama3.2:latest
```

## Step 2: Running the CLI

Since the CLI is built with TypeScript and uses Bun, you can run it directly from the source:

```bash
bun run dev
```

Alternatively, you can provide the environment variables in a single command:

```bash
USER_TYPE=external \
CLAUDE_CODE_SIMPLE=1 \
ANTHROPIC_MODEL=llama3.2:latest \
ANTHROPIC_BASE_URL=http://localhost:11434 \
bun run dev
```

## Troubleshooting

### "Model not found" (404)
If you see an error stating the model is not found:
- Verify the model is pulled: `ollama list`.


### Header Errors
If you see `TypeError: headers.forEach is not a function`, ensure you are using the latest version of the codebase which includes our custom `getHeader` helper in `src/services/api/withRetry.ts`.

## Advanced: The Ollama Shim
Our implementation includes a translation layer in `src/services/api/ollamaShim.ts`. This shim automatically converts Anthropic-style message payloads into OpenAI-style chat completions that local models prefer, ensuring better compatibility with tool-calling and system prompts.
