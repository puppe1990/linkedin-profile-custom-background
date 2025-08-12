import { vi } from 'vitest'
import '@testing-library/jest-dom'

// Mock environment variables for testing
process.env.NEXT_PUBLIC_REMOVEBG_API_KEY = 'test-api-key'

// Mock fetch globally
global.fetch = vi.fn()

// Mock URL.createObjectURL
global.URL.createObjectURL = vi.fn(() => 'mock-blob-url')
global.URL.revokeObjectURL = vi.fn()

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}