import { defineConfig } from 'vitest/config'

// Each test starts programs of its own, so only four run at a time.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], maxConcurrency: 4, testTimeout: 60_000 } })
