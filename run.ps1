$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .venv)) { uv sync }
if (-not (Test-Path data\parquet\races.parquet)) { uv run python -m etl.build_parquet }
Write-Host 'Pitwall running at http://127.0.0.1:8000'
uv run granian --interface asgi --host 127.0.0.1 --port 8000 server.app:app
