/**
 * Unit tests for image validation and preprocessing utilities
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  validateFileFormat,
  validateFileSize,
  detectImageDimensions,
  validateImageDimensions,
  fileToDataUrl,
  dataUrlToFile,
  validateImage,
  getFileExtension,
  getMimeTypeFromExtension,
  formatFileSize,
  SUPPORTED_FORMATS,
  MAX_FILE_SIZE,
  MIN_FILE_SIZE,
  MIN_DIMENSIONS,
  MAX_DIMENSIONS,
  type ImageDimensions,
} from '../validation'
import { ValidationError } from '../errors'

// Mock File constructor for testing
const createMockFile = (
  content: string = 'mock file content',
  filename: string = 'test.jpg',
  type: string = 'image/jpeg',
  size?: number
): File => {
  const blob = new Blob([content], { type })
  const file = new File([blob], filename, { type })
  
  // Override size if specified
  if (size !== undefined) {
    Object.defineProperty(file, 'size', { value: size, writable: false })
  }
  
  return file
}

// Mock Image constructor for dimension testing
const mockImage = () => {
  const mockImg = {
    onload: null as (() => void) | null,
    onerror: null as (() => void) | null,
    src: '',
    naturalWidth: 800,
    naturalHeight: 600,
  }
  
  global.Image = vi.fn(() => mockImg) as any
  global.URL.createObjectURL = vi.fn(() => 'mock-url')
  global.URL.revokeObjectURL = vi.fn()
  
  return mockImg
}

// Mock FileReader for data URL testing
const mockFileReader = () => {
  const mockReader = {
    onload: null as ((event: any) => void) | null,
    onerror: null as (() => void) | null,
    readAsDataURL: vi.fn(),
    result: null as string | null,
  }
  
  global.FileReader = vi.fn(() => mockReader) as any
  
  return mockReader
}

describe('validateFileFormat', () => {
  it('should accept supported JPEG format', () => {
    const file = createMockFile('content', 'test.jpg', 'image/jpeg')
    const result = validateFileFormat(file)
    
    expect(result.isValid).toBe(true)
    expect(result.error).toBeUndefined()
  })
  
  it('should accept supported PNG format', () => {
    const file = createMockFile('content', 'test.png', 'image/png')
    const result = validateFileFormat(file)
    
    expect(result.isValid).toBe(true)
    expect(result.error).toBeUndefined()
  })
  
  it('should accept supported WebP format', () => {
    const file = createMockFile('content', 'test.webp', 'image/webp')
    const result = validateFileFormat(file)
    
    expect(result.isValid).toBe(true)
    expect(result.error).toBeUndefined()
  })
  
  it('should reject unsupported format', () => {
    const file = createMockFile('content', 'test.gif', 'image/gif')
    const result = validateFileFormat(file)
    
    expect(result.isValid).toBe(false)
    expect(result.error).toContain('Unsupported file format')
    expect(result.error).toContain('image/gif')
  })
  
  it('should provide helpful error message with supported formats', () => {
    const file = createMockFile('content', 'test.bmp', 'image/bmp')
    const result = validateFileFormat(file)
    
    expect(result.error).toContain('Please use JPEG, PNG, or WebP format')
  })
})

describe('validateFileSize', () => {
  it('should accept file within size limits', () => {
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 5 * 1024 * 1024) // 5MB
    const result = validateFileSize(file)
    
    expect(result.isValid).toBe(true)
    expect(result.error).toBeUndefined()
  })
  
  it('should reject file too large', () => {
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 15 * 1024 * 1024) // 15MB
    const result = validateFileSize(file)
    
    expect(result.isValid).toBe(false)
    expect(result.error).toContain('File size too large')
    expect(result.error).toContain('15MB')
    expect(result.error).toContain('12MB')
  })
  
  it('should reject file too small', () => {
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 500) // 500 bytes
    const result = validateFileSize(file)
    
    expect(result.isValid).toBe(false)
    expect(result.error).toContain('File size too small')
    expect(result.error).toContain('500 bytes')
  })
  
  it('should accept minimum file size', () => {
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', MIN_FILE_SIZE)
    const result = validateFileSize(file)
    
    expect(result.isValid).toBe(true)
  })
  
  it('should accept maximum file size', () => {
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', MAX_FILE_SIZE)
    const result = validateFileSize(file)
    
    expect(result.isValid).toBe(true)
  })
})

describe('detectImageDimensions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  
  it('should detect image dimensions successfully', async () => {
    const mockImg = mockImage()
    const file = createMockFile()
    
    const dimensionsPromise = detectImageDimensions(file)
    
    // Simulate image load
    setTimeout(() => {
      if (mockImg.onload) mockImg.onload()
    }, 0)
    
    const dimensions = await dimensionsPromise
    
    expect(dimensions).toEqual({ width: 800, height: 600 })
    expect(global.URL.createObjectURL).toHaveBeenCalledWith(file)
    expect(global.URL.revokeObjectURL).toHaveBeenCalled()
  })
  
  it('should handle image load error', async () => {
    const mockImg = mockImage()
    const file = createMockFile()
    
    const dimensionsPromise = detectImageDimensions(file)
    
    // Simulate image error
    setTimeout(() => {
      if (mockImg.onerror) mockImg.onerror()
    }, 0)
    
    await expect(dimensionsPromise).rejects.toThrow(ValidationError)
    await expect(dimensionsPromise).rejects.toThrow('Failed to load image for dimension detection')
    expect(global.URL.revokeObjectURL).toHaveBeenCalled()
  })
})

describe('validateImageDimensions', () => {
  it('should accept valid dimensions', () => {
    const dimensions: ImageDimensions = { width: 800, height: 600 }
    const result = validateImageDimensions(dimensions)
    
    expect(result.isValid).toBe(true)
    expect(result.error).toBeUndefined()
  })
  
  it('should reject dimensions too small', () => {
    const dimensions: ImageDimensions = { width: 30, height: 40 }
    const result = validateImageDimensions(dimensions)
    
    expect(result.isValid).toBe(false)
    expect(result.error).toContain('Image too small')
    expect(result.error).toContain('30x40')
    expect(result.error).toContain(`${MIN_DIMENSIONS.width}x${MIN_DIMENSIONS.height}`)
  })
  
  it('should reject dimensions too large', () => {
    const dimensions: ImageDimensions = { width: 15000, height: 12000 }
    const result = validateImageDimensions(dimensions)
    
    expect(result.isValid).toBe(false)
    expect(result.error).toContain('Image too large')
    expect(result.error).toContain('15000x12000')
    expect(result.error).toContain(`${MAX_DIMENSIONS.width}x${MAX_DIMENSIONS.height}`)
  })
  
  it('should accept minimum dimensions', () => {
    const result = validateImageDimensions(MIN_DIMENSIONS)
    expect(result.isValid).toBe(true)
  })
  
  it('should accept maximum dimensions', () => {
    const result = validateImageDimensions(MAX_DIMENSIONS)
    expect(result.isValid).toBe(true)
  })
})

describe('fileToDataUrl', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  
  it('should convert file to data URL successfully', async () => {
    const mockReader = mockFileReader()
    const file = createMockFile()
    const expectedDataUrl = 'data:image/jpeg;base64,mockdata'
    
    const dataUrlPromise = fileToDataUrl(file)
    
    // Simulate successful read
    setTimeout(() => {
      mockReader.result = expectedDataUrl
      if (mockReader.onload) {
        mockReader.onload({ target: { result: expectedDataUrl } })
      }
    }, 0)
    
    const dataUrl = await dataUrlPromise
    
    expect(dataUrl).toBe(expectedDataUrl)
    expect(mockReader.readAsDataURL).toHaveBeenCalledWith(file)
  })
  
  it('should handle FileReader error', async () => {
    const mockReader = mockFileReader()
    const file = createMockFile()
    
    const dataUrlPromise = fileToDataUrl(file)
    
    // Simulate error
    setTimeout(() => {
      if (mockReader.onerror) mockReader.onerror()
    }, 0)
    
    await expect(dataUrlPromise).rejects.toThrow(ValidationError)
    await expect(dataUrlPromise).rejects.toThrow('Error reading file')
  })
  
  it('should handle invalid result', async () => {
    const mockReader = mockFileReader()
    const file = createMockFile()
    
    const dataUrlPromise = fileToDataUrl(file)
    
    // Simulate invalid result
    setTimeout(() => {
      if (mockReader.onload) {
        mockReader.onload({ target: { result: null } })
      }
    }, 0)
    
    await expect(dataUrlPromise).rejects.toThrow(ValidationError)
    await expect(dataUrlPromise).rejects.toThrow('Failed to convert file to data URL')
  })
})

describe('dataUrlToFile', () => {
  it('should convert data URL to file successfully', () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
    const filename = 'test.png'
    
    const file = dataUrlToFile(dataUrl, filename)
    
    expect(file).toBeInstanceOf(File)
    expect(file.name).toBe(filename)
    expect(file.type).toBe('image/png')
    expect(file.size).toBeGreaterThan(0)
  })
  
  it('should use default filename when not provided', () => {
    const dataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/8A8A'
    
    const file = dataUrlToFile(dataUrl)
    
    expect(file.name).toBe('image.png')
    expect(file.type).toBe('image/jpeg')
  })
  
  it('should throw error for invalid data URL', () => {
    const invalidDataUrl = 'invalid-data-url'
    
    expect(() => dataUrlToFile(invalidDataUrl)).toThrow(ValidationError)
    expect(() => dataUrlToFile(invalidDataUrl)).toThrow('Invalid data URL format')
  })
})

describe('validateImage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  
  it('should validate image successfully with no warnings', async () => {
    const mockImg = mockImage()
    mockImg.naturalWidth = 800
    mockImg.naturalHeight = 600
    
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 2 * 1024 * 1024) // 2MB
    
    const validationPromise = validateImage(file)
    
    // Simulate image load
    setTimeout(() => {
      if (mockImg.onload) mockImg.onload()
    }, 0)
    
    const result = await validationPromise
    
    expect(result.isValid).toBe(true)
    expect(result.errors).toHaveLength(0)
    expect(result.warnings).toHaveLength(0)
    expect(result.format).toBe('image/jpeg')
    expect(result.size).toBe(2 * 1024 * 1024)
    expect(result.dimensions).toEqual({ width: 800, height: 600 })
  })
  
  it('should add warning for large file size', async () => {
    const mockImg = mockImage()
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 10 * 1024 * 1024) // 10MB
    
    const validationPromise = validateImage(file)
    
    setTimeout(() => {
      if (mockImg.onload) mockImg.onload()
    }, 0)
    
    const result = await validationPromise
    
    expect(result.isValid).toBe(true)
    expect(result.warnings).toContain('Large file size may result in slower processing')
  })
  
  it('should add warning for high resolution', async () => {
    const mockImg = mockImage()
    mockImg.naturalWidth = 5000
    mockImg.naturalHeight = 4000
    
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 2 * 1024 * 1024)
    
    const validationPromise = validateImage(file)
    
    setTimeout(() => {
      if (mockImg.onload) mockImg.onload()
    }, 0)
    
    const result = await validationPromise
    
    expect(result.isValid).toBe(true)
    expect(result.warnings).toContain('High resolution image may take longer to process')
  })
  
  it('should add warning for unusual aspect ratio', async () => {
    const mockImg = mockImage()
    mockImg.naturalWidth = 1000
    mockImg.naturalHeight = 200 // 5:1 aspect ratio
    
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 2 * 1024 * 1024)
    
    const validationPromise = validateImage(file)
    
    setTimeout(() => {
      if (mockImg.onload) mockImg.onload()
    }, 0)
    
    const result = await validationPromise
    
    expect(result.isValid).toBe(true)
    expect(result.warnings).toContain('Unusual aspect ratio may affect background removal quality')
  })
  
  it('should fail validation for unsupported format', async () => {
    const file = createMockFile('content', 'test.gif', 'image/gif', 2 * 1024 * 1024)
    
    const result = await validateImage(file)
    
    expect(result.isValid).toBe(false)
    expect(result.errors).toContain('Unsupported file format: image/gif. Please use JPEG, PNG, or WebP format.')
  })
  
  it('should fail validation for file too large', async () => {
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 15 * 1024 * 1024) // 15MB
    
    const result = await validateImage(file)
    
    expect(result.isValid).toBe(false)
    expect(result.errors[0]).toContain('File size too large')
  })
  
  it('should fail validation for dimensions too small', async () => {
    const mockImg = mockImage()
    mockImg.naturalWidth = 30
    mockImg.naturalHeight = 40
    
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 2 * 1024 * 1024)
    
    const validationPromise = validateImage(file)
    
    setTimeout(() => {
      if (mockImg.onload) mockImg.onload()
    }, 0)
    
    const result = await validationPromise
    
    expect(result.isValid).toBe(false)
    expect(result.errors[0]).toContain('Image too small')
  })
  
  it('should handle dimension detection error', async () => {
    const mockImg = mockImage()
    const file = createMockFile('content', 'test.jpg', 'image/jpeg', 2 * 1024 * 1024)
    
    const validationPromise = validateImage(file)
    
    setTimeout(() => {
      if (mockImg.onerror) mockImg.onerror()
    }, 0)
    
    const result = await validationPromise
    
    expect(result.isValid).toBe(false)
    expect(result.errors[0]).toContain('Failed to load image for dimension detection')
  })
})

describe('getFileExtension', () => {
  it('should extract file extension correctly', () => {
    expect(getFileExtension('image.jpg')).toBe('jpg')
    expect(getFileExtension('photo.jpeg')).toBe('jpeg')
    expect(getFileExtension('picture.png')).toBe('png')
    expect(getFileExtension('graphic.webp')).toBe('webp')
  })
  
  it('should handle files with multiple dots', () => {
    expect(getFileExtension('my.image.file.jpg')).toBe('jpg')
  })
  
  it('should handle files without extension', () => {
    expect(getFileExtension('filename')).toBe('')
  })
  
  it('should return lowercase extension', () => {
    expect(getFileExtension('IMAGE.JPG')).toBe('jpg')
  })
})

describe('getMimeTypeFromExtension', () => {
  it('should return correct MIME types', () => {
    expect(getMimeTypeFromExtension('jpg')).toBe('image/jpeg')
    expect(getMimeTypeFromExtension('jpeg')).toBe('image/jpeg')
    expect(getMimeTypeFromExtension('png')).toBe('image/png')
    expect(getMimeTypeFromExtension('webp')).toBe('image/webp')
  })
  
  it('should handle uppercase extensions', () => {
    expect(getMimeTypeFromExtension('JPG')).toBe('image/jpeg')
    expect(getMimeTypeFromExtension('PNG')).toBe('image/png')
  })
  
  it('should return null for unsupported extensions', () => {
    expect(getMimeTypeFromExtension('gif')).toBeNull()
    expect(getMimeTypeFromExtension('bmp')).toBeNull()
    expect(getMimeTypeFromExtension('svg')).toBeNull()
  })
})

describe('formatFileSize', () => {
  it('should format bytes correctly', () => {
    expect(formatFileSize(0)).toBe('0 Bytes')
    expect(formatFileSize(500)).toBe('500 Bytes')
    expect(formatFileSize(1023)).toBe('1023 Bytes')
  })
  
  it('should format kilobytes correctly', () => {
    expect(formatFileSize(1024)).toBe('1 KB')
    expect(formatFileSize(1536)).toBe('1.5 KB')
    expect(formatFileSize(1024 * 1023)).toBe('1023 KB')
  })
  
  it('should format megabytes correctly', () => {
    expect(formatFileSize(1024 * 1024)).toBe('1 MB')
    expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.5 MB')
    expect(formatFileSize(1024 * 1024 * 1023)).toBe('1023 MB')
  })
  
  it('should format gigabytes correctly', () => {
    expect(formatFileSize(1024 * 1024 * 1024)).toBe('1 GB')
    expect(formatFileSize(1024 * 1024 * 1024 * 1.5)).toBe('1.5 GB')
  })
})