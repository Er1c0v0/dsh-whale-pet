# Security policy

## Supported versions

Only the latest `0.1.x` release is supported while DeepSeek Harness remains in developer preview.

## Reporting

Please report vulnerabilities privately through GitHub Security Advisories for this repository. Do not include credentials, private Harness session data, or private model output in an issue.

The plugin does not intentionally make network requests or execute shell commands. It reads current-session status, pending-interaction type, and provider-declared tool presentation metadata such as a title or description. It does not read tool arguments, prompts, model reasoning, or conversation text.
