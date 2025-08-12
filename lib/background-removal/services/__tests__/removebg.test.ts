/**
 * Unit tests for RemoveBgService
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { RemoveBgService } from '../removebg'
import {
  ValidationError,
  ServiceError,
  TimeoutError,
  RateLimitError,
  ConfigurationError,
} from '../../errors'
import { configManager } from '../../config'

// Mock the config manager
vi.mock('../../config', () => ({
  configManager: {
    getServiceConfig: vi.fn(),
    getConfig: vi.fn(),
  },
}))

describe('RemoveBgService', () => {
  let service: RemoveBgService
  let mockFetch: ReturnType<typeof vi.fn>
  let mockFile: File

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks()
    
    // Mock fetch
    mockFetch = vi.fn()
    global.fetch = mockFetch
    
    // Mock config manager
    vi.mocked(configManager.getServiceConfig).mockReturnValue({
      apiKey: 'test-api-key',
      baseUrl: 'https://api.remove.bg/v1.0/removebg',
      timeout: 30000,
      maxRetries: 3,
    })
    
    vi.mocked(configManager.getConfig).mockReturnValue({
      primaryService: 'removebg',
      apiKeys: { removebg: 'test-api-key' },
      maxFileSize: 12 * 1024 * 1024,
      supportedFormats: ['image/jpeg', 'image/png', 'image/webp'],
      timeout: 30000,
      retryAttempts: 3,
    })
    
    // Create mock file
    mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
    Object.defineProperty(mockFile, 'size', { value: 1024 * 1024 }) // 1MB
    
    service = new RemoveBgService()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('constructor', () => {
    it('should initialize successfully with valid config', () => {
      expect(service).toBeInstanceOf(RemoveBgService)
      expect(configManager.getServiceConfig).toHaveBeenCalledWith('removebg')
    })

    it('should throw ConfigurationError when config is invalid', () => {
      vi.mocked(configManager.getServiceConfig).mockImplementation(() => {
        throw new Error('API key not configured')
      })
      
      expect(() => new RemoveBgService()).toThrow()
    })
  })

  describe('isAvailable', () => {
    it('should return true when API key is configured', () => {
      expect(service.isAvailable()).toBe(true)
    })

    it('should return false when API key is empty', () => {
      vi.mocked(configManager.getServiceConfig).mockReturnValue({
        apiKey: '',
        baseUrl: 'https://api.remove.bg/v1.0/removebg',
        timeout: 30000,
        maxRetries: 3,
      })
      
      service = new RemoveBgService()
      expect(service.isAvailable()).toBe(false)
    })

    it('should return false when config throws error', () => {
      vi.mocked(configManager.getServiceConfig).mockImplementation(() => {
        throw new Error('Config error')
      })
      
      expect(() => new RemoveBgService()).toThrow()
    })
  })

  describe('getServiceName', () => {
    it('should return correct service name', () => {
      expect(service.getServiceName()).toBe('Remove.bg')
    })
  })

  describe('removeBackground', () => {
    it('should successfully process image', async () => {
      const mockBlob = new Blob(['processed-image'], { type: 'image/png' })
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(mockBlob),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(result.processedImageUrl).toBe('mock-blob-url')
      expect(typeof result.processingTime).toBe('number')
      expect(result.error).toBeUndefined()
    })

    it('should validate file size', async () => {
      const largeFile = new File(['test'], 'large.jpg', { type: 'image/jpeg' })
      Object.defineProperty(largeFile, 'size', { value: 20 * 1024 * 1024 }) // 20MB

      const result = await service.removeBackground(largeFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('too large')
      expect(mockFetch).not.toHaveBeenCalled()
    })

    it('should validate file format', async () => {
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' })

      const result = await service.removeBackground(invalidFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('valid image file')
      expect(mockFetch).not.toHaveBeenCalled()
    })

    it('should handle API timeout', async () => {
      mockFetch.mockImplementation(() => 
        new Promise((_, reject) => {
          const error = new Error('AbortError')
          error.name = 'AbortError'
          reject(error)
        })
      )

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('timed out')
    }, 10000)

    it('should handle 401 unauthorized error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Invalid API key' }]
        }),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('API key')
    })

    it('should handle 429 rate limit error', async () => {
      // Mock the sleep function to avoid actual delays
      const sleepSpy = vi.spyOn(service as any, 'sleep').mockResolvedValue(undefined)
      
      mockFetch.mockResolvedValue({
        ok: false,
        status: 429,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Rate limit exceeded' }]
        }),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Rate limit')
      
      sleepSpy.mockRestore()
    }, 10000)

    it('should handle 500 server error with retry', async () => {
      // Mock the sleep function to avoid actual delays
      const sleepSpy = vi.spyOn(service as any, 'sleep').mockResolvedValue(undefined)
      
      // First call fails, second succeeds
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          headers: new Map([['content-type', 'text/plain']]),
          text: () => Promise.resolve('Internal server error'),
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' })),
        })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(mockFetch).toHaveBeenCalledTimes(2)
      expect(sleepSpy).toHaveBeenCalled()
      
      sleepSpy.mockRestore()
    }, 10000)

    it('should fail after max retries', async () => {
      // Mock the sleep function to avoid actual delays
      const sleepSpy = vi.spyOn(service as any, 'sleep').mockResolvedValue(undefined)
      
      // All calls fail
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        headers: new Map([['content-type', 'text/plain']]),
        text: () => Promise.resolve('Internal server error'),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('temporarily unavailable')
      expect(mockFetch).toHaveBeenCalledTimes(4) // Initial + 3 retries
      
      sleepSpy.mockRestore()
    }, 10000)

    it('should not retry non-retryable errors', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Invalid API key' }]
        }),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retries for 401
    })

    it('should handle network errors', async () => {
      // Mock the sleep function to avoid actual delays
      const sleepSpy = vi.spyOn(service as any, 'sleep').mockResolvedValue(undefined)
      
      mockFetch.mockRejectedValue(new Error('Network error'))

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Network error')
      
      sleepSpy.mockRestore()
    }, 10000)

    it('should handle malformed JSON response', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.reject(new Error('Invalid JSON')),
        text: () => Promise.resolve('Bad request'),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should send correct request format', async () => {
      const mockBlob = new Blob(['processed'], { type: 'image/png' })
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(mockBlob),
      })

      await service.removeBackground(mockFile)

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.remove.bg/v1.0/removebg',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'X-Api-Key': 'test-api-key',
          },
          body: expect.any(FormData),
          signal: expect.any(AbortSignal),
        })
      )

      // Verify FormData contents
      const call = mockFetch.mock.calls[0]
      const formData = call[1].body as FormData
      expect(formData.get('image_file')).toBe(mockFile)
      expect(formData.get('size')).toBe('auto')
    })
  })

  describe('error scenarios', () => {
    it('should handle unsupported image format', async () => {
      const unsupportedFile = new File(['test'], 'test.gif', { type: 'image/gif' })

      const result = await service.removeBackground(unsupportedFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('valid image file')
    })

    it('should handle file that is not an image', async () => {
      const nonImageFile = new File(['test'], 'test.pdf', { type: 'application/pdf' })

      const result = await service.removeBackground(nonImageFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('valid image file')
    })

    it('should handle 402 payment required error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 402,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Insufficient credits' }]
        }),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('credits')
    })

    it('should handle 403 forbidden error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 403,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Access forbidden' }]
        }),
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('permissions')
    })
  })
})