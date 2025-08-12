/**
 * Image validation and preprocessing utilities
 * Handles file format validation, size checks, and data conversion
 */

import { ValidationError } from './errors'

// Supported image formats
export const SUPPORTED_FORMATS = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'] as const
export type SupportedFormat = typeof SUPPORTED_FORMATS[number]

// File size limits (in bytes)
export const MAX_FILE_SIZE = 12 * 1024 * 1024 // 12MB
export const MIN_FILE_SIZE = 1024 // 1KB

// Image dimension limits
export const MIN_DIMENSIONS = { width: 50, height: 50 }
export const MAX_DIMENSIONS = { width: 10000, height: 10000 }

export interface ImageValidationResult {
  isValid: boolean
  errors: string[]
  warnings: string[]
  format?: SupportedFormat
  size?: number
  dimensions?: { width: number; height: number }
}

export interface ImageDimensions {
  width: number
  height: number
}

/**
 * Validates if the file format is supported
 */
export function validateFileFormat(file: File): { isValid: boolean; error?: string } {
  if (!SUPPORTED_FORMATS.includes(file.type as SupportedFormat)) {
    return {
      isValid: false,
      error: `Unsupported file format: ${file.type}. Please use JPEG, PNG, or WebP format.`
    }
  }
  return { isValid: true }
}

/**
 * Validates file size against limits
 */
export function validateFileSize(file: File): { isValid: boolean; error?: string } {
  if (file.size > MAX_FILE_SIZE) {
    const maxSizeMB = Math.round(MAX_FILE_SIZE / (1024 * 1024))
    const fileSizeMB = Math.round(file.size / (1024 * 1024))
    return {
      isValid: false,
      error: `File size too large: ${fileSizeMB}MB. Maximum allowed size is ${maxSizeMB}MB.`
    }
  }
  
  if (file.size < MIN_FILE_SIZE) {
    return {
      isValid: false,
      error: `File size too small: ${file.size} bytes. Minimum size is ${MIN_FILE_SIZE} bytes.`
    }
  }
  
  return { isValid: true }
}

/**
 * Detects image dimensions from a File object
 */
export function detectImageDimensions(file: File): Promise<ImageDimensions> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight
      })
    }
    
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new ValidationError('Failed to load image for dimension detection'))
    }
    
    img.src = url
  })
}

/**
 * Validates image dimensions
 */
export function validateImageDimensions(dimensions: ImageDimensions): { isValid: boolean; error?: string } {
  if (dimensions.width < MIN_DIMENSIONS.width || dimensions.height < MIN_DIMENSIONS.height) {
    return {
      isValid: false,
      error: `Image too small: ${dimensions.width}x${dimensions.height}. Minimum size is ${MIN_DIMENSIONS.width}x${MIN_DIMENSIONS.height}.`
    }
  }
  
  if (dimensions.width > MAX_DIMENSIONS.width || dimensions.height > MAX_DIMENSIONS.height) {
    return {
      isValid: false,
      error: `Image too large: ${dimensions.width}x${dimensions.height}. Maximum size is ${MAX_DIMENSIONS.width}x${MAX_DIMENSIONS.height}.`
    }
  }
  
  return { isValid: true }
}

/**
 * Converts a File object to a data URL
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (event) => {
      if (event.target?.result && typeof event.target.result === 'string') {
        resolve(event.target.result)
      } else {
        reject(new ValidationError('Failed to convert file to data URL'))
      }
    }
    
    reader.onerror = () => {
      reject(new ValidationError('Error reading file'))
    }
    
    reader.readAsDataURL(file)
  })
}

/**
 * Converts a data URL to a File object
 */
export function dataUrlToFile(dataUrl: string, filename: string = 'image.png'): File {
  const arr = dataUrl.split(',')
  const mimeMatch = arr[0].match(/:(.*?);/)
  
  if (!mimeMatch) {
    throw new ValidationError('Invalid data URL format')
  }
  
  const mime = mimeMatch[1]
  const bstr = atob(arr[1])
  let n = bstr.length
  const u8arr = new Uint8Array(n)
  
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n)
  }
  
  return new File([u8arr], filename, { type: mime })
}

/**
 * Comprehensive image validation function
 */
export async function validateImage(file: File): Promise<ImageValidationResult> {
  const result: ImageValidationResult = {
    isValid: true,
    errors: [],
    warnings: []
  }
  
  // Validate file format
  const formatValidation = validateFileFormat(file)
  if (!formatValidation.isValid) {
    result.isValid = false
    result.errors.push(formatValidation.error!)
    return result
  }
  result.format = file.type as SupportedFormat
  
  // Validate file size
  const sizeValidation = validateFileSize(file)
  if (!sizeValidation.isValid) {
    result.isValid = false
    result.errors.push(sizeValidation.error!)
    return result
  }
  result.size = file.size
  
  try {
    // Detect and validate dimensions
    const dimensions = await detectImageDimensions(file)
    result.dimensions = dimensions
    
    const dimensionValidation = validateImageDimensions(dimensions)
    if (!dimensionValidation.isValid) {
      result.isValid = false
      result.errors.push(dimensionValidation.error!)
      return result
    }
    
    // Add warnings for edge cases
    if (file.size > 8 * 1024 * 1024) { // 8MB
      result.warnings.push('Large file size may result in slower processing')
    }
    
    if (dimensions.width > 4000 || dimensions.height > 4000) {
      result.warnings.push('High resolution image may take longer to process')
    }
    
    const aspectRatio = dimensions.width / dimensions.height
    if (aspectRatio > 3 || aspectRatio < 0.33) {
      result.warnings.push('Unusual aspect ratio may affect background removal quality')
    }
    
  } catch (error) {
    result.isValid = false
    result.errors.push(error instanceof Error ? error.message : 'Failed to validate image dimensions')
  }
  
  return result
}

/**
 * Utility function to get file extension from filename
 */
export function getFileExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts.pop()?.toLowerCase() || '' : ''
}

/**
 * Utility function to get MIME type from file extension
 */
export function getMimeTypeFromExtension(extension: string): string | null {
  const mimeTypes: Record<string, string> = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'webp': 'image/webp'
  }
  
  return mimeTypes[extension.toLowerCase()] || null
}

/**
 * Utility function to format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}