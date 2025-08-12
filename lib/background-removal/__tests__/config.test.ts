/**
 * Tests for configuration management
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { ConfigManager, loadEnvironmentConfig, DEFAULT_CONFIG } from '../config'

// Mock environment variables
const mockEnv = {
  NEXT_PUBLIC_REMOVEBG_API_KEY: 'test-removebg-key',
  NEXT_PUBLIC_CLIPDROP_API_KEY: 'test-clipdrop-key',
  NODE_ENV: 'test',
}

describe('loadEnvironmentConfig', () => {
  beforeEach(() => {
    // Mock process.env
    Object.assign(process.env, mockEnv)
  })

  afterEach(() => {
    // Clean up environment
    Object.keys(mockEnv).forEach(key => {
      delete process.env[key]
    })
  })

  it('should load environment configuration correctly', () => {
    const config = loadEnvironmentConfig()

    expect(config).toEqual({
      removebgApiKey: 'test-removebg-key',
      clipdropApiKey: 'test-clipdrop-key',
      nodeEnv: 'test',
      isDevelopment: false,
      isProduction: false,
    })
  })

  it('should handle missing environment variables', () => {
    delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
    delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

    const config = loadEnvironmentConfig()

    expect(config.removebgApiKey).toBeUndefined()
    expect(config.clipdropApiKey).toBeUndefined()
  })

  it('should detect development environment', () => {
    process.env.NODE_ENV = 'development'

    const config = loadEnvironmentConfig()

    expect(config.isDevelopment).toBe(true)
    expect(config.isProduction).toBe(false)
  })

  it('should detect production environment', () => {
    process.env.NODE_ENV = 'production'

    const config = loadEnvironmentConfig()

    expect(config.isDevelopment).toBe(false)
    expect(config.isProduction).toBe(true)
  })
})

describe('ConfigManager', () => {
  beforeEach(() => {
    Object.assign(process.env, mockEnv)
  })

  afterEach(() => {
    Object.keys(mockEnv).forEach(key => {
      delete process.env[key]
    })
  })

  describe('constructor', () => {
    it('should initialize with default configuration', () => {
      const manager = new ConfigManager()
      const config = manager.getConfig()

      expect(config.primaryService).toBe('removebg')
      expect(config.fallbackService).toBe('clipdrop')
      expect(config.apiKeys.removebg).toBe('test-removebg-key')
      expect(config.apiKeys.clipdrop).toBe('test-clipdrop-key')
    })

    it('should merge custom configuration', () => {
      const manager = new ConfigManager({
        primaryService: 'clipdrop',
        timeout: 60000,
      })
      const config = manager.getConfig()

      expect(config.primaryService).toBe('clipdrop')
      expect(config.timeout).toBe(60000)
      expect(config.fallbackService).toBe('clipdrop') // from default
    })

    it('should prioritize environment variables over custom config', () => {
      const manager = new ConfigManager({
        apiKeys: {
          removebg: 'custom-key',
        },
      })
      const config = manager.getConfig()

      expect(config.apiKeys.removebg).toBe('test-removebg-key') // from env
    })
  })

  describe('getServiceConfig', () => {
    it('should return service configuration for removebg', () => {
      const manager = new ConfigManager()
      const serviceConfig = manager.getServiceConfig('removebg')

      expect(serviceConfig).toEqual({
        apiKey: 'test-removebg-key',
        baseUrl: 'https://api.remove.bg/v1.0/removebg',
        timeout: 30000,
        maxRetries: 3,
      })
    })

    it('should return service configuration for clipdrop', () => {
      const manager = new ConfigManager()
      const serviceConfig = manager.getServiceConfig('clipdrop')

      expect(serviceConfig).toEqual({
        apiKey: 'test-clipdrop-key',
        baseUrl: 'https://clipdrop-api.co/remove-background/v1',
        timeout: 30000,
        maxRetries: 3,
      })
    })

    it('should throw error for missing API key', () => {
      delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
      const manager = new ConfigManager()

      expect(() => manager.getServiceConfig('removebg')).toThrow(
        'API key not configured for service: removebg'
      )
    })
  })

  describe('validateConfig', () => {
    it('should validate valid configuration', () => {
      const manager = new ConfigManager()
      const validation = manager.validateConfig()

      expect(validation.isValid).toBe(true)
      expect(validation.errors).toHaveLength(0)
    })

    it('should detect missing API keys', () => {
      delete process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
      delete process.env.NEXT_PUBLIC_CLIPDROP_API_KEY
      const manager = new ConfigManager()
      const validation = manager.validateConfig()

      expect(validation.isValid).toBe(false)
      expect(validation.errors).toContain('At least one API key must be configured')
    })

    it('should validate file size limits', () => {
      const manager = new ConfigManager({ maxFileSize: -1 })
      const validation = manager.validateConfig()

      expect(validation.isValid).toBe(false)
      expect(validation.errors).toContain('Max file size must be greater than 0')
    })

    it('should validate timeout', () => {
      const manager = new ConfigManager({ timeout: 0 })
      const validation = manager.validateConfig()

      expect(validation.isValid).toBe(false)
      expect(validation.errors).toContain('Timeout must be greater than 0')
    })

    it('should validate supported formats', () => {
      const manager = new ConfigManager({ supportedFormats: [] })
      const validation = manager.validateConfig()

      expect(validation.isValid).toBe(false)
      expect(validation.errors).toContain('At least one supported format must be specified')
    })

    it('should generate warnings for edge cases', () => {
      const manager = new ConfigManager({
        maxFileSize: 100 * 1024 * 1024, // 100MB
        timeout: 5000, // 5 seconds
        retryAttempts: 10,
      })
      const validation = manager.validateConfig()

      expect(validation.warnings).toContain('Max file size is very large (>50MB), this may cause performance issues')
      expect(validation.warnings).toContain('Timeout is very short (<10s), this may cause frequent failures')
      expect(validation.warnings).toContain('High retry attempts (>5) may cause long delays for users')
    })

    it('should warn about same primary and fallback services', () => {
      const manager = new ConfigManager({
        primaryService: 'removebg',
        fallbackService: 'removebg',
      })
      const validation = manager.validateConfig()

      expect(validation.warnings).toContain('Primary and fallback services are the same')
    })
  })

  describe('checkServiceAvailability', () => {
    it('should check service availability', async () => {
      // Mock fetch with a slight delay to ensure responseTime > 0
      global.fetch = vi.fn().mockImplementation(() => 
        new Promise(resolve => 
          setTimeout(() => resolve({
            ok: true,
            status: 200,
            statusText: 'OK',
          }), 1)
        )
      )

      const manager = new ConfigManager()
      const status = await manager.checkServiceAvailability('removebg')

      expect(status.serviceName).toBe('removebg')
      expect(status.isAvailable).toBe(true)
      expect(status.responseTime).toBeGreaterThanOrEqual(0)
      expect(fetch).toHaveBeenCalledWith(
        'https://api.remove.bg/v1.0/removebg',
        expect.objectContaining({
          method: 'HEAD',
          headers: {
            'X-Api-Key': 'test-removebg-key',
          },
        })
      )
    })

    it('should handle service errors', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      })

      const manager = new ConfigManager()
      const status = await manager.checkServiceAvailability('removebg')

      expect(status.isAvailable).toBe(false)
      expect(status.error).toBe('Service returned 500: Internal Server Error')
    })

    it('should handle network errors', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

      const manager = new ConfigManager()
      const status = await manager.checkServiceAvailability('removebg')

      expect(status.isAvailable).toBe(false)
      expect(status.error).toBe('Network error')
    })
  })

  describe('performStartupChecks', () => {
    it('should perform comprehensive startup validation', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
      })

      const manager = new ConfigManager()
      const result = await manager.performStartupChecks()

      expect(result.configValid).toBe(true)
      expect(result.servicesAvailable).toHaveLength(2) // removebg and clipdrop
      expect(result.errors).toHaveLength(0)
    })

    it('should handle service check failures', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

      const manager = new ConfigManager()
      const result = await manager.performStartupChecks()

      expect(result.configValid).toBe(true)
      // Service availability checks don't add to errors array, they return status objects
      // Check that services are marked as unavailable
      expect(result.servicesAvailable.length).toBeGreaterThan(0)
      expect(result.servicesAvailable.every(s => !s.isAvailable)).toBe(true)
    })
  })
})