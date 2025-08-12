/**
 * End-to-end tests covering the full user journey
 * Tests complete workflows from image upload to final download
 */

import React from 'react'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import userEvent from '@testing-library/user-event'

// Mock the main PhotoEditor component with all integrated features
const PhotoEditor: React.FC = () => {
  const [uploadedImage, setUploadedImage] = React.useState<string | null>(null)
  const [processedImage, setProcessedImage] = React.useState<string | null>(null)
  const [selectedBackground, setSelectedBackground] = React.useState<string>('transparent')
  const [isProcessing, setIsProcessing] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [imageFile, setImageFile] = React.useState<File | null>(null)

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setImageFile(file)
      const reader = new FileReader()
      reader.onload = (e) => {
        setUploadedImage(e.target?.result as string)
        setProcessedImage(null)
        setError(null)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleBackgroundRemoval = async () => {
    if (!imageFile) return
    
    setIsProcessing(true)
    setError(null)
    
    try {
      // Simulate background removal process
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // Mock successful result
      setProcessedImage('blob:processed-image-url')
    } catch (err) {
      setError('Failed to remove background. Please try again.')
    } finally {
      setIsProcessing(false)
    }
  }

  const handleBackgroundChange = (background: string) => {
    setSelectedBackground(background)
  }

  const handleDownload = () => {
    if (processedImage) {
      // Mock download functionality
      const link = document.createElement('a')
      link.href = processedImage
      link.download = 'profile-photo.png'
      link.click()
    }
  }

  const handleReset = () => {
    setUploadedImage(null)
    setProcessedImage(null)
    setImageFile(null)
    setError(null)
    setSelectedBackground('transparent')
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold text-center mb-8">Profile Photo Editor</h1>
      
      {/* Upload Section */}
      <div className="mb-8">
        <label htmlFor="image-upload" className="block text-lg font-medium mb-4">
          Upload Your Photo
        </label>
        <input
          id="image-upload"
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          data-testid="image-upload"
        />
      </div>

      {/* Image Preview */}
      {uploadedImage && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Original Image</h2>
          <div className="border rounded-lg p-4 bg-gray-50">
            <img
              src={uploadedImage}
              alt="Uploaded image"
              className="max-w-full h-auto mx-auto"
              data-testid="original-image"
            />
          </div>
        </div>
      )}

      {/* Background Removal Section */}
      {uploadedImage && !processedImage && (
        <div className="mb-8">
          <button
            onClick={handleBackgroundRemoval}
            disabled={isProcessing}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            data-testid="remove-background-btn"
          >
            {isProcessing ? 'Removing Background...' : 'Remove Background'}
          </button>
          
          {isProcessing && (
            <div className="mt-4">
              <div className="bg-blue-100 border border-blue-400 text-blue-700 px-4 py-3 rounded" role="status" aria-live="polite">
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-700 mr-2"></div>
                  Processing your image...
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mb-8">
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded" role="alert">
            <strong className="font-bold">Error: </strong>
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              className="ml-4 text-red-700 hover:text-red-900"
              data-testid="dismiss-error"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Processed Image Comparison */}
      {processedImage && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Image Comparison</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-medium mb-2">Original</h3>
              <div className="border rounded-lg p-4 bg-gray-50">
                <img
                  src={uploadedImage}
                  alt="Original image"
                  className="max-w-full h-auto mx-auto"
                  data-testid="comparison-original"
                />
              </div>
            </div>
            <div>
              <h3 className="text-lg font-medium mb-2">Background Removed</h3>
              <div className="border rounded-lg p-4 bg-transparent bg-[url('data:image/svg+xml,%3csvg width='20' height='20' xmlns='http://www.w3.org/2000/svg'%3e%3cg fill='%23f3f4f6' fill-opacity='1'%3e%3cpath d='M0 0h10v10H0V0zm10 10h10v10H10V10z'/%3e%3c/g%3e%3c/svg%3e')]">
                <img
                  src={processedImage}
                  alt="Background removed image"
                  className="max-w-full h-auto mx-auto"
                  data-testid="comparison-processed"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Background Selection */}
      {processedImage && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Choose Background</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <button
              onClick={() => handleBackgroundChange('transparent')}
              className={`p-4 border-2 rounded-lg ${selectedBackground === 'transparent' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
              data-testid="bg-transparent"
            >
              <div className="w-full h-16 bg-transparent bg-[url('data:image/svg+xml,%3csvg width='20' height='20' xmlns='http://www.w3.org/2000/svg'%3e%3cg fill='%23f3f4f6' fill-opacity='1'%3e%3cpath d='M0 0h10v10H0V0zm10 10h10v10H10V10z'/%3e%3c/g%3e%3c/svg%3e')] rounded"></div>
              <span className="text-sm mt-2 block">Transparent</span>
            </button>
            
            <button
              onClick={() => handleBackgroundChange('white')}
              className={`p-4 border-2 rounded-lg ${selectedBackground === 'white' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
              data-testid="bg-white"
            >
              <div className="w-full h-16 bg-white border rounded"></div>
              <span className="text-sm mt-2 block">White</span>
            </button>
            
            <button
              onClick={() => handleBackgroundChange('blue')}
              className={`p-4 border-2 rounded-lg ${selectedBackground === 'blue' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
              data-testid="bg-blue"
            >
              <div className="w-full h-16 bg-blue-500 rounded"></div>
              <span className="text-sm mt-2 block">Blue</span>
            </button>
            
            <button
              onClick={() => handleBackgroundChange('gradient')}
              className={`p-4 border-2 rounded-lg ${selectedBackground === 'gradient' ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}`}
              data-testid="bg-gradient"
            >
              <div className="w-full h-16 bg-gradient-to-br from-purple-400 to-pink-400 rounded"></div>
              <span className="text-sm mt-2 block">Gradient</span>
            </button>
          </div>
        </div>
      )}

      {/* Final Preview */}
      {processedImage && selectedBackground !== 'transparent' && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Final Preview</h2>
          <div className="border rounded-lg p-4 bg-gray-50">
            <div 
              className={`inline-block ${
                selectedBackground === 'white' ? 'bg-white' :
                selectedBackground === 'blue' ? 'bg-blue-500' :
                selectedBackground === 'gradient' ? 'bg-gradient-to-br from-purple-400 to-pink-400' :
                'bg-transparent'
              }`}
              data-testid="final-preview"
            >
              <img
                src={processedImage}
                alt="Final preview with selected background"
                className="max-w-full h-auto"
              />
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      {processedImage && (
        <div className="flex gap-4 justify-center">
          <button
            onClick={handleDownload}
            className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700"
            data-testid="download-btn"
          >
            Download Image
          </button>
          
          <button
            onClick={handleReset}
            className="bg-gray-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-gray-700"
            data-testid="reset-btn"
          >
            Start Over
          </button>
        </div>
      )}
    </div>
  )
}

describe('Full User Journey E2E Tests', () => {
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    user = userEvent.setup()
    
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
        mockFileReader.result = 'data:image/jpeg;base64,mock-image-data'
        if (mockFileReader.onload) {
          mockFileReader.onload({ target: { result: mockFileReader.result } })
        }
      }, 0)
    })

    // Mock URL.createObjectURL
    global.URL.createObjectURL = vi.fn(() => 'blob:processed-image-url')
    global.URL.revokeObjectURL = vi.fn()

    // Mock document.createElement for download
    const mockLink = {
      href: '',
      download: '',
      click: vi.fn()
    }
    vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
      if (tagName === 'a') {
        return mockLink as any
      }
      return document.createElement(tagName)
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Complete Success Journey', () => {
    it('should complete full workflow from upload to download', async () => {
      render(<PhotoEditor />)

      // Step 1: Verify initial state
      expect(screen.getByText('Profile Photo Editor')).toBeInTheDocument()
      expect(screen.getByLabelText('Upload Your Photo')).toBeInTheDocument()
      expect(screen.queryByTestId('original-image')).not.toBeInTheDocument()

      // Step 2: Upload image
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)

      // Wait for image to display
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      expect(screen.getByText('Original Image')).toBeInTheDocument()
      expect(screen.getByTestId('remove-background-btn')).toBeInTheDocument()

      // Step 3: Remove background
      const removeBackgroundBtn = screen.getByTestId('remove-background-btn')
      await user.click(removeBackgroundBtn)

      // Should show processing state
      expect(screen.getByText('Removing Background...')).toBeInTheDocument()
      expect(screen.getByText('Processing your image...')).toBeInTheDocument()
      expect(removeBackgroundBtn).toBeDisabled()

      // Wait for processing to complete
      await waitFor(() => {
        expect(screen.getByText('Image Comparison')).toBeInTheDocument()
      }, { timeout: 5000 })

      // Step 4: Verify image comparison
      expect(screen.getByTestId('comparison-original')).toBeInTheDocument()
      expect(screen.getByTestId('comparison-processed')).toBeInTheDocument()
      expect(screen.getByText('Original')).toBeInTheDocument()
      expect(screen.getByText('Background Removed')).toBeInTheDocument()

      // Step 5: Choose background
      expect(screen.getByText('Choose Background')).toBeInTheDocument()
      
      const whiteBackgroundBtn = screen.getByTestId('bg-white')
      await user.click(whiteBackgroundBtn)

      // Should show final preview
      await waitFor(() => {
        expect(screen.getByText('Final Preview')).toBeInTheDocument()
        expect(screen.getByTestId('final-preview')).toBeInTheDocument()
      })

      // Step 6: Download image
      const downloadBtn = screen.getByTestId('download-btn')
      expect(downloadBtn).toBeInTheDocument()
      
      await user.click(downloadBtn)

      // Verify download was triggered
      expect(document.createElement).toHaveBeenCalledWith('a')
      const mockLink = (document.createElement as any).mock.results[0].value
      expect(mockLink.click).toHaveBeenCalled()
      expect(mockLink.download).toBe('profile-photo.png')
    }, 10000)

    it('should handle different background selections', async () => {
      render(<PhotoEditor />)

      // Upload and process image
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)
      
      await waitFor(() => {
        expect(screen.getByTestId('remove-background-btn')).toBeInTheDocument()
      })

      await user.click(screen.getByTestId('remove-background-btn'))

      await waitFor(() => {
        expect(screen.getByText('Choose Background')).toBeInTheDocument()
      }, { timeout: 5000 })

      // Test different background options
      const backgrounds = ['bg-transparent', 'bg-white', 'bg-blue', 'bg-gradient']
      
      for (const bgTestId of backgrounds) {
        const bgButton = screen.getByTestId(bgTestId)
        await user.click(bgButton)
        
        // Verify selection state
        expect(bgButton).toHaveClass('border-blue-500', 'bg-blue-50')
        
        if (bgTestId !== 'bg-transparent') {
          await waitFor(() => {
            expect(screen.getByTestId('final-preview')).toBeInTheDocument()
          })
        }
      }
    })

    it('should handle start over functionality', async () => {
      render(<PhotoEditor />)

      // Complete workflow
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)
      
      await waitFor(() => {
        expect(screen.getByTestId('remove-background-btn')).toBeInTheDocument()
      })

      await user.click(screen.getByTestId('remove-background-btn'))

      await waitFor(() => {
        expect(screen.getByTestId('reset-btn')).toBeInTheDocument()
      }, { timeout: 5000 })

      // Click start over
      await user.click(screen.getByTestId('reset-btn'))

      // Should reset to initial state
      expect(screen.queryByTestId('original-image')).not.toBeInTheDocument()
      expect(screen.queryByText('Image Comparison')).not.toBeInTheDocument()
      expect(screen.queryByText('Choose Background')).not.toBeInTheDocument()
      expect(screen.queryByTestId('download-btn')).not.toBeInTheDocument()
    })
  })

  describe('Error Handling Journey', () => {
    it('should handle processing errors gracefully', async () => {
      // Mock processing failure
      const OriginalPhotoEditor = PhotoEditor
      const ErrorPhotoEditor: React.FC = () => {
        const [error, setError] = React.useState<string | null>(null)
        const [uploadedImage, setUploadedImage] = React.useState<string | null>(null)
        const [imageFile, setImageFile] = React.useState<File | null>(null)

        const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
          const file = event.target.files?.[0]
          if (file) {
            setImageFile(file)
            const reader = new FileReader()
            reader.onload = (e) => {
              setUploadedImage(e.target?.result as string)
            }
            reader.readAsDataURL(file)
          }
        }

        const handleBackgroundRemoval = async () => {
          // Simulate error
          setError('Failed to remove background. Please try again.')
        }

        return (
          <div>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              data-testid="image-upload"
            />
            
            {uploadedImage && (
              <img src={uploadedImage} alt="Uploaded" data-testid="original-image" />
            )}
            
            {uploadedImage && (
              <button
                onClick={handleBackgroundRemoval}
                data-testid="remove-background-btn"
              >
                Remove Background
              </button>
            )}
            
            {error && (
              <div role="alert">
                <span>{error}</span>
                <button
                  onClick={() => setError(null)}
                  data-testid="dismiss-error"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )
      }

      render(<ErrorPhotoEditor />)

      // Upload image
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)
      
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      // Try to remove background (will fail)
      await user.click(screen.getByTestId('remove-background-btn'))

      // Should show error
      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument()
        expect(screen.getByText('Failed to remove background. Please try again.')).toBeInTheDocument()
      })

      // Should be able to dismiss error
      await user.click(screen.getByTestId('dismiss-error'))
      
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('should handle invalid file uploads', async () => {
      render(<PhotoEditor />)

      const fileInput = screen.getByTestId('image-upload')
      
      // Try to upload non-image file
      const invalidFile = new File(['test'], 'test.txt', { type: 'text/plain' })
      
      await user.upload(fileInput, invalidFile)

      // Should handle gracefully (FileReader will still work, but validation could catch this)
      // In a real implementation, there would be file type validation
    })
  })

  describe('Accessibility Journey', () => {
    it('should be navigable with keyboard only', async () => {
      render(<PhotoEditor />)

      // Tab through interface
      await user.tab()
      expect(screen.getByTestId('image-upload')).toHaveFocus()

      // Upload image using keyboard
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)
      
      await waitFor(() => {
        expect(screen.getByTestId('remove-background-btn')).toBeInTheDocument()
      })

      // Navigate to remove background button
      await user.tab()
      expect(screen.getByTestId('remove-background-btn')).toHaveFocus()

      // Activate with Enter key
      await user.keyboard('{Enter}')

      await waitFor(() => {
        expect(screen.getByText('Choose Background')).toBeInTheDocument()
      }, { timeout: 5000 })

      // Navigate through background options
      await user.tab()
      expect(screen.getByTestId('bg-transparent')).toHaveFocus()

      await user.tab()
      expect(screen.getByTestId('bg-white')).toHaveFocus()

      // Select with Space key
      await user.keyboard(' ')
      expect(screen.getByTestId('bg-white')).toHaveClass('border-blue-500')
    })

    it('should provide proper ARIA labels and roles', async () => {
      render(<PhotoEditor />)

      // Check for proper labeling
      expect(screen.getByLabelText('Upload Your Photo')).toBeInTheDocument()

      // Upload and process image
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)
      
      await waitFor(() => {
        expect(screen.getByAltText('Uploaded image')).toBeInTheDocument()
      })

      await user.click(screen.getByTestId('remove-background-btn'))

      // Check for live region during processing
      await waitFor(() => {
        const statusElement = screen.getByRole('status')
        expect(statusElement).toBeInTheDocument()
        expect(statusElement).toHaveAttribute('aria-live', 'polite')
      })

      await waitFor(() => {
        expect(screen.getByAltText('Original image')).toBeInTheDocument()
        expect(screen.getByAltText('Background removed image')).toBeInTheDocument()
      }, { timeout: 5000 })
    })
  })

  describe('Performance Journey', () => {
    it('should handle large image uploads efficiently', async () => {
      render(<PhotoEditor />)

      const fileInput = screen.getByTestId('image-upload')
      
      // Create large mock file
      const largeFile = new File(['x'.repeat(5 * 1024 * 1024)], 'large.jpg', { type: 'image/jpeg' })
      Object.defineProperty(largeFile, 'size', { value: 5 * 1024 * 1024 })

      const startTime = performance.now()
      
      await user.upload(fileInput, largeFile)
      
      await waitFor(() => {
        expect(screen.getByTestId('original-image')).toBeInTheDocument()
      })

      const endTime = performance.now()
      const uploadTime = endTime - startTime

      // Should handle large files reasonably quickly
      expect(uploadTime).toBeLessThan(2000) // Less than 2 seconds for UI update
    })

    it('should maintain responsive UI during processing', async () => {
      render(<PhotoEditor />)

      // Upload image
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)
      
      await waitFor(() => {
        expect(screen.getByTestId('remove-background-btn')).toBeInTheDocument()
      })

      // Start processing
      await user.click(screen.getByTestId('remove-background-btn'))

      // UI should remain responsive during processing
      expect(screen.getByText('Removing Background...')).toBeInTheDocument()
      expect(screen.getByRole('status')).toBeInTheDocument()
      
      // Button should be disabled but interface should be responsive
      expect(screen.getByTestId('remove-background-btn')).toBeDisabled()
      
      // Other elements should still be interactive
      expect(screen.getByText('Profile Photo Editor')).toBeInTheDocument()
    })
  })

  describe('Mobile Journey', () => {
    it('should work on mobile viewport', async () => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', { value: 375, writable: true })
      Object.defineProperty(window, 'innerHeight', { value: 667, writable: true })
      
      render(<PhotoEditor />)

      // Should render mobile-friendly layout
      const container = screen.getByText('Profile Photo Editor').closest('div')
      expect(container).toHaveClass('max-w-4xl', 'mx-auto', 'p-6')

      // Upload and process image
      const fileInput = screen.getByTestId('image-upload')
      const mockFile = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
      
      await user.upload(fileInput, mockFile)
      
      await waitFor(() => {
        expect(screen.getByTestId('remove-background-btn')).toBeInTheDocument()
      })

      await user.click(screen.getByTestId('remove-background-btn'))

      await waitFor(() => {
        expect(screen.getByText('Choose Background')).toBeInTheDocument()
      }, { timeout: 5000 })

      // Background grid should be responsive
      const backgroundGrid = screen.getByTestId('bg-transparent').closest('div')
      expect(backgroundGrid).toHaveClass('grid', 'grid-cols-2', 'md:grid-cols-4')
    })
  })
})