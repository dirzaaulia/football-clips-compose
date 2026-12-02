#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <target-dir> [project-name] [stack]"
  exit 1
fi

TARGET_DIR="$1"
PROJECT_NAME="${2:-$(basename "$TARGET_DIR")}"
STACK="${3:-polyglot}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
TPL_DIR="$SCRIPT_DIR/templates"

mkdir -p \
  "$TARGET_DIR/.agents/scripts" \
  "$TARGET_DIR/.github/workflows" \
  "$TARGET_DIR/openspec/specs/core" \
  "$TARGET_DIR/openspec/specs/contracts" \
  "$TARGET_DIR/openspec/changes/archive"

render_template() {
  local src="$1"
  local dst="$2"
  sed -e "s/{{PROJECT_NAME}}/${PROJECT_NAME//\//\\/}/g" \
      -e "s/{{STACK}}/${STACK//\//\\/}/g" \
      "$src" > "$dst"
}

render_template "$TPL_DIR/policy.yaml" "$TARGET_DIR/policy.yaml"
render_template "$TPL_DIR/AGENTS.md" "$TARGET_DIR/AGENTS.md"
render_template "$TPL_DIR/ARIA.md" "$TARGET_DIR/ARIA.md"
cp "$TARGET_DIR/AGENTS.md" "$TARGET_DIR/CLAUDE.md"
cp "$TARGET_DIR/AGENTS.md" "$TARGET_DIR/.cursorrules"
cp "$TARGET_DIR/AGENTS.md" "$TARGET_DIR/.github/copilot-instructions.md"

render_template "$TPL_DIR/blueprint.json" "$TARGET_DIR/.agents/blueprint.json"
cp "$TPL_DIR/hooks.json" "$TARGET_DIR/.agents/hooks.json"
cp "$REPO_ROOT/.agents/scripts/check_line_limit.py" "$TARGET_DIR/.agents/scripts/check_line_limit.py"
render_template "$TPL_DIR/openspec-project.yaml" "$TARGET_DIR/openspec/project.yaml"
render_template "$TPL_DIR/core-spec.md" "$TARGET_DIR/openspec/specs/core/spec.md"
cp "$TPL_DIR/sample.schema.json" "$TARGET_DIR/openspec/specs/contracts/sample.schema.json"
cp "$TPL_DIR/ci.yml" "$TARGET_DIR/.github/workflows/ci.yml"
cp "$TPL_DIR/security.yml" "$TARGET_DIR/.github/workflows/security.yml"

echo "[OK] Initialized \$0 enterprise blueprint in $TARGET_DIR ($PROJECT_NAME / $STACK)"
