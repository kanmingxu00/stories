// Full-stack tests against the local Supabase (`npx supabase start` first).
module.exports = {
  preset: 'jest-expo/node',
  testMatch: ['<rootDir>/tests/integration/**/*.itest.ts'],
  testTimeout: 30000,
};
