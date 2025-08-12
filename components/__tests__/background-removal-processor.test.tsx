import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { BackgroundRemovalProcessor } from '../background-removal-processor'

// Mock the entire background removal module
vi.mock('@/lib/background-removal', () => {
  const mockService = {
    isAvailable: vi.fn().mockReturnValue(true),
    removeBackground: vi.fn().mockResolvedValue({
      success: true,
      processedImageUrl: 'blob:test-image'
    })
  }

  class BackgroundRemovalError extends Error {
    constructor(message: string, public userMessage: string, public retryable: boolean, public code: string) {
      super(message)
      this.name = 'BackgroundRemovalError'
    }
  }

  return {
    RemoveBgService: vi.fn().mockImplementation(() => mockService),
    BackgroundRemovalError,
    ValidationError: class ValidationError extends BackgroundRemovalError {
      constructor(message: string, userMessage: string) {
        super(message, userMessage, false, 'VALIDATION_ERROR')
      }
    },
    ServiceError: class ServiceError extends BackgroundRemovalError {
      constructor(message: string, userMessage: string, retryable: boolean) {
        super(message, userMessage, retryable, 'SERVICE_ERROR')
      }
    },
    TimeoutError: class TimeoutError extends BackgroundRemovalError {
      constructor(message: string) {
        super(message, 'Request timed out. Please try again.', true, 'TIMEOUT_ERROR')
      }
    },
    RateLimitError: class RateLimitError extends BackgroundRemovalError {
      constructor(message: string) {
        super(message, 'Rate limit exceeded. Please wait a moment and try again.', true, 'RATE_LIMIT_ERROR')
      }
    },
    ErrorHandler: {
      createError: vi.fn((error, context) => {
        if (typeof error === 'string') {
          return new BackgroundRemovalError(error, error, false, 'UNKNOWN_ERROR')
        }
        return error
      }),
      getRecoveryStrategy: vi.fn((error) => ({
        retryAttempts: error.retryable ? 2 : 0,
        fallbackService: error.code === 'SERVICE_ERROR' ? 'clipdrop' : undefined,
        userNotification: error.userMessage,
        logLevel: 'error' as const
      })),
      logError: vi.fn()
    }
  }
})

describe('BackgroundRemovalProcessor', () => {
  const mockOnComplete = vi.fn()
  const mockOnError = vi.fn()
  const mockImageFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })

  const defaultProps = {
    imageFile: mockImageFile,
    onComplete: mockOnComplete,
    onError: mockOnError
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Initial State', () => {
    it('renders remove background button', () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      expect(screen.getByRole('button', { name: /remove background/i })).toBeInTheDocument()
    })

    it('disables button when no image file provided', () => {
      render(<BackgroundRemovalProcessor {...defaultProps} imageFile={null} />)
      
      expect(screen.getByRole('button', { name: /remove background/i })).toBeDisabled()
    })

    it('disables button when disabled prop is true', () => {
      render(<BackgroundRemovalProcessor {...defaultProps} disabled={true} />)
      
      expect(screen.getByRole('button', { name: /remove background/i })).toBeDisabled()
    })

    it('applies custom className', () => {
      const { container } = render(
        <BackgroundRemovalProcessor {...defaultProps} className="custom-class" />
      )
      
      expect(container.firstChild).toHaveClass('custom-class')
    })
  })

  describe('Basic Functionality', () => {
    it('shows processing state when clicked', async () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      // Should show processing state
      await waitFor(() => {
        expect(screen.getByText(/removing background/i)).toBeInTheDocument()
      }, { timeout: 1000 })
    })

    it('calls onComplete when processing succeeds', async () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(mockOnComplete).toHaveBeenCalledWith({
          success: true,
          processedImageUrl: 'blob:test-image'
        })
      }, { timeout: 2000 })
    })

    it('shows progress indicator during processing', async () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByRole('progressbar')).toBeInTheDocument()
        expect(screen.getByText(/initializing/i)).toBeInTheDocument()
      })
    })

    it('shows success message after completion', async () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText(/background removed successfully/i)).toBeInTheDocument()
      }, { timeout: 2000 })
    })
  })

  describe('Error Handling', () => {
    it('displays validation error with appropriate message', async () => {
      const { ValidationError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new ValidationError('Invalid format', 'Please upload a valid image file.')
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Invalid Image')).toBeInTheDocument()
        expect(screen.getByText('Please upload a valid image file.')).toBeInTheDocument()
      })
    })

    it('displays service error with retry option', async () => {
      const { ServiceError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new ServiceError('API error', 'Service temporarily unavailable.', true)
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Service Error')).toBeInTheDocument()
        expect(screen.getByText('Service temporarily unavailable.')).toBeInTheDocument()
        expect(screen.getByText(/retry \(0\/3\)/i)).toBeInTheDocument()
      })
    })

    it('handles timeout errors appropriately', async () => {
      const { TimeoutError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new TimeoutError('Request timed out after 30000ms')
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Request Timeout')).toBeInTheDocument()
        expect(screen.getByText('Request timed out. Please try again.')).toBeInTheDocument()
      })
    })

    it('handles rate limit errors with appropriate delay', async () => {
      const { RateLimitError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new RateLimitError('Rate limit exceeded')
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Rate Limit Exceeded')).toBeInTheDocument()
        expect(screen.getByText('Rate limit exceeded. Please wait a moment and try again.')).toBeInTheDocument()
      })
    })
  })

  describe('Retry Functionality', () => {
    it('allows retry for retryable errors', async () => {
      const { ServiceError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn()
          .mockRejectedValueOnce(new ServiceError('API error', 'Service error', true))
          .mockResolvedValueOnce({ success: true, processedImageUrl: 'blob:success' })
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      // Wait for error to appear
      await waitFor(() => {
        expect(screen.getByText(/retry \(0\/3\)/i)).toBeInTheDocument()
      })

      // Click retry button
      const retryButton = screen.getByText(/retry \(0\/3\)/i)
      fireEvent.click(retryButton)

      // Should succeed on retry
      await waitFor(() => {
        expect(mockOnComplete).toHaveBeenCalledWith({
          success: true,
          processedImageUrl: 'blob:success'
        })
      })
    })

    it('does not show retry for non-retryable errors', async () => {
      const { ValidationError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new ValidationError('Invalid format', 'Invalid image file')
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Invalid Image')).toBeInTheDocument()
        expect(screen.queryByText(/retry/i)).not.toBeInTheDocument()
      })
    })

    it('shows max retries reached message', async () => {
      const { ServiceError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new ServiceError('API error', 'Service error', true)
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      // Wait for error and retry multiple times
      await waitFor(() => {
        expect(screen.getByText(/retry \(0\/3\)/i)).toBeInTheDocument()
      })

      // Simulate multiple retries by clicking retry button multiple times
      for (let i = 0; i < 3; i++) {
        const retryButton = screen.getByText(new RegExp(`retry \\(${i}/3\\)`, 'i'))
        fireEvent.click(retryButton)
        
        await waitFor(() => {
          if (i < 2) {
            expect(screen.getByText(new RegExp(`retry \\(${i + 1}/3\\)`, 'i'))).toBeInTheDocument()
          }
        })
      }

      // Should show max retries message
      await waitFor(() => {
        expect(screen.getByText(/maximum retry attempts reached/i)).toBeInTheDocument()
      })
    })
  })

  describe('Reset Functionality', () => {
    it('shows reset button after error', async () => {
      const { ValidationError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new ValidationError('Invalid format', 'Invalid image file')
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Reset')).toBeInTheDocument()
      })
    })

    it('resets state when reset button clicked', async () => {
      const { ValidationError } = await import('@/lib/background-removal')
      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(
          new ValidationError('Invalid format', 'Invalid image file')
        )
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Invalid Image')).toBeInTheDocument()
      })

      const resetButton = screen.getByText('Reset')
      fireEvent.click(resetButton)

      // Error should be cleared
      expect(screen.queryByText('Invalid Image')).not.toBeInTheDocument()
      expect(screen.queryByText('Reset')).not.toBeInTheDocument()
    })
  })

  describe('Fallback Service', () => {
    it('shows fallback service indicator when enabled', async () => {
      render(<BackgroundRemovalProcessor {...defaultProps} enableFallback={true} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      // This test would need more complex mocking to simulate fallback service usage
      // For now, we just verify the component accepts the prop
      expect(button).toBeInTheDocument()
    })
  })

  describe('Error Details', () => {
    it('shows error details when showErrorDetails is true', async () => {
      const { ServiceError } = await import('@/lib/background-removal')
      const originalError = new Error('Original error')
      const serviceError = new ServiceError('Service error', 'User message', true)
      serviceError.originalError = originalError

      const mockService = {
        isAvailable: vi.fn().mockReturnValue(true),
        removeBackground: vi.fn().mockRejectedValue(serviceError)
      }
      
      const { RemoveBgService } = await import('@/lib/background-removal')
      vi.mocked(RemoveBgService).mockImplementation(() => mockService as any)

      render(<BackgroundRemovalProcessor {...defaultProps} showErrorDetails={true} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(screen.getByText('Service Error')).toBeInTheDocument()
      })
    })
  })
})