/**
 * Enhanced image export functionality with transparency support
 */

export interface ExportOptions {
  format: 'png' | 'jpeg' | 'webp'
  quality?: number // 0-1, only for jpeg/webp
  filename?: string
  maintainTransparency?: boolean
  originalResolution?: boolean
}

export interface ExportProgress {
  stage: 'preparing' | 'processing' | 'rendering' | 'downloading' | 'complete'
  progress: number // 0-100
  message: string
}

export interface ExportResult {
  success: boolean
  filename?: string
  error?: string
  fileSize?: number
  dimensions?: { width: number; height: number }
}

export type ExportProgressCallback = (progress: ExportProgress) => void

/**
 * Enhanced image exporter with transparency support and progress feedback
 */
export class ImageExporter {
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null

  constructor() {
    // Initialize canvas only on client side
    if (typeof window !== 'undefined') {
      this.canvas = document.createElement('canvas')
      const ctx = this.canvas.getContext('2d')
      if (!ctx) {
        throw new Error('Canvas 2D context not supported')
      }
      this.ctx = ctx
    }
  }

  private ensureCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    if (!this.canvas || !this.ctx) {
      if (typeof window === 'undefined') {
        throw new Error('ImageExporter can only be used on the client side')
      }
      this.canvas = document.createElement('canvas')
      const ctx = this.canvas.getContext('2d')
      if (!ctx) {
        throw new Error('Canvas 2D context not supported')
      }
      this.ctx = ctx
    }
    return { canvas: this.canvas, ctx: this.ctx }
  }

  /**
   * Export image with background applied
   */
  async exportWithBackground(
    processedImageUrl: string,
    backgroundConfig: BackgroundConfig,
    options: ExportOptions = {},
    onProgress?: ExportProgressCallback
  ): Promise<ExportResult> {
    try {
      onProgress?.({
        stage: 'preparing',
        progress: 0,
        message: 'Preparing export...'
      })

      // Load the processed image
      const img = await this.loadImage(processedImageUrl)
      
      onProgress?.({
        stage: 'processing',
        progress: 20,
        message: 'Loading image...'
      })

      // Ensure canvas is available and set dimensions to original image size
      const { canvas, ctx } = this.ensureCanvas()
      canvas.width = img.width
      canvas.height = img.height

      onProgress?.({
        stage: 'rendering',
        progress: 40,
        message: 'Rendering background...'
      })

      // Apply background
      await this.applyBackground(backgroundConfig)

      onProgress?.({
        stage: 'rendering',
        progress: 70,
        message: 'Compositing image...'
      })

      // Draw the processed image on top
      ctx.drawImage(img, 0, 0)

      onProgress?.({
        stage: 'downloading',
        progress: 90,
        message: 'Generating download...'
      })

      // Export the image
      const result = await this.downloadCanvas(options)

      onProgress?.({
        stage: 'complete',
        progress: 100,
        message: 'Export complete!'
      })

      return result

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Export failed'
      }
    }
  }

  /**
   * Export processed image without background (transparent)
   */
  async exportTransparent(
    processedImageUrl: string,
    options: ExportOptions = {},
    onProgress?: ExportProgressCallback
  ): Promise<ExportResult> {
    try {
      onProgress?.({
        stage: 'preparing',
        progress: 0,
        message: 'Preparing transparent export...'
      })

      const img = await this.loadImage(processedImageUrl)
      
      onProgress?.({
        stage: 'processing',
        progress: 30,
        message: 'Processing transparent image...'
      })

      // Ensure canvas is available and set dimensions
      const { canvas, ctx } = this.ensureCanvas()
      canvas.width = img.width
      canvas.height = img.height

      // Clear canvas to ensure transparency
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      onProgress?.({
        stage: 'rendering',
        progress: 70,
        message: 'Rendering transparent image...'
      })

      // Draw image directly (preserving transparency)
      ctx.drawImage(img, 0, 0)

      onProgress?.({
        stage: 'downloading',
        progress: 90,
        message: 'Generating download...'
      })

      // Force PNG format for transparency
      const exportOptions = { ...options, format: 'png' as const, maintainTransparency: true }
      const result = await this.downloadCanvas(exportOptions)

      onProgress?.({
        stage: 'complete',
        progress: 100,
        message: 'Transparent export complete!'
      })

      return result

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Transparent export failed'
      }
    }
  }

  /**
   * Load image from URL with error handling
   */
  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Failed to load image'))
      
      img.src = url
    })
  }

  /**
   * Apply background to canvas
   */
  private async applyBackground(backgroundConfig: BackgroundConfig): Promise<void> {
    const { canvas, ctx } = this.ensureCanvas()
    const { width, height } = canvas

    switch (backgroundConfig.type) {
      case 'solid':
        ctx.fillStyle = backgroundConfig.color
        ctx.fillRect(0, 0, width, height)
        break

      case 'gradient':
        const gradient = this.createGradient(backgroundConfig, width, height)
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, width, height)
        break

      case 'pattern':
        await this.applyPattern(backgroundConfig, width, height)
        break

      case 'transparent':
        // Clear canvas for transparency
        ctx.clearRect(0, 0, width, height)
        break

      default:
        // Default to transparent
        ctx.clearRect(0, 0, width, height)
    }
  }

  /**
   * Create gradient based on configuration
   */
  private createGradient(config: BackgroundConfig, width: number, height: number): CanvasGradient {
    const { ctx } = this.ensureCanvas()
    let gradient: CanvasGradient

    if (config.direction?.includes('135deg') || config.direction === 'diagonal') {
      gradient = ctx.createLinearGradient(0, 0, width, height)
    } else if (config.direction === 'vertical') {
      gradient = ctx.createLinearGradient(0, 0, 0, height)
    } else {
      // Default to horizontal
      gradient = ctx.createLinearGradient(0, 0, width, 0)
    }

    // Add color stops
    if (config.colors && config.colors.length > 0) {
      config.colors.forEach((color, index) => {
        const stop = index / (config.colors!.length - 1)
        gradient.addColorStop(stop, color)
      })
    }

    return gradient
  }

  /**
   * Apply pattern background
   */
  private async applyPattern(config: BackgroundConfig, width: number, height: number): Promise<void> {
    const { ctx } = this.ensureCanvas()
    
    if (config.patternType === 'dots') {
      // Fill background
      ctx.fillStyle = config.backgroundColor || '#f8f9fa'
      ctx.fillRect(0, 0, width, height)

      // Draw dots
      ctx.fillStyle = config.patternColor || '#e5e7eb'
      const dotSize = config.dotSize || 2
      const spacing = config.spacing || 20

      for (let x = 0; x < width; x += spacing) {
        for (let y = 0; y < height; y += spacing) {
          ctx.beginPath()
          ctx.arc(x, y, dotSize, 0, 2 * Math.PI)
          ctx.fill()
        }
      }
    }
  }

  /**
   * Download canvas as image file
   */
  private async downloadCanvas(options: ExportOptions): Promise<ExportResult> {
    const {
      format = 'png',
      quality = 1.0,
      filename = `profile-photo-${Date.now()}`,
      maintainTransparency = true
    } = options

    try {
      // Determine MIME type and file extension
      let mimeType: string
      let fileExtension: string

      switch (format) {
        case 'jpeg':
          mimeType = 'image/jpeg'
          fileExtension = 'jpg'
          break
        case 'webp':
          mimeType = 'image/webp'
          fileExtension = 'webp'
          break
        case 'png':
        default:
          mimeType = 'image/png'
          fileExtension = 'png'
          break
      }

      const { canvas, ctx } = this.ensureCanvas()

      // For formats that don't support transparency, fill with white background
      if (!maintainTransparency && (format === 'jpeg')) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const data = imageData.data

        // Fill transparent pixels with white
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] === 0) { // If pixel is transparent
            data[i] = 255     // R
            data[i + 1] = 255 // G
            data[i + 2] = 255 // B
            data[i + 3] = 255 // A
          }
        }

        ctx.putImageData(imageData, 0, 0)
      }

      // Convert canvas to blob
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob)
            } else {
              reject(new Error('Failed to create blob'))
            }
          },
          mimeType,
          quality
        )
      })

      // Create download link
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${filename}.${fileExtension}`
      
      // Trigger download
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      // Clean up
      URL.revokeObjectURL(url)

      return {
        success: true,
        filename: link.download,
        fileSize: blob.size,
        dimensions: {
          width: canvas.width,
          height: canvas.height
        }
      }

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Download failed'
      }
    }
  }

  /**
   * Get image dimensions from URL
   */
  async getImageDimensions(imageUrl: string): Promise<{ width: number; height: number }> {
    const img = await this.loadImage(imageUrl)
    return { width: img.width, height: img.height }
  }

  /**
   * Cleanup resources
   */
  dispose(): void {
    // Canvas cleanup is handled by garbage collection
    // This method is provided for explicit cleanup if needed
  }
}

/**
 * Background configuration interface
 */
export interface BackgroundConfig {
  type: 'solid' | 'gradient' | 'pattern' | 'transparent'
  color?: string
  colors?: string[]
  direction?: string
  patternType?: 'dots' | 'stripes'
  patternColor?: string
  backgroundColor?: string
  dotSize?: number
  spacing?: number
}

/**
 * Utility function to create background config from background option
 */
export function createBackgroundConfig(backgroundOption: any): BackgroundConfig {
  if (backgroundOption.id === 'none') {
    return { type: 'transparent' }
  }

  if (backgroundOption.color.startsWith('linear-gradient')) {
    // Parse linear gradient
    const gradientMatch = backgroundOption.color.match(/linear-gradient\(([^,]+),\s*(.+)\)/)
    if (gradientMatch) {
      const [, direction, colorsStr] = gradientMatch
      const colors = colorsStr.split(/,\s*(?![^()]*\))/).map((colorStop: string) => {
        return colorStop.trim().split(' ')[0]
      })

      return {
        type: 'gradient',
        colors,
        direction
      }
    }
  }

  if (backgroundOption.color.startsWith('radial-gradient')) {
    return {
      type: 'pattern',
      patternType: 'dots',
      backgroundColor: '#f8f9fa',
      patternColor: '#e5e7eb',
      dotSize: 2,
      spacing: 20
    }
  }

  // Solid color
  return {
    type: 'solid',
    color: backgroundOption.color
  }
}

/**
 * Default export utility instance (lazy-loaded for client-side only)
 */
let _imageExporter: ImageExporter | null = null

export const imageExporter = {
  get instance(): ImageExporter {
    if (!_imageExporter) {
      _imageExporter = new ImageExporter()
    }
    return _imageExporter
  },
  
  exportWithBackground: (...args: Parameters<ImageExporter['exportWithBackground']>) => 
    imageExporter.instance.exportWithBackground(...args),
    
  exportTransparent: (...args: Parameters<ImageExporter['exportTransparent']>) => 
    imageExporter.instance.exportTransparent(...args),
    
  getImageDimensions: (...args: Parameters<ImageExporter['getImageDimensions']>) => 
    imageExporter.instance.getImageDimensions(...args),
    
  dispose: () => imageExporter.instance.dispose()
}