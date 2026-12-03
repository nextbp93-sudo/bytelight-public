$ErrorActionPreference='Stop'
if (!(Test-Path .env)) { & .\setup_windows.ps1 }
& .\.venv\Scripts\python -m uvicorn corvid_service.app:app --host 127.0.0.1 --port 8000 --reload
