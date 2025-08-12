/**
 * Tests for startup validation and initialization
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { 
  initializeBackgroundRemoval, 
  validateDevelopmentSetup, 
  quickHealthCheck 
} from '../startup'
import { ConfigManager } from '../config'

// Mock environment variables
const mockEnv = {
  NEXT_PUBLIC_REMOVEBG_API_KEY: 'test-removebg-key',
  NEXT_PUBLIC_CLIPDROP_API_KEY: 'test-clipdrop-key',
  NODE_ENV: 'test',
}

describe('initializeBackgroundRemoval', () => {
  beforeEach(() => {
    Object.assign(process.env, mockEnv)
    
    // Mock fetch for service availability checks
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
    })
  })

  afterEach(() => {
    Object.keys(mockEnv).forEach(key => {
      delete process.env[key]
    })
    vi.restoreAllMocks()
  })

  it('should initialize successfully with valid configuration', async () => {
    const result = await initializeBackgroundRemoval()

    expect(result.success).toBe(true)
    expect(result.configManager).toBeInstanceOf(ConfigManager)
    expect(result.serviceManager).toBeDefined()
    expect(result.validation.isValid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should skip service checks when requested', async () => {
    const result = await initializeBackgroundRemoval({
      skipServiceCheck: true
    })

    expect(result.success).toBe(true)
    expect(result.serviceStatuses).toHaveLength(0)
  })

  it('should handle configuration validation errors', async () => {
    delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
    delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

    const result = await initializeBackgroundRemoval()

    expect(result.success).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
    expect(result.serviceManager).toBeUndefined()
  })

  it('should handle service unavailability', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    })

    const result = await initializeBackgroundRemoval()

    expect(result.success).toBe(false)
    expect(result.errors).toContain('No background removal services are currently available')
  })

  it('should throw error when throwOnError is true', async () => {
    delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
    delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

    await expect(
      initializeBackgroundRemoval({ throwOnError: true })
    ).rejects.toThrow('Background removal initialization failed')
  })

  it('should respect log level setting', async () => {
    const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {})

    await initializeBackgroundRemoval({ logLevel: 'silent' })

    expect(consoleSpy).not.toHaveBeenCalled()

    consoleSpy.mockRestore()
  })

  it('should handle service manager initialization failure', async () => {
    // Test with invalid configuration that would cause service manager to fail
    delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
    delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

    const result = await initializeBackgroundRemoval()

    expect(result.success).toBe(false)
    expect(result.serviceManager).toBeUndefined()
  })
})

describe('validateDevelopmentSetup', () => {
  beforeEach(() => {
    Object.assign(process.env, mockEnv)
  })

  afterEach(() => {
    Object.keys(mockEnv).forEach(key => {
      delete process.env[key]
    })
  })

  it('should validate correct development setup', () => {
    const result = validateDevelopmentSetup()

    expect(result.isValid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should detect missing API keys', () => {
    delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
    delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

    const result = validateDevelopmentSetup()

    expect(result.isValid).toBe(false)
    expect(result.errors).toContain('No API keys found. Set NEXT_PUBLIC_REMOVEBG_API_KEY or NEXT_PUBLIC_CLIPDROP_API_KEY')
    expect(result.recommendations).toContain('Get a free API key from https://www.remove.bg/api')
  })

  it('should detect placeholder API keys', () => {
    process.env.NEXT_PUBLIC_REMOVEBG_API_KEY = 'your_removebg_api_key_here'
    process.env.NEXT_PUBLIC_CLIPDROP_API_KEY = 'your_clipdrop_api_key_here'

    const result = validateDevelopmentSetup()

    expect(result.warnings).toContain('Remove.bg API key appears to be the placeholder value')
    expect(result.warnings).toContain('Clipdrop API key appears to be the placeholder value')
    expect(result.recommendations).toContain('Replace the placeholder API key with your actual Remove.bg API key')
    expect(result.recommendations).toContain('Replace the placeholder API key with your actual Clipdrop API key')
  })

  it('should warn about non-development NODE_ENV', () => {
    process.env.NODE_ENV = 'production'

    const result = validateDevelopmentSetup()

    expect(result.warnings).toContain("NODE_ENV is production, expected 'development' for development setup")
  })

  it('should provide recommendations for setup', () => {
    delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
    delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

    const result = validateDevelopmentSetup()

    expect(result.recommendations).toContain('Create a .env.local file with your API keys for local development')
  })
})

describe('quickHealthCheck', () => {
  beforeEach(() => {
    Object.assign(process.env, mockEnv)
  })

  afterEach(() => {
    Object.keys(mockEnv).forEach(key => {
      delete process.env[key]
    })
    vi.restoreAllMocks()
  })

  it('should perform quick health check successfully', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
    })

    const result = await quickHealthCheck()

    expect(result.healthy).toBe(true)
    expect(result.services).toHaveLength(2)
    expect(result.services[0]).toEqual({
      name: 'removebg',
      available: true,
      responseTime: expect.any(Number),
    })
    expect(result.timestamp).toBeInstanceOf(Date)
  })

  it('should handle service failures', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

    const result = await quickHealthCheck()

    expect(result.healthy).toBe(false)
    expect(result.services.every(s => !s.available)).toBe(true)
  })

  it('should handle mixed service availability', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
      })
      .mockRejectedValueOnce(new Error('Service unavailable'))

    const result = await quickHealthCheck()

    expect(result.healthy).toBe(true) // At least one service is available
    expect(result.services.some(s => s.available)).toBe(true)
    expect(result.services.some(s => !s.available)).toBe(true)
  })

  it('should only check configured services', async () => {
    delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
    })

    const result = await quickHealthCheck()

    expect(result.services).toHaveLength(1)
    expect(result.services[0].name).toBe('removebg')
  })
})