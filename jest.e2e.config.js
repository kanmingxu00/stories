// User-story end-to-end suite (docs/user-stories.md). Runs against the
// isolated e2e Supabase stack: `npm run e2e:db` first, then `npm run test:e2e`.
// One worker: every file signs up its own users, and local Supabase Auth
// allows 30 sign-ins per 5 minutes per IP (see tests/e2e/support/stack.ts).
module.exports = {
  preset: 'jest-expo/node',
  testMatch: ['<rootDir>/tests/e2e/**/*.e2e.ts'],
  testTimeout: 30000,
  maxWorkers: 1,
};
