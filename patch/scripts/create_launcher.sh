#!/bin/bash
# create_env.sh - Setup environment and 'claude' command for local Claude Code

ENV_FILE=".env"
# Identify the project root (assumes the script is in patch/scripts or scripts/)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
if [ ! -f "$REPO_DIR/package.json" ]; then
    # Fallback to parent if not in a nested folder
    REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
fi
LOCAL_BIN="$HOME/.local/bin"

echo "🛠️ Configuring local Claude Code in $REPO_DIR..."

# --- 1. Settings Setup ---
DEFAULT_MODEL="llama3.2:latest"
DEFAULT_BASE_URL="http://localhost:11434"
DEFAULT_USER_TYPE="external"
DEFAULT_SIMPLE_MODE="1"

# Load current settings from .env if it exists
if [ -f "$ENV_FILE" ]; then
    echo "📜 Found existing $ENV_FILE, using current settings as defaults."
    source <(grep = "$ENV_FILE" | sed 's/^/current_/')
    DEFAULT_MODEL=${current_ANTHROPIC_MODEL:-$DEFAULT_MODEL}
    DEFAULT_BASE_URL=${current_ANTHROPIC_BASE_URL:-$DEFAULT_BASE_URL}
    DEFAULT_USER_TYPE=${current_USER_TYPE:-$DEFAULT_USER_TYPE}
    DEFAULT_SIMPLE_MODE=${current_CLAUDE_CODE_SIMPLE:-$DEFAULT_SIMPLE_MODE}
fi

# Prompt for settings
read -p "📂 Ollama Model Name [$DEFAULT_MODEL]: " MODEL
MODEL=${MODEL:-$DEFAULT_MODEL}

read -p "🔗 Ollama Base URL [$DEFAULT_BASE_URL]: " BASE_URL
BASE_URL=${BASE_URL:-$DEFAULT_BASE_URL}

read -p "👤 User Type [$DEFAULT_USER_TYPE]: " U_TYPE
U_TYPE=${U_TYPE:-$DEFAULT_USER_TYPE}

read -p "🖥️ Simple TUI Mode (1=Yes, 0=No) [$DEFAULT_SIMPLE_MODE]: " SIMPLE
SIMPLE=${SIMPLE:-$DEFAULT_SIMPLE_MODE}

# Write to .env
cat > "$ENV_FILE" << EOF
USER_TYPE=$U_TYPE
CLAUDE_CODE_SIMPLE=$SIMPLE
ANTHROPIC_BASE_URL=$BASE_URL
ANTHROPIC_MODEL=$MODEL
EOF

# --- 2. 'claude' Command Setup ---
mkdir -p "$LOCAL_BIN"
LAUNCHER="$LOCAL_BIN/claude"

echo "🧙 Updating global 'claude' command at $LAUNCHER..."
cat > "$LAUNCHER" << EOF
#!/bin/bash
# claude - Wrapper for 'bun run dev' in $REPO_DIR

# Check if official version is requested
if [[ "\$*" == *"--official"* ]]; then
  shift
  echo "🚀 Launching Official Claude Code (/opt/homebrew/bin/claude)..."
  exec /opt/homebrew/bin/claude "\$@"
fi

# Change to the patched repository
cd "$REPO_DIR" || exit 1

# Start the CLI via Bun (which automatically loads $REPO_DIR/$ENV_FILE)
exec bun run dev "\$@"
EOF

chmod +x "$LAUNCHER"

echo "✅ Success!"
echo "--------------------------------------------------------"
echo "📁 Repository: $REPO_DIR"
echo "🤖 Model:      $MODEL"
echo "🌐 URL:        $BASE_URL"
echo "--------------------------------------------------------"
echo "🚀 You can now type 'claude' from anywhere to start!"
echo "💡 Use 'claude --official' for the original version."
