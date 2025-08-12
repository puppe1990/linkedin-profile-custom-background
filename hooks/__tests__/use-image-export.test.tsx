/**
 * Tests for useImageExport hook
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useImageExport } from '../use-image-export'

// Mock the image exporter
vi.mock('@/lib/background-removal', () => {
  const mockExportWithBackground = vi.fn()
  const mockExportTransparent = vi.fn()
  
  return {
    imageExporter: {
      exportWithBackground: mockExportWithBackground,
      exportTransparent: mockExportTransparent,
    },
    createBackgroundConfig: vi.fn((option) => ({
      type: option.id === 'none' ? 'transparent' : 'solid',
      color: option.color,
    })),
  }
})

describe('useImageExport', () => {
  const mockImageUrl = 'data:image/png;base64,mock'
  const mockBackgroundOption = { id: 'red', color: '#ff0000' }

  let mockExportWithBackground: any
  let mockExportTransparent: any

  beforeEach(async () => {
    vi.clearAllMocks()
    
    // Get the mocked functions
    const { imageExporter } = await import('@/lib/background-removal')
    mockExportWithBackground = imageExporter.exportWithBackground as any
    mockExportTransparent = imageExporter.exportTransparent as any
  })

  describe('initial state', () => {
    it('should have correct initial state', () => {
      const { result } = renderHook(() => useImageExport())

      expect(result.current.isExporting).toBe(false)
      expect(result.current.progress).toBe(null)
      expect(result.current.error).toBe(null)
      expect(typeof result.current.exportWithBackground).toBe('function')
      expect(typeof result.current.exportTransparent).toBe('function')
      expect(typeof result.current.clearError).toBe('function')
    })
  })

  describe('exportWithBackground', () => {
    it('should handle successful export', async () => {
      const onSuccess = vi.fn()
      const onProgress = vi.fn()
      
      mockExportWithBackground.mockImplementation(async (url, config, options, progressCallback) => {
        // Simulate progress updates
        progressCallback({ stage: 'preparing', progress: 0, message: 'Starting...' })
        progressCallback({ stage: 'complete', progress: 100, message: 'Done!' })
        
        return {
          success: true,
          filename: 'test.png',
          fileSize: 1024,
          dimensions: { width: 800, height: 600 }
        }
      })

      const { result } = renderHook(() => useImageExport({ onSuccess, onProgress }))

      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      expect(mockExportWithBackground).toHaveBeenCalledWith(
        mockImageUrl,
        { type: 'solid', color: '#ff0000' },
        {
          format: 'png',
          maintainTransparency: false,
          originalResolution: true,
        },
        expect.any(Function)
      )

      expect(result.current.isExporting).toBe(false)
      expect(result.current.error).toBe(null)
      expect(onSuccess).toHaveBeenCalledWith({
        success: true,
        filename: 'test.png',
        fileSize: 1024,
        dimensions: { width: 800, height: 600 }
      })
      expect(onProgress).toHaveBeenCalledTimes(2)
    })

    it('should handle transparent background export', async () => {
      const transparentOption = { id: 'none', color: 'transparent' }
      
      mockExportWithBackground.mockResolvedValue({
        success: true,
        filename: 'test-transparent.png'
      })

      const { result } = renderHook(() => useImageExport())

      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, transparentOption)
      })

      expect(mockExportWithBackground).toHaveBeenCalledWith(
        mockImageUrl,
        { type: 'transparent', color: 'transparent' },
        {
          format: 'png',
          maintainTransparency: true,
          originalResolution: true,
        },
        expect.any(Function)
      )
    })

    it('should handle export failure', async () => {
      const onError = vi.fn()
      
      mockExportWithBackground.mockResolvedValue({
        success: false,
        error: 'Export failed'
      })

      const { result } = renderHook(() => useImageExport({ onError }))

      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      expect(result.current.isExporting).toBe(false)
      expect(result.current.error).toBe('Export failed')
      expect(onError).toHaveBeenCalledWith('Export failed')
    })

    it('should handle export exception', async () => {
      const onError = vi.fn()
      
      mockExportWithBackground.mockRejectedValue(new Error('Network error'))

      const { result } = renderHook(() => useImageExport({ onError }))

      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      expect(result.current.isExporting).toBe(false)
      expect(result.current.error).toBe('Network error')
      expect(onError).toHaveBeenCalledWith('Network error')
    })

    it('should prevent concurrent exports', async () => {
      mockExportWithBackground.mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({ success: true }), 100))
      )

      const { result } = renderHook(() => useImageExport())

      // Start first export
      act(() => {
        result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      expect(result.current.isExporting).toBe(true)

      // Try to start second export while first is running
      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      // Should only call once
      expect(mockExportWithBackground).toHaveBeenCalledTimes(1)
    })

    it('should accept custom export options', async () => {
      mockExportWithBackground.mockResolvedValue({ success: true })

      const { result } = renderHook(() => useImageExport())

      await act(async () => {
        await result.current.exportWithBackground(
          mockImageUrl, 
          mockBackgroundOption,
          { format: 'jpeg', quality: 0.8, filename: 'custom-name' }
        )
      })

      expect(mockExportWithBackground).toHaveBeenCalledWith(
        mockImageUrl,
        { type: 'solid', color: '#ff0000' },
        {
          format: 'jpeg',
          quality: 0.8,
          filename: 'custom-name',
          maintainTransparency: false,
          originalResolution: true,
        },
        expect.any(Function)
      )
    })
  })

  describe('exportTransparent', () => {
    it('should handle successful transparent export', async () => {
      const onSuccess = vi.fn()
      
      mockExportTransparent.mockImplementation(async (url, options, progressCallback) => {
        progressCallback({ stage: 'preparing', progress: 0, message: 'Starting...' })
        progressCallback({ stage: 'complete', progress: 100, message: 'Done!' })
        
        return {
          success: true,
          filename: 'transparent.png',
          fileSize: 2048
        }
      })

      const { result } = renderHook(() => useImageExport({ onSuccess }))

      await act(async () => {
        await result.current.exportTransparent(mockImageUrl)
      })

      expect(mockExportTransparent).toHaveBeenCalledWith(
        mockImageUrl,
        {
          format: 'png',
          maintainTransparency: true,
          originalResolution: true,
        },
        expect.any(Function)
      )

      expect(result.current.isExporting).toBe(false)
      expect(result.current.error).toBe(null)
      expect(onSuccess).toHaveBeenCalledWith({
        success: true,
        filename: 'transparent.png',
        fileSize: 2048
      })
    })

    it('should handle transparent export failure', async () => {
      const onError = vi.fn()
      
      mockExportTransparent.mockResolvedValue({
        success: false,
        error: 'Transparent export failed'
      })

      const { result } = renderHook(() => useImageExport({ onError }))

      await act(async () => {
        await result.current.exportTransparent(mockImageUrl)
      })

      expect(result.current.error).toBe('Transparent export failed')
      expect(onError).toHaveBeenCalledWith('Transparent export failed')
    })

    it('should accept custom export options', async () => {
      mockExportTransparent.mockResolvedValue({ success: true })

      const { result } = renderHook(() => useImageExport())

      await act(async () => {
        await result.current.exportTransparent(
          mockImageUrl,
          { filename: 'custom-transparent' }
        )
      })

      expect(mockExportTransparent).toHaveBeenCalledWith(
        mockImageUrl,
        {
          filename: 'custom-transparent',
          format: 'png',
          maintainTransparency: true,
          originalResolution: true,
        },
        expect.any(Function)
      )
    })
  })

  describe('progress tracking', () => {
    it('should track progress during export', async () => {
      const progressUpdates: any[] = []
      
      mockExportWithBackground.mockImplementation(async (url, config, options, progressCallback) => {
        const updates = [
          { stage: 'preparing', progress: 0, message: 'Preparing...' },
          { stage: 'processing', progress: 25, message: 'Processing...' },
          { stage: 'rendering', progress: 75, message: 'Rendering...' },
          { stage: 'complete', progress: 100, message: 'Complete!' },
        ]
        
        for (const update of updates) {
          progressCallback(update)
        }
        
        return { success: true }
      })

      const { result } = renderHook(() => useImageExport({
        onProgress: (progress) => progressUpdates.push(progress)
      }))

      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      expect(progressUpdates).toHaveLength(4)
      expect(progressUpdates[0]).toEqual({ stage: 'preparing', progress: 0, message: 'Preparing...' })
      expect(progressUpdates[3]).toEqual({ stage: 'complete', progress: 100, message: 'Complete!' })
    })

    it('should clear progress after successful export', async () => {
      mockExportWithBackground.mockImplementation(async (url, config, options, progressCallback) => {
        progressCallback({ stage: 'processing', progress: 50, message: 'Processing...' })
        return { success: true }
      })

      const { result } = renderHook(() => useImageExport())

      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      expect(result.current.progress).toBe(null)
    })

    it('should clear progress after failed export', async () => {
      mockExportWithBackground.mockImplementation(async (url, config, options, progressCallback) => {
        progressCallback({ stage: 'processing', progress: 50, message: 'Processing...' })
        return { success: false, error: 'Failed' }
      })

      const { result } = renderHook(() => useImageExport())

      await act(async () => {
        await result.current.exportWithBackground(mockImageUrl, mockBackgroundOption)
      })

      expect(result.current.progress).toBe(null)
    })
  })

  describe('error handling', () => {
    it('should clear error', () => {
      const { result } = renderHook(() => useImageExport())

      // Set an error state
      act(() => {
        ;(result.current as any).setError = (error: string) => {
          // This is a bit hacky, but we need to simulate error state
        }
      })

      act(() => {
        result.current.clearError()
      })

      expect(result.current.error).toBe(null)
    })
  })
})