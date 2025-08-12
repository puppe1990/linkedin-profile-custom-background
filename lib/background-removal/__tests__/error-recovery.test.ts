import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  ErrorHandler,
  ValidationError,
  ServiceError,
  TimeoutError,
  RateLimitError,
  ConfigurationError,
  ProcessingError,
  type ErrorRecoveryStrategy
} from '../errors'

describe('ErrorHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Mock console methods
    vi.spyOn(console, 'info').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  describe('createError', () => {
    it('returns existing BackgroundRemovalError unchanged', () => {
      const originalError = new ValidationError('test', 'test message')
      const result = ErrorHandler.createError(originalError, 'validation')
      
      expect(result).toBe(originalError)
    })

    it('creates ValidationError for validation context', () => {
      const result = ErrorHandler.createError('Invalid format', 'validation')
      
      expect(result).toBeInstanceOf(ValidationError)
      expect(result.code).toBe('VALIDATION_ERROR')
      expect(result.retryable).toBe(false)
    })

    it('creates ServiceError for service context', () => {
      const result = ErrorHandler.createError('API failed', 'service')
      
      expect(result).toBeInstanceOf(ServiceError)
      expect(result.code).toBe('SERVICE_ERROR')
      expect(result.retryable).toBe(true)
    })

    it('creates ProcessingError for processing context', () => {
      const result = ErrorHandler.createError('Processing failed', 'processing')
      
      expect(result).toBeInstanceOf(ProcessingError)
      expect(result.code).toBe('PROCESSING_ERROR')
      expect(result.retryable).toBe(true)
    })

    it('creates ConfigurationError for configuration context', () => {
      const result = ErrorHandler.createError('Config missing', 'configuration')
      
      expect(result).toBeInstanceOf(ConfigurationError)
      expect(result.code).toBe('CONFIGURATION_ERROR')
      expect(result.retryable).toBe(false)
    })

    it('creates TimeoutError for timeout messages', () => {
      const result = ErrorHandler.createError('Request timed out', 'service')
      
      expect(result).toBeInstanceOf(TimeoutError)
      expect(result.code).toBe('TIMEOUT_ERROR')
      expect(result.retryable).toBe(true)
    })

    it('creates RateLimitError for rate limit messages', () => {
      const result = ErrorHandler.createError('Rate limit exceeded', 'service')
      
      expect(result).toBeInstanceOf(RateLimitError)
      expect(result.code).toBe('RATE_LIMIT_ERROR')
      expect(result.retryable).toBe(true)
    })

    it('creates ServiceError for 401 unauthorized', () => {
      const result = ErrorHandler.createError('401 Unauthorized', 'service')
      
      expect(result).toBeInstanceOf(ServiceError)
      expect(result.retryable).toBe(false)
      expect(result.userMessage).toContain('Invalid API key')
    })

    it('creates ServiceError for network errors', () => {
      const result = ErrorHandler.createError('Network error occurred', 'service')
      
      expect(result).toBeInstanceOf(ServiceError)
      expect(result.retryable).toBe(true)
      expect(result.userMessage).toContain('Network error')
    })

    it('preserves original error when provided', () => {
      const originalError = new Error('Original message')
      const result = ErrorHandler.createError(originalError, 'service')
      
      expect(result.originalError).toBe(originalError)
    })
  })

  describe('getRecoveryStrategy', () => {
    it('returns correct strategy for TimeoutError', () => {
      const error = new TimeoutError('Timeout occurred')
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy.retryAttempts).toBe(2)
      expect(strategy.userNotification).toBe('Request timed out. Retrying...')
      expect(strategy.logLevel).toBe('warn')
    })

    it('returns correct strategy for RateLimitError', () => {
      const error = new RateLimitError('Rate limit exceeded')
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy.retryAttempts).toBe(1)
      expect(strategy.userNotification).toBe('Rate limit exceeded. Waiting before retry...')
      expect(strategy.logLevel).toBe('warn')
    })

    it('returns correct strategy for retryable ServiceError', () => {
      const error = new ServiceError('Service failed', 'Service error', true)
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy.retryAttempts).toBe(2)
      expect(strategy.fallbackService).toBe('clipdrop')
      expect(strategy.userNotification).toBe('Service error. Retrying...')
      expect(strategy.logLevel).toBe('error')
    })

    it('returns correct strategy for non-retryable ServiceError', () => {
      const error = new ServiceError('Auth failed', 'Invalid API key', false)
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy.retryAttempts).toBe(0)
      expect(strategy.userNotification).toBe('Invalid API key')
      expect(strategy.logLevel).toBe('error')
    })

    it('returns correct strategy for ValidationError', () => {
      const error = new ValidationError('Invalid format', 'Invalid file')
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy.retryAttempts).toBe(0)
      expect(strategy.userNotification).toBe('Invalid file')
      expect(strategy.logLevel).toBe('error')
    })

    it('returns correct strategy for ConfigurationError', () => {
      const error = new ConfigurationError('Config missing')
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy.retryAttempts).toBe(0)
      expect(strategy.userNotification).toBe('Service configuration error. Please contact support.')
      expect(strategy.logLevel).toBe('error')
    })

    it('returns default strategy for unknown error types', () => {
      const error = new ProcessingError('Unknown error', 'Processing failed')
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy.retryAttempts).toBe(1)
      expect(strategy.userNotification).toBe('An error occurred. Retrying...')
      expect(strategy.logLevel).toBe('error')
    })
  })

  describe('logError', () => {
    it('logs with error level for validation errors', () => {
      const error = new ValidationError('test', 'test message')
      
      ErrorHandler.logError(error, 'test context')
      
      expect(console.error).toHaveBeenCalledWith(
        '[VALIDATION_ERROR] test (Context: test context)',
        undefined
      )
    })

    it('logs with warn level for warn strategy', () => {
      const error = new TimeoutError('timeout')
      
      ErrorHandler.logError(error)
      
      expect(console.warn).toHaveBeenCalledWith(
        '[TIMEOUT_ERROR] timeout',
        undefined
      )
    })

    it('logs with error level for error strategy', () => {
      const error = new ServiceError('service error', 'Service failed', true)
      
      ErrorHandler.logError(error, 'service call')
      
      expect(console.error).toHaveBeenCalledWith(
        '[SERVICE_ERROR] service error (Context: service call)',
        undefined
      )
    })

    it('includes original error in log', () => {
      const originalError = new Error('Original error')
      const error = new ServiceError('service error', 'Service failed', true, originalError)
      
      ErrorHandler.logError(error)
      
      expect(console.error).toHaveBeenCalledWith(
        '[SERVICE_ERROR] service error',
        originalError
      )
    })
  })

  describe('getValidationUserMessage', () => {
    it('returns format message for format errors', () => {
      const result = ErrorHandler.createError('Invalid file format', 'validation')
      
      expect(result.userMessage).toBe('Please upload a valid image file (JPEG, PNG, or WebP).')
    })

    it('returns size message for size errors', () => {
      const result = ErrorHandler.createError('File size too large', 'validation')
      
      expect(result.userMessage).toBe('Image file is too large. Please use an image smaller than 12MB.')
    })

    it('returns dimension message for dimension errors', () => {
      const result = ErrorHandler.createError('Invalid image dimensions', 'validation')
      
      expect(result.userMessage).toBe('Image dimensions are not supported. Please use a different image.')
    })

    it('returns generic message for other validation errors', () => {
      const result = ErrorHandler.createError('Unknown validation error', 'validation')
      
      expect(result.userMessage).toBe('Invalid image file. Please try a different image.')
    })
  })

  describe('Error Recovery Integration', () => {
    it('provides comprehensive recovery strategy for complex scenarios', () => {
      // Test a scenario where we have a service error that should use fallback
      const error = new ServiceError('Primary service failed', 'Service unavailable', true)
      const strategy = ErrorHandler.getRecoveryStrategy(error)
      
      expect(strategy).toEqual({
        retryAttempts: 2,
        fallbackService: 'clipdrop',
        userNotification: 'Service error. Retrying...',
        logLevel: 'error'
      })
    })

    it('handles error chains correctly', () => {
      const originalError = new Error('Network failed')
      const wrappedError = ErrorHandler.createError(originalError, 'service')
      
      expect(wrappedError).toBeInstanceOf(ServiceError)
      expect(wrappedError.originalError).toBe(originalError)
      expect(wrappedError.retryable).toBe(true)
    })

    it('provides appropriate user messages for different error contexts', () => {
      const scenarios = [
        { error: 'File size too large', context: 'validation' as const, expectedMessage: /12MB/ },
        { error: 'Network failed', context: 'service' as const, expectedMessage: /Network error/ },
        { error: 'Processing failed', context: 'processing' as const, expectedMessage: /try again/ },
        { error: 'Missing config', context: 'configuration' as const, expectedMessage: /configuration/ }
      ]

      scenarios.forEach(({ error, context, expectedMessage }) => {
        const result = ErrorHandler.createError(error, context)
        expect(result.userMessage).toMatch(expectedMessage)
      })
    })
  })
})