"""Small defense-in-depth signature check; never prints matched secret values."""
import re
import subprocess
import sys
PATTERNS = {
    "private-key": rb"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----",
    "github-token": rb"(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})",
    "aws-access-key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "slack-token": rb"xox[baprs]-[A-Za-z0-9-]{12,}",
    "google-api-key": rb"AIza[0-9A-Za-z_-]{35}",
    "stripe-live-key": rb"(?:sk|rk)_live_[0-9A-Za-z]{16,}",
}
issues = []
for path in subprocess.check_output(["git", "ls-files", "-z"]).split(b"\0"):
    if not path or path == b"_scripts/check_secrets.py": continue
    with open(path, "rb") as file:
        data = file.read()
    for name, pattern in PATTERNS.items():
        if re.search(pattern, data): issues.append((path.decode(errors="replace"), name))
for path, name in issues: print(f"Potential {name} in {path} (value withheld)")
print(f"Signature scan: {len(issues)} findings; not a substitute for GitHub secret scanning")
sys.exit(bool(issues))
