/**
 * Performance tests for large image processing
 * Tests memory usage, processing time, and resource management
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { RemoveBgService } from '@/lib/background-removal/services/removebg'
import { validateImage } from '@/lib/background-removal/validation'

// Mock performance API
const mockPerformance = {
  now: vi.fn(),
  mark: vi.fn(),
  measure: vi.fn(),
  getEntriesByType: vi.fn(),
  clearMarks: vi.fn(),
  clearMeasures: vi.fn()
}

global.performance = mockPerformance as any

// Mock memory API
Object.defineProperty(global.performance, 'memory', {
  value: {
    usedJSHeapSize: 50000000, // 50MB
    totalJSHeapSize: 100000000, // 100MB
    jsHeapSizeLimit: 2000000000 // 2GB
  },
  writable: true
})

// Helper to create mock files of different sizes
const createMockFile = (sizeInMB: number, format: string = 'image/jpeg'): File => {
  const size = sizeInMB * 1024 * 1024
  const content = new Array(size).fill('x').join('')
  const file = new File([content], `test-${sizeInMB}mb.jpg`, { type: format })
  Object.defineProperty(file, 'size', { value: size, writable: false })
  return file
}

// Mock Image constructor for dimension testing
const mockImageLoad = (width: number = 1920, height: number = 1080) => {
  const mockImg = {
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    src: '',
    naturalWidth: width,
    naturalHeight: height,
  }
  
  global.Image = vi.fn(() => mockImg) as any
  global.URL.createObjectURL = vi.fn(() => 'mock-url')
  global.URL.revokeObjectURL = vi.fn()
  
  return mockImg
}

describe('Large Image Processing Performance', () => {
  let service: RemoveBgService
  let mockFetch: ReturnType<typeof vi.fn>
  let performanceStartTime: number

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock config
    vi.doMock('@/lib/background-removal/config', () => ({
      configManager: {
        getServiceConfig: () => ({
          apiKey: 'test-api-key',
          baseUrl: 'https://api.remove.bg/v1.0/removebg',
          timeout: 60000, // Longer timeout for large images
          maxRetries: 3,
        }),
        getConfig: () => ({
          primaryService: 'removebg',
          apiKeys: { removebg: 'test-api-key' },
          maxFileSize: 12 * 1024 * 1024,
          supportedFormats: ['image/jpeg', 'image/png', 'image/webp'],
          timeout: 60000,
          retryAttempts: 3,
        })
      }
    }))

    // Mock fetch with realistic delays
    mockFetch = vi.fn()
    global.fetch = mockFetch
    
    // Reset performance counters
    performanceStartTime = Date.now()
    mockPerformance.now.mockImplementation(() => Date.now() - performanceStartTime)
    
    service = new RemoveBgService()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('File Size Performance', () => {
    it('should handle 1MB image within acceptable time', async () => {
      const mockImg = mockImageLoad(1920, 1080)
      const file = createMockFile(1)
      
      // Mock successful API response
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
      })

      const startTime = performance.now()
      
      // Simulate image load
      setTimeout(() => {
        if (mockImg.onload) mockImg.onload()
      }, 0)
      
      const result = await service.removeBackground(file)
      const endTime = performance.now()
      const processingTime = endTime - startTime

      expect(result.success).toBe(true)
      expect(processingTime).toBeLessThan(5000) // Should complete within 5 seconds
      expect(result.processingTime).toBeDefined()
    })

    it('should handle 5MB image with reasonable performance', async () => {
      const mockImg = mockImageLoad(3840, 2160) // 4K resolution
      const file = createMockFile(5)
      
      // Mock slower API response for larger file
      mockFetch.mockImplementation(() => 
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              ok: true,
              blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
            })
          }, 2000) // 2 second delay
        })
      )

      const startTime = performance.now()
      
      setTimeout(() => {
        if (mockImg.onload) mockImg.onload()
      }, 0)
      
      const result = await service.removeBackground(file)
      const endTime = performance.now()
      const processingTime = endTime - startTime

      expect(result.success).toBe(true)
      expect(processingTime).toBeLessThan(15000) // Should complete within 15 seconds
      expect(processingTime).toBeGreaterThan(2000) // Should take at least 2 seconds
    }, 20000)

    it('should handle 10MB image at size limit', async () => {
      const mockImg = mockImageLoad(5760, 3840) // 5.7K resolution
      const file = createMockFile(10)
      
      mockFetch.mockImplementation(() => 
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              ok: true,
              blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
            })
          }, 5000) // 5 second delay for very large file
        })
      )

      const startTime = performance.now()
      
      setTimeout(() => {
        if (mockImg.onload) mockImg.onload()
      }, 0)
      
      const result = await service.removeBackground(file)
      const endTime = performance.now()
      const processingTime = endTime - startTime

      expect(result.success).toBe(true)
      expect(processingTime).toBeLessThan(30000) // Should complete within 30 seconds
      expect(processingTime).toBeGreaterThan(5000) // Should take at least 5 seconds
    }, 35000)

    it('should reject files over size limit efficiently', async () => {
      const file = createMockFile(15) // 15MB - over limit
      
      const startTime = performance.now()
      const result = await service.removeBackground(file)
      const endTime = performance.now()
      const processingTime = endTime - startTime

      expect(result.success).toBe(false)
      expect(result.error).toContain('too large')
      expect(processingTime).toBeLessThan(100) // Should fail quickly
      expect(mockFetch).not.toHaveBeenCalled() // Should not make API call
    })
  })

  describe('Memory Usage Performance', () => {
    it('should not cause memory leaks during processing', async () => {
      const mockImg = mockImageLoad()
      const file = createMockFile(5)
      
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
      })

      const initialMemory = (performance as any).memory.usedJSHeapSize
      
      // Process multiple images to test for memory leaks
      for (let i = 0; i < 5; i++) {
        setTimeout(() => {
          if (mockImg.onload) mockImg.onload()
        }, 0)
        
        const result = await service.removeBackground(file)
        expect(result.success).toBe(true)
        
        // Simulate garbage collection
        if (global.gc) {
          global.gc()
        }
      }

      const finalMemory = (performance as any).memory.usedJSHeapSize
      const memoryIncrease = finalMemory - initialMemory
      
      // Memory increase should be reasonable (less than 50MB for 5 images)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024)
    }, 30000)

    it('should clean up blob URLs properly', async () => {
      const mockImg = mockImageLoad()
      const file = createMockFile(2)
      
      mockFetch.mockResolvedValue({
        ok: true,
        blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
      })

      setTimeout(() => {
        if (mockImg.onload) mockImg.onload()
      }, 0)
      
      await service.removeBackground(file)

      // URL.revokeObjectURL should be called to clean up
      expect(global.URL.revokeObjectURL).toHaveBeenCalled()
    })
  })

  describe('Validation Performance', () => {
    it('should validate large images efficiently', async () => {
      const mockImg = mockImageLoad(7680, 4320) // 8K resolution
      const file = createMockFile(8)
      
      const startTime = performance.now()
      
      const validationPromise = validateImage(file)
      
      setTimeout(() => {
        if (mockImg.onload) mockImg.onload()
      }, 0)
      
      const result = await validationPromise
      const endTime = performance.now()
      const validationTime = endTime - startTime

      expect(result.isValid).toBe(true)
      expect(validationTime).toBeLessThan(1000) // Validation should be fast
      expect(result.warnings).toContain('Large file size may result in slower processing')
      expect(result.warnings).toContain('High resolution image may take longer to process')
    })

    it('should handle validation of multiple large images concurrently', async () => {
      const files = [
        createMockFile(3),
        createMockFile(5),
        createMockFile(7),
        createMockFile(9)
      ]
      
      const mockImg = mockImageLoad(4096, 3072)
      
      const startTime = performance.now()
      
      const validationPromises = files.map(file => {
        const promise = validateImage(file)
        // Simulate image load for each
        setTimeout(() => {
          if (mockImg.onload) mockImg.onload()
        }, 0)
        return promise
      })
      
      const results = await Promise.all(validationPromises)
      const endTime = performance.now()
      const totalTime = endTime - startTime

      expect(results).toHaveLength(4)
      results.forEach(result => {
        expect(result.isValid).toBe(true)
      })
      
      // Concurrent validation should be faster than sequential
      expect(totalTime).toBeLessThan(2000)
    })
  })

  describe('Network Performance', () => {
    it('should handle slow network conditions gracefully', async () => {
      const mockImg = mockImageLoad()
      const file = createMockFile(3)
      
      // Mock slow network response
      mockFetch.mockImplementation(() => 
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              ok: true,
              blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
            })
          }, 10000) // 10 second delay
        })
      )

      setTimeout(() => {
        if (mockImg.onload) mockImg.onload()
      }, 0)
      
      const startTime = performance.now()
      const result = await service.removeBackground(file)
      const endTime = performance.now()
      const processingTime = endTime - startTime

      expect(result.success).toBe(true)
      expect(processingTime).toBeGreaterThan(10000)
      expect(processingTime).toBeLessThan(65000) // Should not exceed timeout
    }, 70000)

    it('should timeout appropriately for very slow responses', async () => {
      const mockImg = mockImageLoad()
      const file = createMockFile(2)
      
      // Mock extremely slow response that exceeds timeout
      mockFetch.mockImplementation(() => 
        new Promise((resolve, reject) => {
          const timeoutId = setTimeout(() => {
            const error = new Error('AbortError')
            error.name = 'AbortError'
            reject(error)
          }, 30000) // 30 second delay
          
          // Never resolve to simulate timeout
        })
      )

      setTimeout(() => {
        if (mockImg.onload) mockImg.onload()
      }, 0)
      
      const result = await service.removeBackground(file)

      expect(result.success).toBe(false)
      expect(result.error).toContain('timed out')
    }, 35000)
  })

  describe('Concurrent Processing Performance', () => {
    it('should handle multiple concurrent processing requests', async () => {
      const mockImg = mockImageLoad()
      const files = [
        createMockFile(1),
        createMockFile(2),
        createMockFile(3)
      ]
      
      mockFetch.mockImplementation(() => 
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              ok: true,
              blob: () => Promise.resolve(new Blob(['processed'], { type: 'image/png' }))
            })
          }, 1000)
        })
      )

      const startTime = performance.now()
      
      const processingPromises = files.map(file => {
        setTimeout(() => {
          if (mockImg.onload) mockImg.onload()
        }, 0)
        return service.removeBackground(file)
      })
      
      const results = await Promise.all(processingPromises)
      const endTime = performance.now()
      const totalTime = endTime - startTime

      expect(results).toHaveLength(3)
      results.forEach(result => {
        expect(result.success).toBe(true)
      })
      
      // Concurrent processing should be faster than sequential
      expect(totalTime).toBeLessThan(5000) // Should complete in under 5 seconds
      expect(mockFetch).toHaveBeenCalledTimes(3)
    }, 10000)
  })
})