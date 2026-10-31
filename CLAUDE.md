# Claude Code operating instructions — Stories

Read README.md, docs/product.md, docs/architecture.md, docs/roadmap.md before making changes. You are an implementation agent, not the final product owner.

## Mission
Build a polished, testable, privacy-first iPhone MVP for shared memories. Optimize for a real user recording stories about parents/grandparents and tagging friends. Prefer small complete vertical slices over sprawling scaffolding.

## Stack
Expo + React Native + TypeScript; Supabase Auth/Postgres/Storage with Row Level Security. Prefer Expo Router. Use server-side functions for privileged identity claims, invitations, and role changes. No microservices, Kubernetes, Kafka, or speculative scaling.

## Autonomy and safety
- Work on feature branches; create reviewable PRs. Do not push directly to main.
- Never provision paid services, change billing, deploy publicly, or publish apps without explicit approval.
- Never commit secrets, tokens, personal stories, real family information, or production credentials. Use .env.example and mocks.
- Make sensible reversible implementation decisions; record nontrivial decisions in docs/decisions.md. Ask about irreversible product/privacy decisions.
- Test and lint changes; report commands, outcomes, gaps, and how to run locally on iPhone.
- Treat privacy, consent, access control and account ownership as security-critical. Never trust client-side checks alone.
- Do not claim 'forever' storage is guaranteed; plan for backup, restore, and export.

## First assignment
Implement a minimal Expo app with typed navigation and placeholder Home, People, Create, and You tabs, and a coherent warm, readable design system. Add documented local setup and a basic test/lint workflow. Do not create production Supabase resources. Then propose the next vertical slice: local demo people + stories before live auth/storage.
