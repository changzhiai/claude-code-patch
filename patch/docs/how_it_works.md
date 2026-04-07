# How It Works: Claude Code

This document provides a deep dive into the inner workings of Claude Code and an overview of the repository structure.

## High-Level Architecture

Claude Code is an agentic terminal user interface (TUI) that follows a continuous loop of reasoning and action:

1.  **User Input**: Captured via an Ink-based TUI.
2.  **State Management**: The current conversation history, tool results, and system context are maintained in a centralized state.
3.  **Inference**: The state is sent to the LLM (Claude 3.5 Sonnet in the cloud, or Ollama locally via our shim).
4.  **Tool Request**: If the model determines it needs information or action, it returns a tool-use request (e.g., `bash`, `read_file`).
5.  **Execution**: The agent executes the tool on your local system (after confirming permissions).
6.  **Loop**: The tool output is fed back to the model, which continues until the task is complete.

#### `src/` (Complete Directory Map)

The following describes every directory found in the `src/` root:

- **`api/`**: Official Anthropic API client logic and vendor-specific overrides.
- **`bootstrap/`**: Early-stage initialization logic (telemetry, state loading).
- **`buddy/`**: Interactive UI companion and companion "sprites" (animations).
- **`cli/`**: Low-level CLI infrastructure (transports, structured terminal IO).
- **`commands/`**: Implementation of slash commands (e.g., `/stats`, `/help`, `/login`).
- **`components/`**: Reusable TUI elements for the Ink renderer.
- **`constants/`**: Global static values (timeouts, specialized model names, system limits).
- **`context/`**: React Context providers for managing global application state.
- **`coordinator/`**: Multi-agent orchestration and task delegation.
- **`daemon/`**: Background process management for long-running agent tasks.
- **`entrypoints/`**: Starting points for various environments (CLI, SDK, Web).
- **`environment-runner/`**: Isolated execution environments for different OS platforms.
- **`hooks/`**: React hooks driving the core agent loop and REPL.
- **`jobs/`**: Asynchronous background workers for maintenance and sync.
- **`mcp/`**: Model Context Protocol implementations for external tool/data integration.
- **`memdir/`**: In-memory directory structures for fast context searching.
- **`migrations/`**: Data schema updates for persistent local state (`.claude.json`).
- **`moreright/`**: (Internal/Experimental) Extended permission management or specialized routing.
- **`native-ts/`**: Native-like features implemented in TypeScript (Yoga layout, diffing).
- **`outputStyles/`**: Thematic formatting for terminal text outputs.
- **`plugins/`**: Extension points for adding custom tools or behaviors to the CLI.
- **`proactive/`**: Logic for the agent to suggest actions autonomously based on context.
- **`query/`**: Search and retrieval engine for codebase exploration.
- **`remote/`**: Integration for remote cloud sessions and centralized telemetry.
- **`services/`**: High-level business logic (Auth, API Shimming, Sync, Analytics).
- **`skills/`**: Bundled "high-level" tools and multi-phase agent workflows.
- **`ssh/`**: Remote execution support via SSH tunnels.
- **`state/`**: Specialized state management for complex agent interactions.
- **`tasks/`**: Concrete task definitions and status tracking for the agent.
- **`tools/`**: LLM-accessible functions (Bash, Edit, Read, LS).
- **`types/`**: Shared TypeScript definitions for the entire repository.
- **`upstreamproxy/`**: Logic for routing requests through corporate or AI gateways.
- **`utils/`**: General purpose helpers for filesystems, strings, and OS checks.
- **`vim/`**: Integration for using Vim/Neovim as the editor for file edits.
- **`voice/`**: (Experimental) Voice interaction and transcription services.

### `scripts/` (Build & Dev Support)
- **`deep-sweep-stubber.ts`**: Critical tool for generating proxy stubs for missing modules.
- **`generate-sdk-types.ts`**: Automated SDK type generation.

### `docs/` (Project Documentation)
- **`tutorial.md`**: Setup for local models.
- **`tech_stack.md`**: Language and runtime overview.
- **`modify.md`**: Tracking custom patches.
- **`patch.md`**: Installation manifest and guide.
- **`how_it_works.md`**: This comprehensive structural guide.

## Key Mechanisms

### The Agent Loop
Unlike a standard chat interface, Claude Code uses a "deferred execution" model. This means that tool calls are queued and processed asynchronously, allowing the UI to remain responsive while long-running commands or file reads occur.

### Local LLM Shimming
To enable Ollama support, we intercept the standard Anthropic SDK network calls. Instead of sending the native `messages` payload to Anthropic's servers, we translate it into an OpenAI-compatible format and send it to your local port `11434`.

### Permissions and Safety
Safety is enforced by a permission manager that intercepts all sensitive tool calls. The state machine will wait for user confirmation before allowing the LLM to execute `bash` commands or write to files.
