# Tech Stack: Claude Code

This document outlines the core technologies and architecture used in the Claude Code CLI tool.

## Core Runtime & Language

- **[Bun](https://bun.sh/)**: The primary runtime used for execution, bundling, and script management. Our CLI relies on Bun's fast startup and integrated TypeScript support.
- **[TypeScript](https://www.typescriptlang.org/)**: The entire codebase is strictly typed to ensure reliability and maintainability.
- **[React](https://react.dev/) / [Ink](https://github.com/vadimdemedes/ink)**: The terminal user interface (TUI) is built using React components rendered to the terminal via Ink.

## API & Intelligence

- **[Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript)**: Used as the primary interface for communicating with LLMs.
- **Ollama Shim**: A custom translation layer (`src/services/api/ollamaShim.ts`) that bridges the Anthropic Messages API with local Ollama instances using OpenAI-compatible formats.
- **Streaming Support**: Implemented via `TextDecoder` and `TransformStream` to provide a real-time typing effect even when using local proxies.

## Tooling & Infrastructure

- **Agentic Core**: A custom state machine that manages the conversation loop, tool execution (Bash, Edit, Read), and permission prompts.
- **Tool Framework**: Extensible tool registry allowing the agent to interact with the local filesystem and shell.
- **Telemetry**: Instrumented with OpenTelemetry for performance tracking and debugging (optional).

## Configuration & Persistence

- **JSON State**: User settings and session state are persisted in `~/.claude.json` using atomic writing strategies to prevent data corruption during crashes.
- **Mocking / Stubbing**: Uses a custom stubbing system (`scripts/deep-sweep-stubber.ts`) to handle native dependencies or missing modules in various environments.

## Development Workflow

- **`bun run dev`**: Direct entrypoint for dev testing.
- **`src/@anthropic-ai/`**: Vendor-injected logic to patch the official SDK for custom endpoint routing.
