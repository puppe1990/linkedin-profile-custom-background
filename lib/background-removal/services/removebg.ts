/**
 * Remove.bg API service implementation
 */

import {
  BackgroundRemovalService,
  BackgroundRemovalResult,
} from '../types'
import { type ServiceConfig } from '../config'
import {
  ValidationError,
  ServiceError,
  TimeoutError,
  RateLimitError,
  BackgroundRemovalError,
  ErrorHandler,
} from '../errors'
import { configManager } from '../config'

export class RemoveBgService implements BackgroundRemovalService {
  private config: ServiceConfig
  private retryCount = 0

  constructor() {
    try {
      this.config = configManager.getServiceConfig('removebg')
    } catch (error) {
      throw ErrorHandler.createError(error, 'configuration')
    }
  }

  async removeBackground(imageFile: File): Promise<BackgroundRemovalResult> {
    const startTime = Date.now()
    
    try {
      // Validate image before processing
      this.validateImage(imageFile)
      
      // Reset retry count for new request
      this.retryCount = 0
      
      // Process image with retry logic
      const result = await this.processWithRetry(imageFile)
      
      return {
        ...result,
        processingTime: Date.now() - startTime,
      }
    } catch (error) {
      const bgError = ErrorHandler.createError(error, 'service')
      ErrorHandler.logError(bgError, 'RemoveBgService.removeBackground')
      
      return {
        success: false,
        error: bgError.userMessage,
        processingTime: Date.now() - startTime,
      }
    }
  }

  isAvailable(): boolean {
    try {
      return !!this.config.apiKey && this.config.apiKey.length > 0
    } catch {
      return false
    }
  }

  getServiceName(): string {
    return 'Remove.bg'
  }

  private validateImage(imageFile: File): void {
    const globalConfig = configManager.getConfig()
    
    // Check file size
    if (imageFile.size > globalConfig.maxFileSize) {
      throw new ValidationError(
        `File size ${imageFile.size} exceeds maximum ${globalConfig.maxFileSize}`,
        `Image file is too large. Please use an image smaller than ${Math.round(globalConfig.maxFileSize / (1024 * 1024))}MB.`
      )
    }
    
    // Check file format
    if (!globalConfig.supportedFormats.includes(imageFile.type)) {
      throw new ValidationError(
        `Unsupported file format: ${imageFile.type}`,
        'Please upload a valid image file (JPEG, PNG, or WebP).'
      )
    }
    
    // Check if file is actually an image
    if (!imageFile.type.startsWith('image/')) {
      throw new ValidationError(
        `Invalid file type: ${imageFile.type}`,
        'Please upload a valid image file.'
      )
    }
  }

  private async processWithRetry(imageFile: File): Promise<BackgroundRemovalResult> {
    const maxRetries = this.config.maxRetries
    
    while (this.retryCount <= maxRetries) {
      try {
        return await this.callRemoveBgApi(imageFile)
      } catch (error) {
        const bgError = ErrorHandler.createError(error, 'service')
        
        // Don't retry for non-retryable errors
        if (!bgError.retryable || this.retryCount >= maxRetries) {
          throw bgError
        }
        
        this.retryCount++
        
        // Add delay before retry (exponential backoff)
        const delay = Math.min(1000 * Math.pow(2, this.retryCount - 1), 5000)
        await this.sleep(delay)
        
        ErrorHandler.logError(bgError, `RemoveBgService retry ${this.retryCount}/${maxRetries}`)
      }
    }
    
    throw new ServiceError(
      'Max retries exceeded',
      'Service temporarily unavailable. Please try again later.',
      false
    )
  }

  private async callRemoveBgApi(imageFile: File): Promise<BackgroundRemovalResult> {
    const formData = new FormData()
    formData.append('image_file', imageFile)
    formData.append('size', 'auto')
    
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout)
    
    try {
      const response = await fetch(this.config.baseUrl, {
        method: 'POST',
        headers: {
          'X-Api-Key': this.config.apiKey,
        },
        body: formData,
        signal: controller.signal,
      })
      
      clearTimeout(timeoutId)
      
      if (!response.ok) {
        throw await this.handleApiError(response)
      }
      
      const blob = await response.blob()
      const processedImageUrl = URL.createObjectURL(blob)
      
      return {
        success: true,
        processedImageUrl,
      }
    } catch (error) {
      clearTimeout(timeoutId)
      
      if (error instanceof Error && error.name === 'AbortError') {
        throw new TimeoutError(
          `Request timed out after ${this.config.timeout}ms`,
          error
        )
      }
      
      throw error
    }
  }

  private async handleApiError(response: Response): Promise<BackgroundRemovalError> {
    const contentType = response.headers.get('content-type')
    let errorMessage = `API request failed with status ${response.status}`
    
    try {
      if (contentType?.includes('application/json')) {
        const errorData = await response.json()
        errorMessage = errorData.errors?.[0]?.title || errorData.message || errorMessage
      } else {
        const errorText = await response.text()
        if (errorText) {
          errorMessage = errorText
        }
      }
    } catch {
      // Use default error message if parsing fails
    }
    
    switch (response.status) {
      case 400:
        return new ValidationError(
          errorMessage,
          'Invalid image. Please try a different image.'
        )
      
      case 401:
        return new ServiceError(
          errorMessage,
          'Invalid API key. Please check your configuration.',
          false
        )
      
      case 402:
        return new ServiceError(
          errorMessage,
          'Insufficient credits. Please check your Remove.bg account.',
          false
        )
      
      case 403:
        return new ServiceError(
          errorMessage,
          'Access forbidden. Please check your API key permissions.',
          false
        )
      
      case 429:
        return new RateLimitError(errorMessage)
      
      case 500:
      case 502:
      case 503:
      case 504:
        return new ServiceError(
          errorMessage,
          'Service temporarily unavailable. Please try again.',
          true
        )
      
      default:
        return new ServiceError(
          errorMessage,
          'An unexpected error occurred. Please try again.',
          true
        )
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}