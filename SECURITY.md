# Security

Touch Grass is a toy, but it is a toy that people install, so problems are taken seriously.

## Reporting a problem

Please do not open a public issue for something that could be used against other people. Use
**Security, Report a vulnerability** on the repository's page instead: that opens a private report
only the maintainers can see. Say what you found, how to reproduce it and which version it was.

You should hear back within a week. There is no bounty; there is gratitude, and a line in the
release notes if you would like one.

## What is in scope

- The install scripts (`scripts/install.sh`, `scripts/install.ps1`) and what they download.
- The release pipeline and what it publishes.
- The terminal program, the VS Code extension, the JetBrains plugin, the Herdr mod and the Claude
  Code plugin: anything that lets a web page, a file or another program make them do something the
  person did not ask for.
- Anything that sends information off the machine. By design the only network requests are the
  weather look-up for a city the player typed (Open-Meteo) and the opt-in "Find me" (GeoJS).

## What to know before you install

- **Releases are not code-signed.** Check a download against the `SHA256SUMS` file published with
  it; the install scripts do this for you and refuse a file that does not match.
- **Only the latest release gets fixes.**
- The JetBrains update feed and the install scripts fetch from this repository's releases. Anyone
  who can publish a release here can change what those install.
