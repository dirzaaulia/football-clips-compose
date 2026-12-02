import json
import os
import re
import sys


EXCLUDED_SEGMENTS = ("node_modules/", ".next/", "build/", ".gradle/", ".kotlin/", "generated/", "out/", "bin/")
WATCHED_EXTENSIONS = (".kt", ".ts", ".tsx", ".go")
EMOJI_RE = re.compile(r"[\U0001F1E0-\U0001FAFF\u2600-\u27BF]")
WILDCARD_RE = re.compile(r"^\s*import\s+(?:\*\s+as\s+|.*\.\*$)", re.M)
FORBIDDEN_LITERALS = (
    "eiomktvavndorazreyba",
    "adsterra",
    "168.110.196.30",
    "run.app",
    "supabase",
    "-----begin private key-----",
    "-----begin rsa private key-----",
)


def resolve_candidate_content(payload: dict) -> tuple[str, str]:
    tool_call = payload.get("toolCall", {}) or payload
    args = tool_call.get("args", {}) or payload.get("tool_input", {}) or {}
    target = str(
        args.get("Path")
        or args.get("TargetFile")
        or args.get("absolutePath")
        or args.get("file_path")
        or ""
    )
    content = args.get("Content") or args.get("CodeContent") or args.get("text") or args.get("content")
    if isinstance(content, str) and content != "":
        return target, content

    target_snip = args.get("Target")
    replacement_snip = args.get("Replacement")
    existing = ""
    if target and os.path.exists(target):
        try:
            with open(target, "r", encoding="utf-8-sig") as handle:
                existing = handle.read()
        except Exception:
            existing = ""
    if isinstance(target_snip, str) and isinstance(replacement_snip, str) and existing:
        return target, existing.replace(target_snip, replacement_snip)
    return target, existing


def is_test_path(norm: str) -> bool:
    return (
        "_test.go" in norm
        or "/__tests__/" in norm
        or "/androidHostTest/" in norm
        or "/commonTest/" in norm
        or "/androidTest/" in norm
        or norm.endswith("Test.kt")
    )


def line_limit_for(norm: str) -> tuple[int, str]:
    base = os.path.basename(norm)
    if base.endswith("ViewModel.kt"):
        return 150, "Offload logic to Domain UseCases or ViewModel helpers"
    if re.search(r"core-go/cmd/[^/]+/main\.go$", norm):
        return 100, "Extract CLI flags/handlers into sibling package files"
    hint = "*Components.kt, *State.kt" if base.endswith(".kt") else (
        "split Go package files" if base.endswith(".go") else "*Components.tsx, *Helper.ts"
    )
    return 250, hint


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except Exception:
        print(json.dumps({"decision": "allow"}))
        return

    target, content = resolve_candidate_content(payload)
    norm = target.replace("\\", "/")

    if not any(norm.endswith(ext) for ext in WATCHED_EXTENSIONS):
        print(json.dumps({"decision": "allow"}))
        return
    if any(seg in norm for seg in EXCLUDED_SEGMENTS):
        print(json.dumps({"decision": "allow"}))
        return

    lines = content.splitlines()
    max_lines, hint = line_limit_for(norm)
    if len(lines) > max_lines:
        print(json.dumps({
            "decision": "deny",
            "reason": f"BLOCKED BY ENG-GATE HOOK: {os.path.basename(target)} has {len(lines)} lines (Max: {max_lines}). {hint}.",
        }))
        return

    lowered = content.lower()
    for literal in FORBIDDEN_LITERALS:
        if literal in lowered:
            print(json.dumps({
                "decision": "deny",
                "reason": f"BLOCKED BY ENG-GATE HOOK: Forbidden legacy/hardcoded literal '{literal}' in {os.path.basename(target)}.",
            }))
            return

    if not is_test_path(norm):
        if "adconfiguration.test_" in lowered and "ifblank" in lowered:
            print(json.dumps({
                "decision": "deny",
                "reason": f"BLOCKED BY ENG-GATE HOOK: Release test ad-unit fallback in {os.path.basename(target)} is forbidden.",
            }))
            return
        if re.search(r"AKIA[0-9A-Z]{16}", content):
            print(json.dumps({
                "decision": "deny",
                "reason": f"BLOCKED BY ENG-GATE HOOK: Possible cloud access key literal in {os.path.basename(target)}.",
            }))
            return
        if EMOJI_RE.search(content):
            print(json.dumps({
                "decision": "deny",
                "reason": f"BLOCKED BY ENG-GATE HOOK: Raw emoji detected in {os.path.basename(target)}; use vector icons or ASCII tokens.",
            }))
            return
        if "CircularProgressIndicator" in content or "animate-spin" in content:
            print(json.dumps({
                "decision": "deny",
                "reason": f"BLOCKED BY ENG-GATE HOOK: Circular spinner detected in {os.path.basename(target)}; use 1:1 shimmer skeletons.",
            }))
            return

    if norm.endswith((".kt", ".ts", ".tsx")) and WILDCARD_RE.search(content):
        print(json.dumps({
            "decision": "deny",
            "reason": f"BLOCKED BY ENG-GATE HOOK: Wildcard import detected in {os.path.basename(target)}; use explicit imports.",
        }))
        return

    print(json.dumps({"decision": "allow"}))


if __name__ == "__main__":
    main()
