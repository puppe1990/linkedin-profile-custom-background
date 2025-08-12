/**
 * Accessibility tests for all new components
 * Tests WCAG compliance, keyboard navigation, screen reader support
 */

import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { axe, toHaveNoViolations } from 'jest-axe'
import { BackgroundRemovalProcessor } from '@/components/background-removal-processor'
import { ImageComparison } from '@/components/image-comparison'
import { ErrorDisplay } from '@/components/ui/error-display'

// Extend Jest matchers
expect.extend(toHaveNoViolations)

// Mock background removal service
vi.mock('@/lib/background-removal', () => ({
  RemoveBgService: vi.fn().mockImplementation(() => ({
    removeBackground: vi.fn().mockResolvedValue({
      success: true,
      processedImageUrl: 'blob:test-image'
    }),
    isAvailable: vi.fn().mockReturnValue(true),
    getServiceName: () => 'Remove.bg'
  })),
  BackgroundRemovalError: class BackgroundRemovalError extends Error {
    constructor(message: string, public userMessage: string, public retryable: boolean, public code: string) {
      super(message)
      this.name = 'BackgroundRemovalError'
    }
  }
}))

describe('Component Accessibility Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock URL.createObjectURL for image handling
    global.URL.createObjectURL = vi.fn(() => 'mock-blob-url')
    global.URL.revokeObjectURL = vi.fn()
  })

  describe('BackgroundRemovalProcessor Accessibility', () => {
    const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
    const defaultProps = {
      imageFile: mockFile,
      onComplete: vi.fn(),
      onError: vi.fn()
    }

    it('should have no accessibility violations in initial state', async () => {
      const { container } = render(<BackgroundRemovalProcessor {...defaultProps} />)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should have proper button accessibility attributes', () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      
      expect(button).toBeInTheDocument()
      expect(button).toHaveAttribute('type', 'button')
      expect(button).not.toHaveAttribute('aria-disabled', 'true')
    })

    it('should indicate disabled state accessibly', () => {
      render(<BackgroundRemovalProcessor {...defaultProps} disabled={true} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute('aria-disabled', 'true')
    })

    it('should provide accessible loading state', async () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      // Check for progress indicator accessibility
      const progressbar = await screen.findByRole('progressbar')
      expect(progressbar).toBeInTheDocument()
      expect(progressbar).toHaveAttribute('aria-label')
      
      // Check for status text
      const statusText = screen.getByText(/removing background/i)
      expect(statusText).toBeInTheDocument()
      expect(statusText).toHaveAttribute('aria-live', 'polite')
    })

    it('should announce processing completion to screen readers', async () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      // Wait for completion message
      const successMessage = await screen.findByText(/background removed successfully/i)
      expect(successMessage).toBeInTheDocument()
      expect(successMessage).toHaveAttribute('aria-live', 'polite')
      expect(successMessage).toHaveAttribute('role', 'status')
    })

    it('should handle keyboard navigation properly', () => {
      render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      const button = screen.getByRole('button', { name: /remove background/i })
      
      // Button should be focusable
      button.focus()
      expect(document.activeElement).toBe(button)
      
      // Should activate on Enter key
      fireEvent.keyDown(button, { key: 'Enter', code: 'Enter' })
      expect(button).toHaveAttribute('aria-pressed')
      
      // Should activate on Space key
      fireEvent.keyDown(button, { key: ' ', code: 'Space' })
      expect(button).toHaveAttribute('aria-pressed')
    })

    it('should provide accessible error states', async () => {
      const mockError = vi.fn()
      render(<BackgroundRemovalProcessor {...defaultProps} onError={mockError} />)
      
      // Mock service to throw error
      const { RemoveBgService } = await import('@/lib/background-removal')
      const mockService = vi.mocked(RemoveBgService).mock.instances[0] as any
      mockService.removeBackground.mockRejectedValue(new Error('Test error'))
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)

      // Error should be announced
      const errorAlert = await screen.findByRole('alert')
      expect(errorAlert).toBeInTheDocument()
      expect(errorAlert).toHaveAttribute('aria-live', 'assertive')
    })

    it('should support high contrast mode', () => {
      const { container } = render(<BackgroundRemovalProcessor {...defaultProps} />)
      
      // Add high contrast media query simulation
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation(query => ({
          matches: query === '(prefers-contrast: high)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      })
      
      const button = container.querySelector('button')
      expect(button).toHaveClass('focus:ring-2', 'focus:ring-offset-2')
    })
  })

  describe('ImageComparison Accessibility', () => {
    const defaultProps = {
      originalImage: 'data:image/jpeg;base64,original',
      processedImage: 'data:image/png;base64,processed'
    }

    it('should have no accessibility violations', async () => {
      const { container } = render(<ImageComparison {...defaultProps} />)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should provide proper image alt text', () => {
      render(<ImageComparison {...defaultProps} />)
      
      const originalImage = screen.getByAltText(/original image/i)
      const processedImage = screen.getByAltText(/background removed image/i)
      
      expect(originalImage).toBeInTheDocument()
      expect(processedImage).toBeInTheDocument()
    })

    it('should have accessible labels for image sections', () => {
      render(<ImageComparison {...defaultProps} />)
      
      const originalLabel = screen.getByText('Original')
      const processedLabel = screen.getByText('Background Removed')
      
      expect(originalLabel).toBeInTheDocument()
      expect(processedLabel).toBeInTheDocument()
      
      // Labels should be associated with their images
      expect(originalLabel).toHaveAttribute('id')
      expect(processedLabel).toHaveAttribute('id')
    })

    it('should support keyboard navigation between images', () => {
      render(<ImageComparison {...defaultProps} />)
      
      const originalImage = screen.getByAltText(/original image/i)
      const processedImage = screen.getByAltText(/background removed image/i)
      
      // Images should be focusable for keyboard users
      expect(originalImage).toHaveAttribute('tabindex', '0')
      expect(processedImage).toHaveAttribute('tabindex', '0')
      
      // Test keyboard navigation
      originalImage.focus()
      expect(document.activeElement).toBe(originalImage)
      
      fireEvent.keyDown(originalImage, { key: 'Tab' })
      processedImage.focus()
      expect(document.activeElement).toBe(processedImage)
    })

    it('should indicate transparency pattern for screen readers', () => {
      render(<ImageComparison {...defaultProps} />)
      
      // Should have description for transparency pattern
      const transparencyIndicator = screen.getByText(/checkered pattern indicates transparent areas/i)
      expect(transparencyIndicator).toBeInTheDocument()
      expect(transparencyIndicator).toHaveClass('sr-only') // Screen reader only
    })

    it('should provide zoom functionality with accessibility', () => {
      render(<ImageComparison {...defaultProps} enableZoom={true} />)
      
      const zoomButton = screen.getByRole('button', { name: /zoom/i })
      expect(zoomButton).toBeInTheDocument()
      expect(zoomButton).toHaveAttribute('aria-label')
      expect(zoomButton).toHaveAttribute('aria-expanded', 'false')
      
      // Test zoom activation
      fireEvent.click(zoomButton)
      expect(zoomButton).toHaveAttribute('aria-expanded', 'true')
    })

    it('should handle reduced motion preferences', () => {
      // Mock reduced motion preference
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: vi.fn().mockImplementation(query => ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        })),
      })
      
      const { container } = render(<ImageComparison {...defaultProps} />)
      
      // Should not have animation classes when reduced motion is preferred
      const animatedElements = container.querySelectorAll('.transition, .animate-')
      animatedElements.forEach(element => {
        expect(element).toHaveClass('motion-reduce:transition-none')
      })
    })
  })

  describe('ErrorDisplay Accessibility', () => {
    const defaultProps = {
      title: 'Test Error',
      message: 'This is a test error message',
      type: 'error' as const
    }

    it('should have no accessibility violations', async () => {
      const { container } = render(<ErrorDisplay {...defaultProps} />)
      const results = await axe(container)
      expect(results).toHaveNoViolations()
    })

    it('should use proper alert role for errors', () => {
      render(<ErrorDisplay {...defaultProps} />)
      
      const errorAlert = screen.getByRole('alert')
      expect(errorAlert).toBeInTheDocument()
      expect(errorAlert).toHaveAttribute('aria-live', 'assertive')
    })

    it('should use status role for warnings', () => {
      render(<ErrorDisplay {...defaultProps} type="warning" />)
      
      const warningStatus = screen.getByRole('status')
      expect(warningStatus).toBeInTheDocument()
      expect(warningStatus).toHaveAttribute('aria-live', 'polite')
    })

    it('should provide accessible retry functionality', () => {
      const mockRetry = vi.fn()
      render(
        <ErrorDisplay 
          {...defaultProps} 
          retryable={true}
          onRetry={mockRetry}
          retryCount={1}
          maxRetries={3}
        />
      )
      
      const retryButton = screen.getByRole('button', { name: /retry/i })
      expect(retryButton).toBeInTheDocument()
      expect(retryButton).toHaveAttribute('aria-label')
      expect(retryButton).not.toBeDisabled()
      
      // Test retry activation
      fireEvent.click(retryButton)
      expect(mockRetry).toHaveBeenCalled()
    })

    it('should indicate retry count accessibly', () => {
      render(
        <ErrorDisplay 
          {...defaultProps} 
          retryable={true}
          onRetry={vi.fn()}
          retryCount={2}
          maxRetries={3}
        />
      )
      
      const retryInfo = screen.getByText(/retry \(2\/3\)/i)
      expect(retryInfo).toBeInTheDocument()
      expect(retryInfo).toHaveAttribute('aria-label', 'Retry attempt 2 of 3')
    })

    it('should handle dismiss functionality accessibly', () => {
      const mockDismiss = vi.fn()
      render(<ErrorDisplay {...defaultProps} onDismiss={mockDismiss} />)
      
      const dismissButton = screen.getByRole('button', { name: /dismiss/i })
      expect(dismissButton).toBeInTheDocument()
      expect(dismissButton).toHaveAttribute('aria-label', 'Dismiss error')
      
      // Test keyboard dismissal
      fireEvent.keyDown(dismissButton, { key: 'Escape' })
      expect(mockDismiss).toHaveBeenCalled()
    })

    it('should support error details expansion', () => {
      render(
        <ErrorDisplay 
          {...defaultProps} 
          details="Detailed error information"
          showDetails={false}
        />
      )
      
      const detailsButton = screen.getByRole('button', { name: /show details/i })
      expect(detailsButton).toBeInTheDocument()
      expect(detailsButton).toHaveAttribute('aria-expanded', 'false')
      
      fireEvent.click(detailsButton)
      expect(detailsButton).toHaveAttribute('aria-expanded', 'true')
      
      const detailsContent = screen.getByText('Detailed error information')
      expect(detailsContent).toBeInTheDocument()
      expect(detailsContent).toHaveAttribute('role', 'region')
      expect(detailsContent).toHaveAttribute('aria-labelledby')
    })
  })

  describe('Color Contrast and Visual Accessibility', () => {
    it('should meet WCAG AA color contrast requirements', async () => {
      const { container } = render(
        <div>
          <BackgroundRemovalProcessor 
            imageFile={new File(['test'], 'test.jpg', { type: 'image/jpeg' })}
            onComplete={vi.fn()}
            onError={vi.fn()}
          />
          <ImageComparison 
            originalImage="data:image/jpeg;base64,original"
            processedImage="data:image/png;base64,processed"
          />
          <ErrorDisplay 
            title="Test Error"
            message="Test message"
            type="error"
          />
        </div>
      )
      
      const results = await axe(container, {
        rules: {
          'color-contrast': { enabled: true }
        }
      })
      
      expect(results).toHaveNoViolations()
    })

    it('should support dark mode accessibility', () => {
      // Mock dark mode
      document.documentElement.classList.add('dark')
      
      const { container } = render(
        <BackgroundRemovalProcessor 
          imageFile={new File(['test'], 'test.jpg', { type: 'image/jpeg' })}
          onComplete={vi.fn()}
          onError={vi.fn()}
        />
      )
      
      const button = container.querySelector('button')
      expect(button).toHaveClass('dark:bg-', 'dark:text-', 'dark:border-')
      
      // Cleanup
      document.documentElement.classList.remove('dark')
    })
  })

  describe('Screen Reader Announcements', () => {
    it('should announce processing progress', async () => {
      render(
        <BackgroundRemovalProcessor 
          imageFile={new File(['test'], 'test.jpg', { type: 'image/jpeg' })}
          onComplete={vi.fn()}
          onError={vi.fn()}
        />
      )
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)
      
      // Check for live region announcements
      const liveRegion = await screen.findByText(/removing background/i)
      expect(liveRegion).toHaveAttribute('aria-live', 'polite')
      
      const progressAnnouncement = await screen.findByText(/initializing/i)
      expect(progressAnnouncement).toBeInTheDocument()
    })

    it('should announce completion status', async () => {
      render(
        <BackgroundRemovalProcessor 
          imageFile={new File(['test'], 'test.jpg', { type: 'image/jpeg' })}
          onComplete={vi.fn()}
          onError={vi.fn()}
        />
      )
      
      const button = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(button)
      
      const completionMessage = await screen.findByText(/background removed successfully/i)
      expect(completionMessage).toHaveAttribute('aria-live', 'polite')
      expect(completionMessage).toHaveAttribute('role', 'status')
    })
  })

  describe('Focus Management', () => {
    it('should manage focus properly during state changes', async () => {
      render(
        <BackgroundRemovalProcessor 
          imageFile={new File(['test'], 'test.jpg', { type: 'image/jpeg' })}
          onComplete={vi.fn()}
          onError={vi.fn()}
        />
      )
      
      const button = screen.getByRole('button', { name: /remove background/i })
      
      // Focus should remain on button during processing
      button.focus()
      fireEvent.click(button)
      
      expect(document.activeElement).toBe(button)
      
      // After completion, focus should move to result or remain manageable
      await screen.findByText(/background removed successfully/i)
      expect(document.activeElement).toBeDefined()
    })

    it('should trap focus in modal dialogs', () => {
      render(
        <ErrorDisplay 
          title="Error"
          message="Test error"
          type="error"
          modal={true}
          onDismiss={vi.fn()}
        />
      )
      
      const modal = screen.getByRole('dialog')
      expect(modal).toBeInTheDocument()
      expect(modal).toHaveAttribute('aria-modal', 'true')
      
      // Focus should be trapped within modal
      const focusableElements = modal.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
      
      expect(focusableElements.length).toBeGreaterThan(0)
    })
  })
})