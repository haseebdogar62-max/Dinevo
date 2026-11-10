# Dinevo - checks which development tools are installed on this Windows PC.
# Run from the project folder:  powershell -ExecutionPolicy Bypass -File scripts\check-windows.ps1
$tools = @(
  @{ Name = 'Node.js'; Cmd = 'node';    Args = '--version'; Need = 'Web + Desktop';  Fix = 'winget install OpenJS.NodeJS.LTS' },
  @{ Name = 'pnpm';    Cmd = 'pnpm';    Args = '--version'; Need = 'Web + Desktop';  Fix = 'npm install -g pnpm' },
  @{ Name = 'Git';     Cmd = 'git';     Args = '--version'; Need = 'Flutter needs it'; Fix = 'winget install Git.Git' },
  @{ Name = 'Rust';    Cmd = 'rustc';   Args = '--version'; Need = 'Desktop (EXE)';  Fix = 'winget install Rustlang.Rustup' },
  @{ Name = 'Cargo';   Cmd = 'cargo';   Args = '--version'; Need = 'Desktop (EXE)';  Fix = 'comes with Rust' },
  @{ Name = 'Flutter'; Cmd = 'flutter'; Args = '--version'; Need = 'Android app';    Fix = 'https://docs.flutter.dev/get-started/install/windows' }
)

$missing = 0
Write-Host ''
Write-Host 'Dinevo - development tools check' -ForegroundColor Cyan
Write-Host '--------------------------------'
foreach ($tool in $tools) {
  $found = Get-Command $tool.Cmd -ErrorAction SilentlyContinue
  if ($found) {
    $version = (& $tool.Cmd $tool.Args 2>$null | Select-Object -First 1)
    Write-Host ('[OK]      {0,-8} {1}' -f $tool.Name, $version) -ForegroundColor Green
  } else {
    $missing++
    Write-Host ('[MISSING] {0,-8} needed for: {1}' -f $tool.Name, $tool.Need) -ForegroundColor Yellow
    Write-Host ('          install: {0}' -f $tool.Fix)
  }
}
Write-Host ''
Write-Host 'Desktop (EXE) also needs "Desktop development with C++":'
Write-Host '  winget install Microsoft.VisualStudio.2022.BuildTools'
Write-Host 'Android also needs Android Studio; afterwards run: flutter doctor'
Write-Host ''
if ($missing -eq 0) {
  Write-Host 'All tools found. Next: pnpm install, then pnpm dev:admin' -ForegroundColor Green
} else {
  Write-Host ("{0} tool(s) missing. Install them, open a NEW terminal, and run this check again." -f $missing) -ForegroundColor Yellow
}
exit 0
