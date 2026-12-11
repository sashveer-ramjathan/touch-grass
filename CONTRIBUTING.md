# Contributing

This is a joke with a test suite. Contributions to either half are welcome.

## The short version

1. Fork, and make a branch.
2. Make the change. Game rules live in `crates/grass-core` and nowhere else;
   [AGENTS.md](AGENTS.md) has the map and the things that are easy to get wrong.
3. Run the checks for what you touched (the list is in AGENTS.md and the README's "Develop").
4. Open a pull request whose **title is a conventional commit**:
   `feat(web): a hedgehog that sighs` or `fix(core): the streak resets a day early`.
   The title becomes the release note and decides the next version, so write it for a player.

By contributing you agree that your change is released under the [MIT licence](LICENSE), like the
rest of the project.

CI has to pass before a merge. Pull requests are squash-merged. The rules that enforce this are kept in
`.github/rulesets`; a maintainer applies them with
`gh api repos/OWNER/REPO/rulesets --input .github/rulesets/protect-main.json` (and the same for
`release-tags.json`), or imports them under Settings, Rules.

## Keep yourself out of it

The repository is public and git history is forever, so nothing personal goes in: not in a file,
a commit, a screenshot or a pull request.

- Commit with your GitHub no-reply address
  (`git config user.email "<id>+<login>@users.noreply.github.com"`; GitHub shows yours under
  Settings, Emails). CI refuses commits made with any other kind of address.
- `node scripts/check-pi.mjs` looks at what you have staged for e-mail addresses, home folder
  paths and pasted tokens. `git config core.hooksPath .githooks` runs it for you on every commit,
  commit message and push.
- CI runs it before anything else, on every pull request and on `main`: over what your commits
  add, their messages (a `Co-authored-by` line with a real address counts), and the name and
  address recorded on each commit. It also reads the pull request's title, branch name and
  description. If it fails, nothing else runs.
- List words that are yours alone (name, employer, city) in a file called `.pi-denylist`, one a
  line. Git ignores it, and the check then looks for those too. `bash scripts/private-words.sh`
  walks you through it in your own terminal: what to list, what to leave out, a test against
  what is already published, and (for a maintainer) the same list to CI as an encrypted secret.
- Screenshots: a clean browser profile, made-up progress, and a city you do not live in.

## Working with an agent

Agents are welcome here; half the point of the project is a nudge to step away while one works.
`AGENTS.md` is written for them, and Claude Code picks up two skills from `.claude/skills`:
`contribute` (this page, as steps) and `pi-check` (the section above, as steps). A hook runs the
personal-details check before an agent writes a file, commits, pushes or posts to GitHub, and
Claude Code's own "generated with" and co-author lines are switched off for this repository.

## Ideas that fit

New regions and residents, better grass, more badges, quieter sound, and anything that makes the
README worse in a good way. Ideas that do not fit: accounts, telemetry, anything that phones home.
