---
name: pi-check
description: "Check that nothing personal is about to be published from this public repository: a real e-mail address on a commit, a name, employer, city, user name, machine path or secret in a file, a commit message, a pull request or a screenshot. Use before every commit, push, pull request, issue or picture, when someone says 'check for PI', 'is this safe to push', 'did I leak anything', 'set up my no-reply e-mail', or when scripts/check-pi.mjs or the CI step 'Nothing personal in this change' reports something."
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

It finds real e-mail addresses (on commits and in text), home folders with a user name in them,
pasted tokens, and the words in `.pi-denylist`. It prints where, and a masked hint, never the
value itself, so its output is safe to quote.

A Claude Code hook (`.claude/settings.json`) runs it before any `git commit` or `git push` and
blocks the command when it finds something. `git config core.hooksPath .githooks` gives the same
protection outside Claude Code. CI runs it on every pull request.

## 3. The person's own word list

The check cannot know someone's name or employer. Offer, once, to create `.pi-denylist` at the top
of the repository: one word or phrase a line, whatever the person never wants published (their
name, employer, clients, city, user name). Git ignores the file. Ask them for the words; do not
fill it in from what you happen to know about them, and never copy its contents anywhere else.

## 4. What the check cannot see

Check these by reading them yourself:

- **Pictures.** Open every new or changed image. No window titles, tab names, file paths, user
  names, real cities, avatars or desktop notifications. Take screenshots in a clean browser
  profile against made-up progress, and use a city nobody here lives in (Reykjavik, Wellington).
- **Text that goes to GitHub but not through git**: pull request titles and bodies, issue text,
  comments, branch names, release notes. Read them for the same things before sending.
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
