export default {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  transform: {},
  testTimeout: 60000,
  setupFiles: ['./tests/env.js'],
};
