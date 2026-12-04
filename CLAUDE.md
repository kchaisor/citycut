@AGENTS.md

## Claude Code

- Never merge without Kelvin's explicit go.
- `gh pr merge` needs GraphQL, which cloud sessions block. Merge with `gh api -X PUT repos/kchaisor/citycut/pulls/<n>/merge -f merge_method=squash`. Mark a draft ready with `gh api -X POST repos/kchaisor/citycut/pulls/<n>/ccr/ready_for_review`.
- One tool, Cursor or Claude Code, works on a branch at a time. Do not commit, push, or switch branches in a checkout another agent is using.
- On handoff, fill in `.github/HANDOFF.md` in the PR description.
- Never print, log, or commit secrets or tokens.
