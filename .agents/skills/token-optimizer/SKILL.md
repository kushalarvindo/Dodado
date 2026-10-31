---
name: Token Optimizer
description: Keeps context window usage minimal using targeted line reads, surgical diffs, and concise outputs.
---
# Instructions
- Never read entire large files if you only need a section; use grep/search first, then read specific line ranges.
- Do not output full-file rewrites. Apply surgical inline diffs only.
- Keep chat explanations under 4 sentences. Put 95% of your token budget into the actual code fix.
- Never load lockfiles, build artifacts, or SVG paths into context.
