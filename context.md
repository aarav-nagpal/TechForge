# TechForge — Project Context for Claude Code

## What this is
TechForge is a project submission for college (category: AI Study Tools / Campus Productivity). It lets an IT student "live a career for a week before they choose it": pick an engineering role, see its real current tech stack, complete one adaptive daily task in that stack, and unlock a 3-tier project ladder as proof of readiness.

**One-line pitch:** Before committing to a career, live one week of it — pick a role, get its current tech stack, a real daily task, and a project ladder that proves you're ready.

## Problem it solves
Students pick engineering roles (Data Science, AI Engineering, Frontend, Backend, DevOps, etc.) without knowing what the day-to-day work actually involves or what skills are currently in demand. Existing tools either:
- describe a role statically (career blogs, YouTube — generic, outdated), or
- simulate it superficially (one-off scenario, no follow-through, no artifact at the end).

Neither leaves the student with something actionable to build. TechForge closes the loop: **know what to learn → know what to do today → know what to build to prove it.**

## Target user (primary persona)
Aarav Mehta, 20, third-year CS undergrad. Comfortable with basic programming, unsure whether to pursue AI/ML, Frontend, or Backend. Wants real tech stacks for 2-3 candidate roles, hands-on proof of fit, and a project he can put on a resume/GitHub.

Secondary: career-switchers, college placement cells, bootcamp students choosing a specialization.

## MVP feature list (build these first, in this order)
1. **Role Selection** — curated list of roles (start with 2 fully fleshed out for the demo, e.g. AI Engineer and Frontend Developer; Data Scientist and Backend Developer as stretch).
2. **Live Trending Tech Stack** — per-role display of current tools/frameworks/languages. Should read as sourced from real job-market signals, not a hardcoded static list — even if the underlying data is curated/seeded for the demo, the presentation and framing must feel "live."
3. **Daily Task Engine** — one concrete, role-realistic task per day. Must be **adaptive**: each day's task/difficulty responds to the previous day's completion or performance. This is the core technical differentiator — do not let it degrade into a static 7-item checklist.
4. **3-Tier Project Ladder** — Basic → Intermediate → Advanced project ideas per role, revealed progressively as daily tasks are completed, not all shown upfront.
5. **Progress Tracking** — visual tracker of days completed / tasks passed / readiness for next project tier.

## Nice-to-have (only after MVP is solid and demoable)
- Role Comparison View (side-by-side stacks/tasks across roles)
- Mentor/Community feedback on submitted task outputs
- Resume/GitHub export auto-generated from completed tasks/projects
- Multi-week (30-day) specialization tracks

## User journey (this is the demo script — build to support this flow end-to-end)
1. Discover → browse roles with one-line descriptions
2. Select a Role → e.g. AI Engineer
3. See the Stack → live trending tech stack for that role
4. Day 1 Task → first task framed as real on-the-job work
5. Adaptive Loop (Days 2-7) → task adjusts based on prior performance; visible track record builds
6. Ladder Unlocks → Basic → Intermediate → Advanced project ideas unlock in sequence
7. Decision + Next Step → 7-day progress dashboard, confidence in role choice, user starts the unlocked project

**Demo constraint: the full Day 1 → Day 7 cycle for one role must be walkable live in under 5 minutes.** Design the UI and seed data with this in mind — e.g. a "fast-forward day" or admin control to jump between days without waiting on real time may be necessary for the demo, even if the real product runs on actual daily cadence.

## Design direction
- Dashboard/onboarding-style UI. **Explicitly not a plain to-do list app.** Should feel like a role simulation / career console, not a task tracker.
- Progress and the project ladder unlocking should feel earned and a little game-like (unlock animations, visible tiers) without becoming gimmicky.
- Copy/voice matters — this product has a "Storyteller" role on the team for a reason. Task descriptions and stack framing should read like real job briefs, not generic lesson text.

## Success criteria for the build
- Live walkthrough of one full Day 1 → Day 7 cycle in under 5 minutes.
- At least 2 roles fully configured with real, current tech stacks and task sets.
- Visibly different task difficulty/content between at least two consecutive days (proves adaptivity to judges).

## Team roles (for reference — not build tasks themselves)
- **Builder** — core logic, adaptive daily-task engine
- **Designer** — dashboard/onboarding UI
- **Storyteller** — pitch narrative, in-app copy/voice
- **Domain Expert** — research on real tech stacks per role, data accuracy validation

## Build notes / constraints for Claude Code
- Built using Claude Code — prioritize a working, demoable end-to-end slice over broad but shallow feature coverage.
- The adaptive daily-task engine is the single most important piece to get right — it's the technical differentiator and what judges will scrutinize most.
- Tech stack "live-ness" can be simulated with well-curated seed data for the hackathon; don't burn build time on a real job-postings scraper unless time allows after the MVP loop works.
- Keep role data (stack, tasks, project ladder) in a structured, easy-to-extend format (e.g. JSON/config per role) so adding a third or fourth role is fast, since judges may ask to see more than one role.
- Favor a single cohesive demo path over configurability — hardcode sensible defaults, avoid unnecessary settings/menus.
