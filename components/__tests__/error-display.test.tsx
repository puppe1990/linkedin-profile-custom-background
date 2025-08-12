import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { ErrorDisplay } from '@/components/ui/error-display'
import { 
  ValidationError, 
  ServiceError, 
  TimeoutError, 
  RateLimitError,
  ConfigurationError,
  ProcessingError
} from '@/lib/background-removal/errors'

describe('ErrorDisplay', () => {
  it('renders validation error correctly', () => {
    const error = new ValidationError(
      'Invalid file format',
      'Please upload a valid image file (JPEG, PNG, or WebP).'
    )

    render(<ErrorDisplay error={error} />)

    expect(screen.getByText('Invalid Image')).toBeInTheDocument()
    expect(screen.getByText('Please upload a valid image file (JPEG, PNG, or WebP).')).toBeInTheDocument()
    expect(screen.getByText('VALIDATION_ERROR')).toBeInTheDocument()
    expect(screen.getByText(/Make sure your image is in JPEG, PNG, or WebP format/)).toBeInTheDocument()
  })

  it('renders service error with retry option', () => {
    const error = new ServiceError(
      'API request failed',
      'Service temporarily unavailable. Please try again.',
      true
    )
    const onRetry = vi.fn()

    render(
      <ErrorDisplay 
        error={error} 
        onRetry={onRetry}
        retryCount={1}
        maxRetries={3}
      />
    )

    expect(screen.getByText('Service Error')).toBeInTheDocument()
    expect(screen.getByText('Service temporarily unavailable. Please try again.')).toBeInTheDocument()
    
    const retryButton = screen.getByText('Retry (1/3)')
    expect(retryButton).toBeInTheDocument()
    
    fireEvent.click(retryButton)
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('renders timeout error with appropriate messaging', () => {
    const error = new TimeoutError('Request timed out after 30000ms')

    render(<ErrorDisplay error={error} />)

    expect(screen.getByText('Request Timeout')).toBeInTheDocument()
    expect(screen.getByText('Request timed out. Please try again.')).toBeInTheDocument()
    expect(screen.getByText(/This usually happens with large images/)).toBeInTheDocument()
  })

  it('renders rate limit error with learn more link', () => {
    const error = new RateLimitError('Rate limit exceeded')
    
    // Mock window.open
    const mockOpen = vi.fn()
    Object.defineProperty(window, 'open', { value: mockOpen })

    render(<ErrorDisplay error={error} />)

    expect(screen.getByText('Rate Limit Exceeded')).toBeInTheDocument()
    expect(screen.getByText(/You've made too many requests/)).toBeInTheDocument()
    
    const learnMoreButton = screen.getByText('Learn More')
    fireEvent.click(learnMoreButton)
    expect(mockOpen).toHaveBeenCalledWith('https://www.remove.bg/api#limits', '_blank')
  })

  it('renders configuration error with contact support option', () => {
    const error = new ConfigurationError('Missing API key')
    
    // Mock window.open
    const mockOpen = vi.fn()
    Object.defineProperty(window, 'open', { value: mockOpen })

    render(<ErrorDisplay error={error} />)

    expect(screen.getByText('Configuration Error')).toBeInTheDocument()
    expect(screen.getByText('Service configuration error. Please contact support.')).toBeInTheDocument()
    
    const contactButton = screen.getByText('Contact Support')
    fireEvent.click(contactButton)
    expect(mockOpen).toHaveBeenCalledWith('mailto:support@example.com', '_blank')
  })

  it('shows max retries reached message', () => {
    const error = new ServiceError(
      'Service error',
      'Service temporarily unavailable.',
      true
    )

    render(
      <ErrorDisplay 
        error={error} 
        retryCount={3}
        maxRetries={3}
      />
    )

    expect(screen.getByText(/Maximum retry attempts reached/)).toBeInTheDocument()
  })

  it('renders dismiss button when onDismiss provided', () => {
    const error = new ProcessingError(
      'Processing failed',
      'Failed to process image. Please try again.'
    )
    const onDismiss = vi.fn()

    render(<ErrorDisplay error={error} onDismiss={onDismiss} />)

    const dismissButton = screen.getByText('Dismiss')
    expect(dismissButton).toBeInTheDocument()
    
    fireEvent.click(dismissButton)
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('shows technical details when showDetails is true', () => {
    const originalError = new Error('Original error message')
    originalError.stack = 'Error stack trace'
    
    const error = new ServiceError(
      'Service error',
      'User friendly message',
      true,
      originalError
    )

    render(<ErrorDisplay error={error} showDetails={true} />)

    const detailsToggle = screen.getByText('Technical Details')
    expect(detailsToggle).toBeInTheDocument()
    
    fireEvent.click(detailsToggle)
    expect(screen.getByText('Original error message')).toBeInTheDocument()
    expect(screen.getByText('Error stack trace')).toBeInTheDocument()
  })

  it('handles string errors', () => {
    render(<ErrorDisplay error="Simple error message" />)

    expect(screen.getByText('Error')).toBeInTheDocument()
    expect(screen.getByText('Simple error message')).toBeInTheDocument()
    expect(screen.getByText('UNKNOWN_ERROR')).toBeInTheDocument()
  })

  it('applies custom className', () => {
    const error = new ValidationError('Test error', 'Test message')
    
    render(<ErrorDisplay error={error} className="custom-class" />)
    
    const alertElement = screen.getByRole('alert')
    expect(alertElement).toHaveClass('custom-class')
  })

  it('does not show retry button for non-retryable errors', () => {
    const error = new ValidationError(
      'Invalid format',
      'Please upload a valid image file.'
    )
    const onRetry = vi.fn()

    render(
      <ErrorDisplay 
        error={error} 
        onRetry={onRetry}
        retryCount={0}
        maxRetries={3}
      />
    )

    expect(screen.queryByText(/Retry/)).not.toBeInTheDocument()
  })

  it('uses correct alert variant for different error types', () => {
    const { rerender } = render(
      <ErrorDisplay error={new ValidationError('test', 'test message')} />
    )
    
    let alertElement = screen.getByRole('alert')
    expect(alertElement).not.toHaveClass('destructive')

    rerender(
      <ErrorDisplay error={new ServiceError('test', 'test message', true)} />
    )
    
    alertElement = screen.getByRole('alert')
    expect(alertElement).toHaveClass('destructive')
  })
})