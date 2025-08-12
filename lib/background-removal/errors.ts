/**
 * Custom error classes and error handling utilities for background removal
 */

/**
 * Base error class for background removal operations
 */
export abstract class BackgroundRemovalError extends Error {
  abstract readonly code: string
  abstract readonly userMessage: string
  abstract readonly retryable: boolean

  constructor(message: string, public readonly originalError?: Error) {
    super(message)
    this.name = this.constructor.name
  }
}

/**
 * Validation errors for image input
 */
export class ValidationError extends BackgroundRemovalError {
  readonly code = 'VALIDATION_ERROR'
  readonly retryable = false

  constructor(message: string, public readonly userMessage: string) {
    super(message)
  }
}

/**
 * Service-related errors (API, network, etc.)
 */
export class ServiceError extends BackgroundRemovalError {
  readonly code = 'SERVICE_ERROR'
  readonly retryable: boolean

  constructor(
    message: string,
    public readonly userMessage: string,
    retryable = true,
    originalError?: Error
  ) {
    super(message, originalError)
    this.retryable = retryable
  }
}

/**
 * Configuration errors
 */
export class ConfigurationError extends BackgroundRemovalError {
  readonly code = 'CONFIGURATION_ERROR'
  readonly retryable = false
  readonly userMessage = 'Service configuration error. Please contact support.'

  constructor(message: string, originalError?: Error) {
    super(message, originalError)
  }
}

/**
 * Processing errors during image manipulation
 */
export class ProcessingError extends BackgroundRemovalError {
  readonly code = 'PROCESSING_ERROR'
  readonly retryable = true

  constructor(
    message: string,
    public readonly userMessage: string,
    originalError?: Error
  ) {
    super(message, originalError)
  }
}

/**
 * Network timeout errors
 */
export class TimeoutError extends BackgroundRemovalError {
  readonly code = 'TIMEOUT_ERROR'
  readonly retryable = true
  readonly userMessage = 'Request timed out. Please try again.'

  constructor(message: string, originalError?: Error) {
    super(message, originalError)
  }
}

/**
 * Rate limit errors
 */
export class RateLimitError extends BackgroundRemovalError {
  readonly code = 'RATE_LIMIT_ERROR'
  readonly retryable = true
  readonly userMessage = 'Rate limit exceeded. Please wait a moment and try again.'

  constructor(message: string, originalError?: Error) {
    super(message, originalError)
  }
}

/**
 * Error recovery strategy interface
 */
export interface ErrorRecoveryStrategy {
  retryAttempts: number
  fallbackService?: string
  userNotification: string
  logLevel: 'info' | 'warn' | 'error'
}

/**
 * Error handler utility class
 */
export class ErrorHandler {
  /**
   * Create appropriate error instance based on error type and context
   */
  static createError(
    error: unknown,
    context: 'validation' | 'service' | 'processing' | 'configuration'
  ): BackgroundRemovalError {
    if (error instanceof BackgroundRemovalError) {
      return error
    }

    const errorMessage = error instanceof Error ? error.message : String(error)
    const originalError = error instanceof Error ? error : undefined

    switch (context) {
      case 'validation':
        return new ValidationError(errorMessage, this.getValidationUserMessage(errorMessage))
      
      case 'service':
        return this.createServiceError(errorMessage, originalError)
      
      case 'processing':
        return new ProcessingError(
          errorMessage,
          'Failed to process image. Please try again.',
          originalError
        )
      
      case 'configuration':
        return new ConfigurationError(errorMessage, originalError)
      
      default:
        return new ProcessingError(
          errorMessage,
          'An unexpected error occurred. Please try again.',
          originalError
        )
    }
  }

  /**
   * Create service-specific error based on error details
   */
  private static createServiceError(message: string, originalError?: Error): BackgroundRemovalError {
    const lowerMessage = message.toLowerCase()

    if (lowerMessage.includes('timeout') || lowerMessage.includes('timed out')) {
      return new TimeoutError(message, originalError)
    }

    if (lowerMessage.includes('rate limit') || lowerMessage.includes('429')) {
      return new RateLimitError(message, originalError)
    }

    if (lowerMessage.includes('unauthorized') || lowerMessage.includes('401')) {
      return new ServiceError(
        message,
        'Invalid API key. Please check your configuration.',
        false,
        originalError
      )
    }

    if (lowerMessage.includes('network') || lowerMessage.includes('fetch')) {
      return new ServiceError(
        message,
        'Network error. Please check your connection and try again.',
        true,
        originalError
      )
    }

    return new ServiceError(
      message,
      'Service temporarily unavailable. Please try again.',
      true,
      originalError
    )
  }

  /**
   * Get user-friendly message for validation errors
   */
  private static getValidationUserMessage(message: string): string {
    const lowerMessage = message.toLowerCase()

    if (lowerMessage.includes('format') || lowerMessage.includes('type')) {
      return 'Please upload a valid image file (JPEG, PNG, or WebP).'
    }

    if (lowerMessage.includes('size')) {
      return 'Image file is too large. Please use an image smaller than 12MB.'
    }

    if (lowerMessage.includes('dimension')) {
      return 'Image dimensions are not supported. Please use a different image.'
    }

    return 'Invalid image file. Please try a different image.'
  }

  /**
   * Get error recovery strategy based on error type
   */
  static getRecoveryStrategy(error: BackgroundRemovalError): ErrorRecoveryStrategy {
    switch (error.code) {
      case 'TIMEOUT_ERROR':
        return {
          retryAttempts: 2,
          userNotification: 'Request timed out. Retrying...',
          logLevel: 'warn',
        }

      case 'RATE_LIMIT_ERROR':
        return {
          retryAttempts: 1,
          userNotification: 'Rate limit exceeded. Waiting before retry...',
          logLevel: 'warn',
        }

      case 'SERVICE_ERROR':
        return {
          retryAttempts: error.retryable ? 2 : 0,
          fallbackService: 'clipdrop',
          userNotification: error.retryable ? 'Service error. Retrying...' : error.userMessage,
          logLevel: 'error',
        }

      case 'VALIDATION_ERROR':
      case 'CONFIGURATION_ERROR':
        return {
          retryAttempts: 0,
          userNotification: error.userMessage,
          logLevel: 'error',
        }

      default:
        return {
          retryAttempts: 1,
          userNotification: 'An error occurred. Retrying...',
          logLevel: 'error',
        }
    }
  }

  /**
   * Log error with appropriate level
   */
  static logError(error: BackgroundRemovalError, context?: string): void {
    const strategy = this.getRecoveryStrategy(error)
    const logMessage = `[${error.code}] ${error.message}${context ? ` (Context: ${context})` : ''}`

    switch (strategy.logLevel) {
      case 'info':
        console.info(logMessage, error.originalError)
        break
      case 'warn':
        console.warn(logMessage, error.originalError)
        break
      case 'error':
        console.error(logMessage, error.originalError)
        break
    }
  }
}