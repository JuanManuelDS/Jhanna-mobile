# What a review of this repository also checks

Read the description of the pull request first (`gh pr view`). The project rules are in `.claude/CLAUDE.md` and apply to every file.

- **Outside the aim:** report each change that doesn't serve the "Aim" of the description, or that "Not in scope" rules out. Start the finding with "Outside the aim:". Tests, texts and documentation that a change needs do serve it.
- **Saved data:** losing or overwriting anything the user saved is always important. Follow every path that writes sessions, their ratings and logs, or timers: a screen left open underneath another, the two history copies disagreeing, a write that fails, the app closing halfway. Check that "Risk to saved data" in the description is true.
- **Texts:** each one must exist in English and Spanish, and say the same in both.

End with one short paragraph in plain words, for someone who doesn't read code: whether it is safe to merge, and what to fix first if not.
