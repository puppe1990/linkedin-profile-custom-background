/**
 * Integration tests for complete background removal workflow
 * Tests the full user journey from image upload to download
 */

import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { BackgroundRemovalProcessor } from '@/components/background-removal-processor'
import { ImageComparison } from '@/components/image-comparison'
import { useImageExport } from '@/hooks/use-image-export'

// Mock the background removal service
const mockRemoveBackground = vi.fn()
const mockIsAvailable = vi.fn().mockReturnValue(true)

vi.mock('@/lib/background-removal', () => ({
  RemoveBgService: vi.fn().mockImplementation(() => ({
    removeBackground: mockRemoveBackground,
    isAvailable: mockIsAvailable,
    getServiceName: () => 'Remove.bg'
  })),
  BackgroundRemovalError: class BackgroundRemovalError extends Error {
    constructor(message: string, public userMessage: string, public retryable: boolean, public code: string) {
      super(message)
      this.name = 'BackgroundRemovalError'
    }
  },
  ValidationError: class ValidationError extends Error {
    constructor(message: string, userMessage: string) {
      super(message)
      this.name = 'ValidationError'
    }
  },
  ServiceError: class ServiceError extends Error {
    constructor(message: string, userMessage: string, retryable: boolean) {
      super(message)
      this.name = 'ServiceError'
    }
  }
}))

// Mock image export hook
const mockDownloadImage = vi.fn()
vi.mock('@/hooks/use-image-export', () => ({
  useImageExport: () => ({
    downloadImage: mockDownloadImage,
    isExporting: false,
    exportError: null
  })
}))

// Test component that combines all workflow components
const WorkflowTestComponent: React.FC = () => {
  const [originalImage, setOriginalImage] = React.useState<string | null>(null)
  const [processedImage, setProcessedImage] = React.useState<string | null>(null)
  const [imageFile, setImageFile] = React.useState<File | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setImageFile(file)
      const reader = new FileReader()
      reader.onload = (e) => {
        setOriginalImage(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleProcessingComplete = (result: any) => {
    if (result.success) {
      setProcessedImage(result.processedImageUrl)
      setError(null)
    }
  }

  const handleProcessingError = (errorMessage: string) => {
    setError(errorMessage)
  }

  return (
    <div>
      <input
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        data-testid="file-input"
      />
      
      {originalImage && (
        <img src={originalImage} alt="Original" data-testid="original-image" />
      )}
      
      {imageFile && (
        <BackgroundRemovalProcessor
          imageFile={imageFile}
          onComplete={handleProcessingComplete}
          onError={handleProcessingError}
        />
      )}
      
      {originalImage && processedImage && (
        <ImageComparison
          originalImage={originalImage}
          processedImage={processedImage}
        />
      )}
      
      {processedImage && (
        <button
          onClick={() => mockDownloadImage(processedImage, 'processed-image.png')}
          data-testid="download-button"
        >
          Download
        </button>
      )}
      
      {error && (
        <div data-testid="error-message">{error}</div>
      )}
    </div>
  )
}

describe('Background Removal Workflow Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock URL.createObjectURL for image display
    global.URL.createObjectURL = vi.fn(() => 'mock-blob-url')
    global.URL.revokeObjectURL = vi.fn()
    
    // Mock FileReader
    const mockFileReader = {
      onload: null as ((event: any) => void) | null,
      readAsDataURL: vi.fn(),
      result: null as string | null,
    }
    
    global.FileReader = vi.fn(() => mockFileReader) as any
    
    // Auto-trigger FileReader onload
    mockFileReader.readAsDataURL = vi.fn().mockImplementation(() => {
      setTimeout(() => {
        mockFileReader.result = 'data:image/jpeg;base64,mock-data'
        if (mockFileReader.onload) {
          mockFileReader.onload({ target: { result: mockFileReader.result } })
        }
      }, 0)
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Complete Success Workflow', () => {
    it('should complete full workflow from upload to download', async () => {
      // Mock successful background removal
      mockRemoveBackground.mockResolvedValue({
        success: true,
        processedImageUrl: 'blob:processed-image',
        processingTime: 2500
      })

      render(<WorkflowTestComponent />)

      // Step 1: Upload image
      const fileInput = screen.getByTestId('file-input')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      fireEvent.change(fileInput, { target: { files: [mockFile] } })

      // Wait for original image to display
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Step 2: Process background removal
      const removeButton = screen.getByRole('button', { name: /remove background/i })
      fireEvent.click(removeButton)

      // Wait for processing to complete
      await waitFor(() => {
        expect(screen.getByText(/background removed successfully/i)).toBeInTheDocument()
      }, { timeout: 5000 })

      // Step 3: Verify image comparison is displayed
      await waitFor(() => {
        expect(screen.getByText('Original')).toBeInTheDocument()
        expect(screen.getByText('Background Removed')).toBeInTheDocument()
      })

      // Step 4: Download processed image
      const downloadButton = screen.getByTestId('download-button')
      fireEvent.click(downloadButton)

      expect(mockDownloadImage).toHaveBeenCalledWith('blob:processed-image', 'processed-image.png')
    })

    it('should handle multiple image uploads in sequence', async () => {
      mockRemoveBackground.mockResolvedValue({
        success: true,
        processedImageUrl: 'blob:processed-image',
        processingTime: 2000
      })

      render(<WorkflowTestComponent />)

      // Upload first image
      const fileInput = screen.getByTestId('file-input')
      const firstFile = new File(['test1'], 'test1.jpg', { type: 'image/jpeg' })
      
      fireEvent.change(fileInput, { target: { files: [firstFile] } })
      
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Process first image
      fireEvent.click(screen.getByRole('button', { name: /remove background/i }))
      
      await waitFor(() => {
        expect(screen.getByText(/background removed successfully/i)).toBeInTheDocument()
      }, { timeout: 5000 })

      // Upload second image
      const secondFile = new File(['test2'], 'test2.png', { type: 'image/png' })
      fireEvent.change(fileInput, { target: { files: [secondFile] } })

      // Should reset and show new image
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Process second image
      fireEvent.click(screen.getByRole('button', { name: /remove background/i }))
      
      await waitFor(() => {
        expect(screen.getByText(/background removed successfully/i)).toBeInTheDocument()
      }, { timeout: 5000 })

      expect(mockRemoveBackground).toHaveBeenCalledTimes(2)
    })
  })

  describe('Error Recovery Workflow', () => {
    it('should handle service error with retry workflow', async () => {
      // First call fails, second succeeds
      mockRemoveBackground
        .mockRejectedValueOnce(new Error('Service temporarily unavailable'))
        .mockResolvedValueOnce({
          success: true,
          processedImageUrl: 'blob:processed-image',
          processingTime: 3000
        })

      render(<WorkflowTestComponent />)

      // Upload image
      const fileInput = screen.getByTestId('file-input')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      fireEvent.change(fileInput, { target: { files: [mockFile] } })
      
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Process image (will fail first time)
      fireEvent.click(screen.getByRole('button', { name: /remove background/i }))

      // Wait for error to appear
      await waitFor(() => {
        expect(screen.getByText(/retry/i)).toBeInTheDocument()
      })

      // Click retry
      fireEvent.click(screen.getByText(/retry/i))

      // Should succeed on retry
      await waitFor(() => {
        expect(screen.getByText(/background removed successfully/i)).toBeInTheDocument()
      }, { timeout: 5000 })

      expect(mockRemoveBackground).toHaveBeenCalledTimes(2)
    })

    it('should handle validation error workflow', async () => {
      render(<WorkflowTestComponent />)

      // Upload invalid file type
      const fileInput = screen.getByTestId('file-input')
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' })
      
      fireEvent.change(fileInput, { target: { files: [invalidFile] } })
      
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Mock validation error
      mockRemoveBackground.mockRejectedValue(new Error('Invalid file format'))

      // Process image
      fireEvent.click(screen.getByRole('button', { name: /remove background/i }))

      // Should show error message
      await waitFor(() => {
        expect(screen.getByTestId('error-message')).toBeInTheDocument()
      })

      // Should not show retry for validation errors
      expect(screen.queryByText(/retry/i)).not.toBeInTheDocument()
    })
  })

  describe('Performance Workflow', () => {
    it('should handle large image processing workflow', async () => {
      // Mock slower processing for large image
      mockRemoveBackground.mockImplementation(() => 
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              success: true,
              processedImageUrl: 'blob:large-processed-image',
              processingTime: 8000
            })
          }, 100) // Simulate processing delay
        })
      )

      render(<WorkflowTestComponent />)

      // Upload large image
      const fileInput = screen.getByTestId('file-input')
      const largeFile = new File(['large-image-data'], 'large.jpg', { type: 'image/jpeg' })
      Object.defineProperty(largeFile, 'size', { value: 8 * 1024 * 1024 }) // 8MB
      
      fireEvent.change(fileInput, { target: { files: [largeFile] } })
      
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Process image
      fireEvent.click(screen.getByRole('button', { name: /remove background/i }))

      // Should show processing state
      expect(screen.getByText(/removing background/i)).toBeInTheDocument()

      // Wait for completion
      await waitFor(() => {
        expect(screen.getByText(/background removed successfully/i)).toBeInTheDocument()
      }, { timeout: 10000 })

      expect(mockRemoveBackground).toHaveBeenCalledWith(largeFile)
    })
  })

  describe('State Management Workflow', () => {
    it('should maintain proper state throughout workflow', async () => {
      mockRemoveBackground.mockResolvedValue({
        success: true,
        processedImageUrl: 'blob:processed-image',
        processingTime: 2000
      })

      render(<WorkflowTestComponent />)

      // Initial state - no images
      expect(screen.queryByTestId('original-image')).not.toBeInTheDocument()
      expect(screen.queryByText('Original')).not.toBeInTheDocument()
      expect(screen.queryByTestId('download-button')).not.toBeInTheDocument()

      // Upload image - should show original
      const fileInput = screen.getByTestId('file-input')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      fireEvent.change(fileInput, { target: { files: [mockFile] } })
      
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Should show remove background button
      expect(screen.getByRole('button', { name: /remove background/i })).toBeInTheDocument()
      expect(screen.queryByText('Original')).not.toBeInTheDocument() // No comparison yet
      expect(screen.queryByTestId('download-button')).not.toBeInTheDocument()

      // Process image
      fireEvent.click(screen.getByRole('button', { name: /remove background/i }))

      // During processing
      await waitFor(() => {
        expect(screen.getByText(/removing background/i)).toBeInTheDocument()
      })

      // After processing - should show comparison and download
      await waitFor(() => {
        expect(screen.getByText('Original')).toBeInTheDocument()
        expect(screen.getByText('Background Removed')).toBeInTheDocument()
        expect(screen.getByTestId('download-button')).toBeInTheDocument()
      }, { timeout: 5000 })
    })
  })
})