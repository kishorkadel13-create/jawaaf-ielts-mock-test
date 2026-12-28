# Jawaaf IELTS Lab Agent Instructions

Before implementing any task in this repository, read `PROJECT_CONTEXT.md` first and use it as the source of truth for product rules, stack, modules, and design direction.

## Required Pre-Flight

- Read `PROJECT_CONTEXT.md` before making code changes.
- Check current git status before editing.
- Preserve existing user changes and avoid unrelated refactors.
- Follow the established Jawaaf IELTS Lab design system and business rules.

## Database Data Protection

- Never delete data from Supabase or any other real database unless the user explicitly instructs you to delete that data.
- This applies to testing, mock-data cleanup, migrations, debugging, and routine maintenance. Do not assume that a record is safe to delete because it appears to be test or mock data.
- Use isolated mocks or local test fixtures for tests. Never run cleanup code against a real database.
- If a task genuinely requires deleting database data, ask the user for an explicit instruction identifying what to delete before doing it.

## Implementation Notes

- Use functional React components with TypeScript.
- Prefer Tailwind utility classes over custom CSS.
- Keep changes scoped to the requested task.
- Do not change business logic unless the task explicitly asks for it.
