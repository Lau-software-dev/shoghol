import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'

// A test that swaps fetch for the fake API (test/fakeApi.js) gets the real one back afterwards.
afterEach(() => vi.unstubAllGlobals())
