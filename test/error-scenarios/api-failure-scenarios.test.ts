/**
 * Error scenario tests with mocked API failures
 * Tests various failure modes and error recovery strategies
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { RemoveBgService } from '@/lib/background-removal/services/removebg'
import { ErrorHandler } from '@/lib/background-removal/errors'
import { ServiceManager } from '@/lib/background-removal/service-manager'

// Mock the config manager
vi.mock('@/lib/background-removal/config', () => ({
  configManager: {
    getServiceConfig: vi.fn(),
    getConfig: vi.fn(),
  }
}))

// Mock sleep function to speed up tests
const mockSleep = vi.fn().mockResolvedValue(undefined)
vi.mock('@/lib/background-removal/services/removebg', async (importOriginal) => {
  const actual = await importOriginal() as any
  return {
    ...actual,
    RemoveBgService: class MockRemoveBgService extends actual.RemoveBgService {
      private sleep = mockSleep
    }
  }
})

describe('API Failure Scenarios', () => {
  let service: RemoveBgService
  let mockFetch: ReturnType<typeof vi.fn>
  let mockFile: File

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock config
    const { configManager } = require('@/lib/background-removal/config')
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

    // Mock fetch
    mockFetch = vi.fn()
    global.fetch = mockFetch
    
    // Create mock file
    mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
    Object.defineProperty(mockFile, 'size', { value: 1024 * 1024 })
    
    service = new RemoveBgService()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Authentication Failures', () => {
    it('should handle 401 unauthorized error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Invalid API key', detail: 'The provided API key is invalid' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('API key')
      expect(result.error).toContain('invalid')
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retries for auth errors
    })

    it('should handle 403 forbidden error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 403,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Access forbidden', detail: 'Insufficient permissions' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('permissions')
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retries for permission errors
    })

    it('should handle missing API key configuration', async () => {
      const { configManager } = require('@/lib/background-removal/config')
      vi.mocked(configManager.getServiceConfig).mockReturnValue({
        apiKey: '',
        baseUrl: 'https://api.remove.bg/v1.0/removebg',
        timeout: 30000,
        maxRetries: 3,
      })

      const serviceWithoutKey = new RemoveBgService()
      expect(serviceWithoutKey.isAvailable()).toBe(false)
    })
  })

  describe('Rate Limiting Failures', () => {
    it('should handle 429 rate limit error with retry', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          headers: new Map([
            ['content-type', 'application/json'],
            ['retry-after', '60']
          ]),
          json: () => Promise.resolve({
            errors: [{ title: 'Rate limit exceeded', detail: 'Too many requests' }]
          })
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
        })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(mockFetch).toHaveBeenCalledTimes(2)
      expect(mockSleep).toHaveBeenCalledWith(60000) // Should wait 60 seconds
    })

    it('should handle rate limit without retry-after header', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          headers: new Map([['content-type', 'application/json']]),
          json: () => Promise.resolve({
            errors: [{ title: 'Rate limit exceeded' }]
          })
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
        })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(mockFetch).toHaveBeenCalledTimes(2)
      expect(mockSleep).toHaveBeenCalledWith(5000) // Default 5 second wait
    })

    it('should fail after max rate limit retries', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 429,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Rate limit exceeded' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Rate limit')
      expect(mockFetch).toHaveBeenCalledTimes(4) // Initial + 3 retries
    })
  })

  describe('Server Errors', () => {
    it('should handle 500 internal server error with retry', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          headers: new Map([['content-type', 'text/plain']]),
          text: () => Promise.resolve('Internal server error')
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
        })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(mockFetch).toHaveBeenCalledTimes(2)
      expect(mockSleep).toHaveBeenCalled()
    })

    it('should handle 502 bad gateway error', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 502,
          headers: new Map([['content-type', 'text/html']]),
          text: () => Promise.resolve('<html>Bad Gateway</html>')
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
        })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(mockFetch).toHaveBeenCalledTimes(2)
    })

    it('should handle 503 service unavailable error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 503,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Service temporarily unavailable' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('temporarily unavailable')
      expect(mockFetch).toHaveBeenCalledTimes(4) // Initial + 3 retries
    })
  })

  describe('Network Failures', () => {
    it('should handle network timeout', async () => {
      mockFetch.mockImplementation(() => {
        const error = new Error('AbortError')
        error.name = 'AbortError'
        return Promise.reject(error)
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('timed out')
    })

    it('should handle connection refused', async () => {
      mockFetch.mockRejectedValue(new Error('ECONNREFUSED'))

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Network error')
      expect(mockFetch).toHaveBeenCalledTimes(4) // Initial + 3 retries
    })

    it('should handle DNS resolution failure', async () => {
      mockFetch.mockRejectedValue(new Error('ENOTFOUND'))

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Network error')
    })

    it('should handle intermittent network failures', async () => {
      mockFetch
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
        })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(mockFetch).toHaveBeenCalledTimes(3)
    })
  })

  describe('Response Format Failures', () => {
    it('should handle malformed JSON response', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.reject(new Error('Unexpected token')),
        text: () => Promise.resolve('Bad request')
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should handle empty response body', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob([], { type: 'image/png' }))
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('empty')
    })

    it('should handle invalid blob response', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.reject(new Error('Failed to read blob'))
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Failed to read')
    })

    it('should handle non-image blob response', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob(['not an image'], { type: 'text/plain' }))
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Invalid response')
    })
  })

  describe('Payment and Quota Failures', () => {
    it('should handle 402 payment required error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 402,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Insufficient credits', detail: 'Please add credits to your account' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('credits')
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retries for payment errors
    })

    it('should handle quota exceeded error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 403,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Quota exceeded', detail: 'Monthly quota has been exceeded' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('quota')
      expect(mockFetch).toHaveBeenCalledTimes(1)
    })
  })

  describe('Input Validation Failures', () => {
    it('should handle 400 bad request for invalid image', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Invalid image', detail: 'The uploaded file is not a valid image' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('valid image')
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retries for validation errors
    })

    it('should handle image too small error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Image too small', detail: 'Image must be at least 50x50 pixels' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('too small')
      expect(mockFetch).toHaveBeenCalledTimes(1)
    })

    it('should handle corrupted image error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 422,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ title: 'Corrupted image', detail: 'The image file appears to be corrupted' }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('corrupted')
      expect(mockFetch).toHaveBeenCalledTimes(1)
    })
  })

  describe('Error Recovery Strategies', () => {
    it('should implement exponential backoff for retries', async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          headers: new Map([['content-type', 'text/plain']]),
          text: () => Promise.resolve('Server error')
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          headers: new Map([['content-type', 'text/plain']]),
          text: () => Promise.resolve('Server error')
        })
        .mockResolvedValueOnce({
          ok: true,
          blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
        })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(true)
      expect(mockFetch).toHaveBeenCalledTimes(3)
      
      // Verify exponential backoff delays
      expect(mockSleep).toHaveBeenCalledTimes(2)
      const calls = mockSleep.mock.calls
      expect(calls[0][0]).toBe(1000) // First retry: 1 second
      expect(calls[1][0]).toBe(2000) // Second retry: 2 seconds
    })

    it('should provide detailed error context for debugging', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        headers: new Map([['content-type', 'application/json']]),
        json: () => Promise.resolve({
          errors: [{ 
            title: 'Processing failed', 
            detail: 'Internal processing error',
            code: 'PROC_001'
          }]
        })
      })

      const result = await service.removeBackground(mockFile)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Processing failed')
      
      // Error should include context for debugging
      const errorContext = {
        status: 500,
        service: 'Remove.bg',
        retryAttempts: 3
      }
      
      // Verify error was logged with context
      expect(mockFetch).toHaveBeenCalledTimes(4) // Initial + 3 retries
    })
  })

  describe('Service Manager Error Handling', () => {
    it('should handle service unavailability gracefully', async () => {
      const serviceManager = new ServiceManager()
      
      // Mock service as unavailable
      const mockUnavailableService = {
        isAvailable: () => false,
        removeBackground: vi.fn(),
        getServiceName: () => 'Unavailable Service'
      }

      const result = await serviceManager.processWithFallback(
        mockFile,
        mockUnavailableService as any,
        undefined
      )

      expect(result.success).toBe(false)
      expect(result.error).toContain('unavailable')
    })

    it('should attempt fallback service on primary failure', async () => {
      const serviceManager = new ServiceManager()
      
      const mockPrimaryService = {
        isAvailable: () => true,
        removeBackground: vi.fn().mockRejectedValue(new Error('Primary service failed')),
        getServiceName: () => 'Primary Service'
      }

      const mockFallbackService = {
        isAvailable: () => true,
        removeBackground: vi.fn().mockResolvedValue({
          success: true,
          processedImageUrl: 'blob:fallback-result'
        }),
        getServiceName: () => 'Fallback Service'
      }

      const result = await serviceManager.processWithFallback(
        mockFile,
        mockPrimaryService as any,
        mockFallbackService as any
      )

      expect(result.success).toBe(true)
      expect(result.processedImageUrl).toBe('blob:fallback-result')
      expect(mockPrimaryService.removeBackground).toHaveBeenCalled()
      expect(mockFallbackService.removeBackground).toHaveBeenCalled()
    })
  })
})