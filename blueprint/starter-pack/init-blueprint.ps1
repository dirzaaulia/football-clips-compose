param(
    [Parameter(Mandatory = $true)]
    [string]$TargetDir,
    [string]$ProjectName = "",
    [string]$Stack = "polyglot"
)

$ErrorActionPreference = "Stop"
if ([string]::IsNullOrWhiteSpace($ProjectName)) {
    $ProjectName = Split-Path -Leaf $TargetDir
}

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Resolve-Path (Join-Path $ScriptDir "..\..")
$TplDir = Join-Path $ScriptDir "templates"

$Dirs = @(
    ".agents\scripts",
    ".github\workflows",
    "openspec\specs\core",
    "openspec\specs\contracts",
    "openspec\changes\archive"
)
foreach ($d in $Dirs) {
    New-Item -ItemType Directory -Force -Path (Join-Path $TargetDir $d) | Out-Null
}

function Render-Template {
    param([string]$Src, [string]$Dst)
    $raw = Get-Content -Raw -Encoding UTF8 $Src
    $rendered = $raw.Replace("{{PROJECT_NAME}}", $ProjectName).Replace("{{STACK}}", $Stack)
    [System.IO.File]::WriteAllText($Dst, $rendered, (New-Object System.Text.UTF8Encoding $false))
}

Render-Template (Join-Path $TplDir "policy.yaml") (Join-Path $TargetDir "policy.yaml")
Render-Template (Join-Path $TplDir "AGENTS.md") (Join-Path $TargetDir "AGENTS.md")
Render-Template (Join-Path $TplDir "ARIA.md") (Join-Path $TargetDir "ARIA.md")

$AgentsContent = Get-Content -Raw -Encoding UTF8 (Join-Path $TargetDir "AGENTS.md")
foreach ($mirror in @("CLAUDE.md", ".cursorrules", ".github\copilot-instructions.md")) {
    [System.IO.File]::WriteAllText((Join-Path $TargetDir $mirror), $AgentsContent, (New-Object System.Text.UTF8Encoding $false))
}

Render-Template (Join-Path $TplDir "blueprint.json") (Join-Path $TargetDir ".agents\blueprint.json")
Copy-Item -Force (Join-Path $TplDir "hooks.json") (Join-Path $TargetDir ".agents\hooks.json")
Copy-Item -Force (Join-Path $RepoRoot ".agents\scripts\check_line_limit.py") (Join-Path $TargetDir ".agents\scripts\check_line_limit.py")
Render-Template (Join-Path $TplDir "openspec-project.yaml") (Join-Path $TargetDir "openspec\project.yaml")
Render-Template (Join-Path $TplDir "core-spec.md") (Join-Path $TargetDir "openspec\specs\core\spec.md")
Copy-Item -Force (Join-Path $TplDir "sample.schema.json") (Join-Path $TargetDir "openspec\specs\contracts\sample.schema.json")
Copy-Item -Force (Join-Path $TplDir "ci.yml") (Join-Path $TargetDir ".github\workflows\ci.yml")
Copy-Item -Force (Join-Path $TplDir "security.yml") (Join-Path $TargetDir ".github\workflows\security.yml")

Write-Host "[OK] Initialized enterprise blueprint in $TargetDir ($ProjectName / $Stack)"
