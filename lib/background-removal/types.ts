/**
 * Core types and interfaces for background removal service
 */

export interface BackgroundRemovalResult {
  success: boolean
  processedImageUrl?: string
  error?: string
  processingTime?: number
}

export interface BackgroundRemovalService {
  removeBackground(imageFile: File): Promise<BackgroundRemovalResult>
  isAvailable(): boolean
  getServiceName(): string
}

export interface ImageProcessingState {
  isProcessing: boolean
  progress?: number
  error?: string
  result?: BackgroundRemovalResult
}

export interface UploadedImage {
  file: File
  dataUrl: string
  dimensions: { width: number; height: number }
  size: number
  format: string
}

export interface ProcessedImage {
  dataUrl: string
  dimensions: { width: number; height: number }
  hasTransparency: boolean
  processingMetadata: {
    service: string
    processingTime: number
    timestamp: Date
  }
}

export interface ProcessingSession {
  id: string
  originalImage: UploadedImage
  processedImage?: ProcessedImage
  selectedBackground: string
  status: 'idle' | 'processing' | 'completed' | 'error'
  error?: string
}