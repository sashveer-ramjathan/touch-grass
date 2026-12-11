---
name: pi-check
description: "Check that nothing personal is about to be published from this public repository: a real e-mail address on a commit, a name, employer, city, user name, machine path or secret in a file, a commit message, a pull request or a screenshot. Use before every commit, push, pull request, issue or picture, when someone says 'check for PI', 'is this safe to push', 'did I leak anything', 'set up my no-reply e-mail', or when scripts/check-pi.mjs, the Claude Code hook or the CI job 'nothing personal' stops something."
---

# Keep personal details out of this repository

This repository is public. A commit, once pushed, stays readable by its hash even after it is
"removed", so the only safe moment to catch something personal is before it leaves the machine.

"Personal" here means anything that points at the person you are working for or their machine:
name, e-mail address, employer, clients, city or coordinates, user name, host name, home folder
paths, account ids, tokens, and the contents of their own progress file.

## 1. The identity git commits with

```sh
git config user.email
```

It must end in `@users.noreply.github.com`. If it does not:

1. Stop. Do not commit.
2. Ask the person for their GitHub no-reply address (GitHub: **Settings, Emails**; it looks like
   `12345678+login@users.noreply.github.com`). `gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'`
   prints it when the GitHub CLI is signed in. Never invent one.
3. Set it for this repository only: `git config user.email "<that address>"`. Leave their global
   git configuration alone unless they ask.
4. Suggest they also turn on **Keep my email addresses private** and **Block command line pushes
   that expose my email** on that same GitHub page. The first one matters for merges made on
   github.com, which use the account's own address.

## 2. Run the check

```sh
node scripts/check-pi.mjs                          # what is staged, and the identity
node scripts/check-pi.mjs --range origin/main..HEAD   # every commit about to be pushed
node scripts/check-pi.mjs --all                    # the whole tree and this branch's history
```

It finds real e-mail addresses (in text, in commit messages and trailers such as
`Co-authored-by`, and on the author and committer of a commit), home folders with a user name in
them, pasted tokens, and the words in `.pi-denylist` (in text, in file names and in the names on
commits). It prints where, and a masked hint, never the value itself, and never a word from the
list at all, so its output is safe to quote.

The same check runs in four places, so that it cannot be forgotten:

| Where | When | What happens |
|---|---|---|
| Claude Code hook (`.claude/settings.json`) | Before a file in the repository is written, before `git commit`, `git push`, and `gh` commands that post text | The tool call is stopped and you are told why. If the check itself breaks, the call is stopped too |
| Git hooks (`git config core.hooksPath .githooks`) | `pre-commit`, `commit-msg`, `pre-push` | The commit or push is refused, outside Claude Code as well |
| CI, job `nothing personal` | Every pull request and every push to `main` | It runs first and alone; every other job waits for it, so a failure stops the run within seconds |
| CI, `pull request text` | When a pull request is opened or edited | Its title, branch name and description are read |

On a pull request, CI takes the checker from the branch being merged into, so editing
`scripts/check-pi.mjs` in a pull request does not get that pull request past it.

When the hook stops you, do not look for another way to run the command. Fix what it found, or
tell the person it is a false alarm and let them decide.

## 3. The person's own word list

The check cannot know someone's name or employer. Offer, once, to create `.pi-denylist` at the top
of the repository: one word or phrase a line, whatever the person never wants published (their
name, employer, clients, city, user name). Git ignores the file. Ask them for the words; do not
fill it in from what you happen to know about them, and never copy its contents anywhere else.

CI cannot read that file, so the maintainers' own words are given to it as a repository secret
called `PI_DENYLIST` (same format). Only the person can set it, from their own list.

The way to do both is `bash scripts/private-words.sh`, which the person runs **in a terminal of
their own**: it explains what to list, takes as many words as they like, refuses ones that would
break the check (too short, part of the repository's address, already published), tests the list
against everything published, and sets the secret. Do not run it for them and do not have them
run it through your shell (a `!` command included): what they type would land in the
conversation. Never run `gh secret set PI_DENYLIST` for them without being asked, and never print
the list. A word that is part of the repository's own address (the owner's login) will
match on every link to the repository, so it does not belong in either list.

## 4. What the check cannot see

Check these by reading them yourself:

- **Pictures.** Open every new or changed image. No window titles, tab names, file paths, user
  names, real cities, avatars or desktop notifications. Take screenshots in a clean browser
  profile against made-up progress, and use a city nobody here lives in (Reykjavik, Wellington).
- **Text that goes to GitHub but not through git**: issue text, comments, review replies and
  release notes. The hook reads a `gh` command before it runs and CI reads a pull request's
  title, branch name and description, but text typed into github.com is checked by nobody. Read
  it for the same things before sending.
- **Logs and command output** pasted into a file or a pull request: they carry paths and host names.
- **Generated files**: source maps, build output and lock files can embed absolute paths.

## 5. When the check finds something

| It found | Do this |
|---|---|
| A real e-mail on a commit you have not pushed | Fix the identity (step 1), then `git rebase -r <base> --exec "git commit --amend --reset-author --no-edit"` |
| Something in a file | Replace it with a stand-in: `~` or `$HOME`, `you@example.com`, a made-up city |
| A secret | Take it out, and tell the person it must be revoked: assume it is compromised the moment it was written to disk in a repository |
| A false alarm | Say so to the person and in the pull request. Do not edit the check, add an exception or skip the hook to get past it |

## 6. When it has already been pushed

Stop and tell the person straight away, saying what kind of thing it is and where, without
repeating the value. Do not try to hide it with a new commit, and do not rewrite or force-push
shared history on your own: that is their decision, and it is not a complete fix either (the old
commits stay reachable on GitHub until support purges them or the repository is recreated).

## Rules for your own messages

Never repeat a personal value in your reply, in a commit message or in a pull request, not even to
explain what you removed. Say "the work e-mail address on 12 commits", not the address.
