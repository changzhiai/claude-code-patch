# Modifications to Claude Code

This document tracks all modifications made to the official Claude Code source to enable local model support (Ollama) and ensure stability in non-standard environments.

## API Compatibility & Resilience

These changes ensure the CLI doesn't crash when receiving responses from local proxies or Ollama instances that may not strictly adhere to the browser Headers API.

- **`src/services/api/withRetry.ts`**:
  - Implemented a robust `getHeader` helper function to safely extract values from `error.headers`, resolving a `headers.forEach is not a function` error seen with some proxy configurations.
- **`src/services/api/logging.ts`**:
  - Updated `detectGateway` to use safe header accessors when identifying AI gateways (Helicone, LiteLLM, etc.).

## Base URL & Endpoint Normalization

- **`src/services/api/client.ts`**:
  - Added logic to automatically strip any trailing `/v1` or `/v1/` from `ANTHROPIC_BASE_URL`. This prevents the "Double Versioning" bug (e.g., `.../v1/v1/messages`) that results in 404 errors.
  - Added interception logic for `localhost:11434` to delegate requests to the Ollama translation shim.

## Local Intelligence Integration

- **`src/services/api/ollamaShim.ts` (New File)**:
  - Created a full-featured translation layer between the Anthropic Messages API and the OpenAI-compatible Chat Completions API.
  - Includes support for translating system prompts, role mapping, and token usage statistics.
  - Implemented a streaming bridge that converts OpenAI SSE events into the multi-event format (`message_start`, `content_block_delta`, etc.) expected by the Anthropic SDK.

## Documentation & Project Structure

- **`docs/` (New Directory)**:
  - `patch.md`: Installation manifest and setup guide.
  - `tutorial.md`: Setup instructions for local Ollama.
  - `tech_stack.md`: Overview of the CLI architecture.
  - `modify.md`: Tracked changes (this document).

---

> [!IMPORTANT]
> These changes are designed to be minimally invasive and only activate when a local LLM endpoint is detected, preserving the official Claude 3.5 Sonnet experience for cloud-native usage.
