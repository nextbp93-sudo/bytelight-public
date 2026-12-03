$ErrorActionPreference='Stop'
if (!(Test-Path .venv)) { py -3 -m venv .venv }
& .\.venv\Scripts\python -m pip install --upgrade pip
& .\.venv\Scripts\python -m pip install -r requirements.txt pytest httpx ruff
if (!(Test-Path .env)) {
  $pass=Read-Host 'Choose a long private passphrase' -AsSecureString
  $plain=[System.Net.NetworkCredential]::new('', $pass).Password
  $env:CORVID_SETUP_PASSWORD=$plain
  $hash=& .\.venv\Scripts\python -c "from pwdlib import PasswordHash; import os; print(PasswordHash.recommended().hash(os.environ['CORVID_SETUP_PASSWORD']))"
  Remove-Item Env:CORVID_SETUP_PASSWORD
  $secret=& .\.venv\Scripts\python -c "import secrets; print(secrets.token_urlsafe(48))"
  @("DATABASE_URL=sqlite:///data/corvid.db","OWNER_PASSWORD=$hash","SESSION_SECRET=$secret","PUBLIC_BASE_URL=http://127.0.0.1:8000","PRODUCTION=false") | Set-Content .env
  Write-Host 'Private .env created. Keep it secret.'
}
Write-Host 'Ready. Run .\start_dev.ps1'
