/**
 * Tests for enhanced image export functionality
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ImageExporter, createBackgroundConfig, type BackgroundConfig } from '../export'

// Mock canvas and context
const mockCanvas = {
  width: 0,
  height: 0,
  getContext: vi.fn(),
  toBlob: vi.fn(),
}

const mockContext = {
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  drawImage: vi.fn(),
  createLinearGradient: vi.fn(),
  getImageData: vi.fn(),
  putImageData: vi.fn(),
  beginPath: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  _fillStyle: '#000000',
  set fillStyle(value: any) { this._fillStyle = value },
  get fillStyle() { return this._fillStyle },
}

const mockGradient = {
  addColorStop: vi.fn(),
}

const mockImage = {
  width: 800,
  height: 600,
  crossOrigin: '',
  src: '',
  onload: null as any,
  onerror: null as any,
}

const mockBlob = new Blob(['test'], { type: 'image/png' })

// Mock DOM APIs
Object.defineProperty(global, 'document', {
  value: {
    createElement: vi.fn((tagName: string) => {
      if (tagName === 'canvas') return mockCanvas
      if (tagName === 'a') return {
        href: '',
        download: '',
        click: vi.fn(),
      }
      return {}
    }),
    body: {
      appendChild: vi.fn(),
      removeChild: vi.fn(),
    },
  },
})

Object.defineProperty(global, 'Image', {
  value: vi.fn(() => mockImage),
})

Object.defineProperty(global, 'URL', {
  value: {
    createObjectURL: vi.fn(() => 'blob:mock-url'),
    revokeObjectURL: vi.fn(),
  },
})

describe('ImageExporter', () => {
  let exporter: ImageExporter

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Setup canvas mock
    mockCanvas.getContext.mockReturnValue(mockContext)
    mockContext.createLinearGradient.mockReturnValue(mockGradient)
    mockContext.getImageData.mockReturnValue({
      data: new Uint8ClampedArray([255, 255, 255, 0, 255, 255, 255, 255]),
    })
    mockCanvas.toBlob.mockImplementation((callback) => {
      callback(mockBlob)
    })

    exporter = new ImageExporter()
  })

  afterEach(() => {
    exporter.dispose()
  })

  describe('constructor', () => {
    it('should create canvas and context on client side', () => {
      expect(document.createElement).toHaveBeenCalledWith('canvas')
      expect(mockCanvas.getContext).toHaveBeenCalledWith('2d')
    })

    it('should handle missing canvas context', () => {
      mockCanvas.getContext.mockReturnValue(null)
      expect(() => new ImageExporter()).toThrow('Canvas 2D context not supported')
    })
  })

  describe('exportWithBackground', () => {
    const mockImageUrl = 'data:image/png;base64,mock'
    const mockProgressCallback = vi.fn()

    beforeEach(() => {
      // Mock image loading
      vi.spyOn(exporter as any, 'loadImage').mockResolvedValue(mockImage)
    })

    it('should export image with solid background', async () => {
      const backgroundConfig: BackgroundConfig = {
        type: 'solid',
        color: '#ff0000',
      }

      const result = await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'png' },
        mockProgressCallback
      )

      expect(result.success).toBe(true)
      expect(result.filename).toContain('.png')
      expect(mockContext.fillStyle).toBe('#ff0000')
      expect(mockContext.fillRect).toHaveBeenCalledWith(0, 0, 800, 600)
      expect(mockContext.drawImage).toHaveBeenCalledWith(mockImage, 0, 0)
      expect(mockProgressCallback).toHaveBeenCalled()
    })

    it('should export image with gradient background', async () => {
      const backgroundConfig: BackgroundConfig = {
        type: 'gradient',
        colors: ['#ff0000', '#00ff00'],
        direction: '135deg',
      }

      const result = await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'png' }
      )

      expect(result.success).toBe(true)
      expect(mockContext.createLinearGradient).toHaveBeenCalledWith(0, 0, 800, 600)
      expect(mockGradient.addColorStop).toHaveBeenCalledWith(0, '#ff0000')
      expect(mockGradient.addColorStop).toHaveBeenCalledWith(1, '#00ff00')
    })

    it('should export image with pattern background', async () => {
      const backgroundConfig: BackgroundConfig = {
        type: 'pattern',
        patternType: 'dots',
        backgroundColor: '#f8f9fa',
        patternColor: '#e5e7eb',
        dotSize: 2,
        spacing: 20,
      }

      const result = await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'png' }
      )

      expect(result.success).toBe(true)
      expect(mockContext.fillRect).toHaveBeenCalledWith(0, 0, 800, 600)
      expect(mockContext.arc).toHaveBeenCalled()
    })

    it('should export image with transparent background', async () => {
      const backgroundConfig: BackgroundConfig = {
        type: 'transparent',
      }

      const result = await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'png' }
      )

      expect(result.success).toBe(true)
      expect(mockContext.clearRect).toHaveBeenCalledWith(0, 0, 800, 600)
    })

    it('should handle different export formats', async () => {
      const backgroundConfig: BackgroundConfig = { type: 'solid', color: '#ffffff' }

      // Test PNG
      let result = await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'png' }
      )
      expect(result.success).toBe(true)
      expect(mockCanvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png', 1.0)

      // Test JPEG
      result = await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'jpeg', quality: 0.8 }
      )
      expect(result.success).toBe(true)
      expect(mockCanvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.8)

      // Test WebP
      result = await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'webp', quality: 0.9 }
      )
      expect(result.success).toBe(true)
      expect(mockCanvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.9)
    })

    it('should handle JPEG transparency conversion', async () => {
      const backgroundConfig: BackgroundConfig = { type: 'solid', color: '#ffffff' }

      await exporter.exportWithBackground(
        mockImageUrl,
        backgroundConfig,
        { format: 'jpeg', maintainTransparency: false }
      )

      expect(mockContext.getImageData).toHaveBeenCalledWith(0, 0, 800, 600)
      expect(mockContext.putImageData).toHaveBeenCalled()
    })

    it('should handle export errors', async () => {
      vi.spyOn(exporter as any, 'loadImage').mockRejectedValue(new Error('Load failed'))

      const result = await exporter.exportWithBackground(
        mockImageUrl,
        { type: 'solid', color: '#ffffff' },
        { format: 'png' }
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Load failed')
    })

    it('should handle blob creation failure', async () => {
      vi.spyOn(exporter as any, 'loadImage').mockResolvedValue(mockImage)
      mockCanvas.toBlob.mockImplementation((callback) => {
        callback(null)
      })

      const result = await exporter.exportWithBackground(
        mockImageUrl,
        { type: 'solid', color: '#ffffff' },
        { format: 'png' }
      )

      expect(result.success).toBe(false)
      expect(result.error).toBe('Failed to create blob')
    })
  })

  describe('exportTransparent', () => {
    const mockImageUrl = 'data:image/png;base64,mock'

    beforeEach(() => {
      vi.spyOn(exporter as any, 'loadImage').mockResolvedValue(mockImage)
    })

    it('should export transparent image', async () => {
      const result = await exporter.exportTransparent(
        mockImageUrl,
        { filename: 'test-transparent' }
      )

      expect(result.success).toBe(true)
      expect(result.filename).toContain('test-transparent.png')
      expect(mockContext.clearRect).toHaveBeenCalledWith(0, 0, 800, 600)
      expect(mockContext.drawImage).toHaveBeenCalledWith(mockImage, 0, 0)
      expect(mockCanvas.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        'image/png',
        1.0
      )
    })

    it('should force PNG format for transparency', async () => {
      const result = await exporter.exportTransparent(
        mockImageUrl,
        { format: 'jpeg' } // Should be overridden to PNG
      )

      expect(result.success).toBe(true)
      expect(mockCanvas.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        'image/png',
        1.0
      )
    })
  })

  describe('getImageDimensions', () => {
    it('should return image dimensions', async () => {
      vi.spyOn(exporter as any, 'loadImage').mockResolvedValue(mockImage)

      const dimensions = await exporter.getImageDimensions('mock-url')

      expect(dimensions).toEqual({ width: 800, height: 600 })
    })
  })

  describe('loadImage', () => {
    it('should load image successfully', async () => {
      const loadImageMethod = (exporter as any).loadImage.bind(exporter)
      vi.spyOn(exporter as any, 'loadImage').mockRestore()

      const promise = loadImageMethod('mock-url')
      
      // Simulate successful image load
      setTimeout(() => {
        if (mockImage.onload) {
          mockImage.onload()
        }
      }, 0)

      const result = await promise
      expect(result).toBe(mockImage)
      expect(mockImage.crossOrigin).toBe('anonymous')
      expect(mockImage.src).toBe('mock-url')
    })

    it('should handle image load error', async () => {
      const loadImageMethod = (exporter as any).loadImage.bind(exporter)
      vi.spyOn(exporter as any, 'loadImage').mockRestore()

      const promise = loadImageMethod('invalid-url')
      
      // Simulate image load error
      setTimeout(() => {
        if (mockImage.onerror) {
          mockImage.onerror()
        }
      }, 0)

      await expect(promise).rejects.toThrow('Failed to load image')
    })
  })
})

describe('createBackgroundConfig', () => {
  it('should create transparent background config', () => {
    const backgroundOption = { id: 'none', color: 'transparent' }
    const config = createBackgroundConfig(backgroundOption)

    expect(config).toEqual({ type: 'transparent' })
  })

  it('should create solid background config', () => {
    const backgroundOption = { id: 'red', color: '#ff0000' }
    const config = createBackgroundConfig(backgroundOption)

    expect(config).toEqual({
      type: 'solid',
      color: '#ff0000',
    })
  })

  it('should create gradient background config', () => {
    const backgroundOption = {
      id: 'gradient1',
      color: 'linear-gradient(135deg, #ff0000 0%, #00ff00 100%)',
    }
    const config = createBackgroundConfig(backgroundOption)

    expect(config).toEqual({
      type: 'gradient',
      colors: ['#ff0000', '#00ff00'],
      direction: '135deg',
    })
  })

  it('should create pattern background config', () => {
    const backgroundOption = {
      id: 'pattern1',
      color: 'radial-gradient(circle, #e5e7eb 1px, transparent 1px)',
    }
    const config = createBackgroundConfig(backgroundOption)

    expect(config).toEqual({
      type: 'pattern',
      patternType: 'dots',
      backgroundColor: '#f8f9fa',
      patternColor: '#e5e7eb',
      dotSize: 2,
      spacing: 20,
    })
  })

  it('should handle malformed gradient', () => {
    const backgroundOption = {
      id: 'gradient1',
      color: 'linear-gradient(invalid)',
    }
    const config = createBackgroundConfig(backgroundOption)

    // Should fall back to solid color
    expect(config).toEqual({
      type: 'solid',
      color: 'linear-gradient(invalid)',
    })
  })
})

describe('imageExporter singleton', () => {
  it('should provide lazy-loaded instance', async () => {
    const exportModule = await import('../export')
    
    expect(exportModule.imageExporter.instance).toBeInstanceOf(ImageExporter)
    expect(exportModule.imageExporter.instance).toBe(exportModule.imageExporter.instance) // Same instance
  })

  it('should provide proxy methods', async () => {
    const exportModule = await import('../export')
    
    expect(typeof exportModule.imageExporter.exportWithBackground).toBe('function')
    expect(typeof exportModule.imageExporter.exportTransparent).toBe('function')
    expect(typeof exportModule.imageExporter.getImageDimensions).toBe('function')
    expect(typeof exportModule.imageExporter.dispose).toBe('function')
  })
})