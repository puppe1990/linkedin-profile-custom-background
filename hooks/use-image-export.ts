/**
 * React hook for managing image export with progress feedback
 */

import { useState, useCallback } from 'react'
import {
  imageExporter,
  createBackgroundConfig,
  type ExportOptions,
  type ExportProgress,
  type ExportResult,
} from '@/lib/background-removal'

export interface UseImageExportOptions {
  onSuccess?: (result: ExportResult) => void
  onError?: (error: string) => void
  onProgress?: (progress: ExportProgress) => void
}

export interface UseImageExportReturn {
  isExporting: boolean
  progress: ExportProgress | null
  error: string | null
  exportWithBackground: (
    processedImageUrl: string,
    backgroundOption: any,
    options?: ExportOptions
  ) => Promise<void>
  exportTransparent: (
    processedImageUrl: string,
    options?: ExportOptions
  ) => Promise<void>
  clearError: () => void
}

/**
 * Hook for managing image export operations
 */
export function useImageExport(options: UseImageExportOptions = {}): UseImageExportReturn {
  const { onSuccess, onError, onProgress } = options

  const [isExporting, setIsExporting] = useState(false)
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleProgress = useCallback((progressData: ExportProgress) => {
    setProgress(progressData)
    onProgress?.(progressData)
  }, [onProgress])

  const handleSuccess = useCallback((result: ExportResult) => {
    setIsExporting(false)
    setProgress(null)
    setError(null)
    onSuccess?.(result)
  }, [onSuccess])

  const handleError = useCallback((errorMessage: string) => {
    setIsExporting(false)
    setProgress(null)
    setError(errorMessage)
    onError?.(errorMessage)
  }, [onError])

  const exportWithBackground = useCallback(async (
    processedImageUrl: string,
    backgroundOption: any,
    exportOptions: ExportOptions = {}
  ) => {
    if (isExporting) return

    try {
      setIsExporting(true)
      setError(null)
      setProgress(null)

      const backgroundConfig = createBackgroundConfig(backgroundOption)
      
      const result = await imageExporter.exportWithBackground(
        processedImageUrl,
        backgroundConfig,
        {
          format: 'png',
          maintainTransparency: backgroundOption.id === 'none',
          originalResolution: true,
          ...exportOptions,
        },
        handleProgress
      )

      if (result.success) {
        handleSuccess(result)
      } else {
        handleError(result.error || 'Export failed')
      }
    } catch (err) {
      handleError(err instanceof Error ? err.message : 'Export failed')
    }
  }, [isExporting, handleProgress, handleSuccess, handleError])

  const exportTransparent = useCallback(async (
    processedImageUrl: string,
    exportOptions: ExportOptions = {}
  ) => {
    if (isExporting) return

    try {
      setIsExporting(true)
      setError(null)
      setProgress(null)

      const result = await imageExporter.exportTransparent(
        processedImageUrl,
        {
          format: 'png',
          maintainTransparency: true,
          originalResolution: true,
          ...exportOptions,
        },
        handleProgress
      )

      if (result.success) {
        handleSuccess(result)
      } else {
        handleError(result.error || 'Transparent export failed')
      }
    } catch (err) {
      handleError(err instanceof Error ? err.message : 'Transparent export failed')
    }
  }, [isExporting, handleProgress, handleSuccess, handleError])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
    isExporting,
    progress,
    error,
    exportWithBackground,
    exportTransparent,
    clearError,
  }
}