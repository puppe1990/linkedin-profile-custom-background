"use client"

import React, { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ErrorDisplay } from '@/components/ui/error-display'
import { Sparkles, AlertCircle, RefreshCw } from 'lucide-react'
import { 
  RemoveBgService,
  BackgroundRemovalResult,
  ImageProcessingState,
  BackgroundRemovalError,
  ErrorHandler
} from '@/lib/background-removal'

interface BackgroundRemovalProcessorProps {
  imageFile: File | null
  onComplete: (result: BackgroundRemovalResult) => void
  onError: (error: string) => void
  onStart?: () => void
  disabled?: boolean
  className?: string
  enableFallback?: boolean
  showErrorDetails?: boolean
}

export function BackgroundRemovalProcessor({
  imageFile,
  onComplete,
  onError,
  onStart,
  disabled = false,
  className = '',
  enableFallback = true,
  showErrorDetails = false
}: BackgroundRemovalProcessorProps) {
  const [processingState, setProcessingState] = useState<ImageProcessingState>({
    isProcessing: false,
    progress: 0,
    error: undefined,
    result: undefined
  })

  const [retryCount, setRetryCount] = useState(0)
  const [currentService, setCurrentService] = useState<'removebg' | 'fallback'>('removebg')
  const [lastError, setLastError] = useState<BackgroundRemovalError | null>(null)
  const maxRetries = 3

  const resetState = useCallback(() => {
    setProcessingState({
      isProcessing: false,
      progress: 0,
      error: undefined,
      result: undefined
    })
    setRetryCount(0)
    setCurrentService('removebg')
    setLastError(null)
  }, [])

  const updateProgress = useCallback((progress: number) => {
    setProcessingState(prev => ({
      ...prev,
      progress: Math.min(100, Math.max(0, progress))
    }))
  }, [])

  const handleServiceError = useCallback(async (error: BackgroundRemovalError): Promise<boolean> => {
    const strategy = ErrorHandler.getRecoveryStrategy(error)
    
    // Log the error
    ErrorHandler.logError(error, `BackgroundRemovalProcessor (attempt ${retryCount + 1})`)
    
    // Check if we should try fallback service
    if (enableFallback && strategy.fallbackService && currentService === 'removebg') {
      setCurrentService('fallback')
      setRetryCount(0) // Reset retry count for fallback service
      return true // Indicate we should retry with fallback
    }
    
    // Check if we should retry with same service
    if (strategy.retryAttempts > 0 && retryCount < strategy.retryAttempts) {
      // Add delay for rate limit errors
      if (error.code === 'RATE_LIMIT_ERROR') {
        await new Promise(resolve => setTimeout(resolve, 2000))
      }
      return true // Indicate we should retry
    }
    
    return false // No more retries
  }, [enableFallback, currentService, retryCount])

  const processImage = useCallback(async (isRetry = false) => {
    if (!imageFile) {
      const error = ErrorHandler.createError('No image file provided', 'validation')
      setLastError(error)
      onError(error.userMessage)
      return
    }

    // Update processing state
    setProcessingState({
      isProcessing: true,
      progress: 0,
      error: undefined,
      result: undefined
    })

    // Notify parent component that processing has started
    onStart?.()

    let progressInterval: NodeJS.Timeout | null = null

    try {
      // Initialize service
      const service = new RemoveBgService()
      
      // Check if service is available
      if (!service.isAvailable()) {
        throw ErrorHandler.createError(
          'Service not available - API key missing or invalid',
          'configuration'
        )
      }

      // Start processing with progress updates
      updateProgress(10)
      
      // Simulate progress during processing
      progressInterval = setInterval(() => {
        setProcessingState(prev => {
          const currentProgress = prev.progress || 0
          if (currentProgress < 90) {
            return { ...prev, progress: currentProgress + 10 }
          }
          return prev
        })
      }, 500)

      // Call the background removal service
      const result = await service.removeBackground(imageFile)
      
      // Clear progress interval
      if (progressInterval) {
        clearInterval(progressInterval)
        progressInterval = null
      }
      updateProgress(100)

      // Update final state
      setProcessingState({
        isProcessing: false,
        progress: 100,
        error: undefined,
        result
      })

      if (result.success) {
        // Reset error state on success
        setLastError(null)
        setRetryCount(0)
        onComplete(result)
      } else {
        const error = ErrorHandler.createError(result.error || 'Background removal failed', 'processing')
        setLastError(error)
        onError(error.userMessage)
      }

    } catch (error) {
      // Clear progress interval
      if (progressInterval) {
        clearInterval(progressInterval)
      }

      const bgError = error instanceof BackgroundRemovalError 
        ? error 
        : ErrorHandler.createError(error, 'service')
      
      setLastError(bgError)
      
      // Try to handle the error with recovery strategies
      const shouldRetry = await handleServiceError(bgError)
      
      if (shouldRetry && !isRetry) {
        // Automatically retry for certain errors
        setRetryCount(prev => prev + 1)
        setTimeout(() => processImage(true), 1000)
        return
      }
      
      // Update error state
      setProcessingState(prev => ({
        isProcessing: false,
        progress: prev.progress || 0,
        error: bgError.userMessage,
        result: undefined
      }))
      
      onError(bgError.userMessage)
    }
  }, [imageFile, onComplete, onError, updateProgress, handleServiceError])

  const handleRetry = useCallback(async () => {
    if (!lastError) return
    
    const strategy = ErrorHandler.getRecoveryStrategy(lastError)
    
    if (retryCount >= maxRetries) {
      onError('Maximum retry attempts reached. Please try again later.')
      return
    }

    setRetryCount(prev => prev + 1)
    
    // Add delay for rate limit errors
    if (lastError.code === 'RATE_LIMIT_ERROR') {
      setProcessingState(prev => ({
        ...prev,
        error: 'Rate limit exceeded. Waiting before retry...'
      }))
      await new Promise(resolve => setTimeout(resolve, 2000))
    }
    
    await processImage(true)
  }, [lastError, retryCount, maxRetries, processImage, onError])

  const handleErrorDismiss = useCallback(() => {
    setLastError(null)
    setProcessingState(prev => ({
      ...prev,
      error: undefined
    }))
  }, [])

  const getProgressLabel = (): string => {
    const progress = processingState.progress || 0
    if (progress === 0) return 'Initializing...'
    if (progress < 30) return currentService === 'fallback' ? 'Trying fallback service...' : 'Uploading image...'
    if (progress < 70) return 'Processing with AI...'
    if (progress < 100) return 'Finalizing...'
    return 'Complete!'
  }

  const canRetry = lastError?.retryable && retryCount < maxRetries
  const isDisabled = disabled || !imageFile || processingState.isProcessing

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Main Action Button */}
      <Button
        onClick={() => processImage()}
        disabled={isDisabled}
        className="w-full"
        size="lg"
      >
        {processingState.isProcessing ? (
          <>
            <Sparkles className="w-4 h-4 mr-2 animate-spin" />
            Removing Background...
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4 mr-2" />
            Remove Background
          </>
        )}
      </Button>

      {/* Progress Indicator */}
      {processingState.isProcessing && (
        <div className="space-y-2">
          <Progress value={processingState.progress || 0} className="w-full" />
          <p className="text-sm text-muted-foreground text-center">
            {getProgressLabel()} ({Math.round(processingState.progress || 0)}%)
          </p>
          {currentService === 'fallback' && (
            <p className="text-xs text-muted-foreground text-center">
              Using fallback service for better reliability
            </p>
          )}
        </div>
      )}

      {/* Enhanced Error Display */}
      {lastError && (
        <ErrorDisplay
          error={lastError}
          onRetry={canRetry ? handleRetry : undefined}
          onDismiss={handleErrorDismiss}
          retryCount={retryCount}
          maxRetries={maxRetries}
          showDetails={showErrorDetails}
        />
      )}

      {/* Success State */}
      {processingState.result?.success && (
        <Alert className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950">
          <Sparkles className="h-4 w-4 text-green-600 dark:text-green-400" />
          <AlertDescription className="text-green-800 dark:text-green-200">
            Background removed successfully! 
            {processingState.result.processingTime && (
              <span className="text-sm text-green-600 dark:text-green-400 ml-2">
                ({(processingState.result.processingTime / 1000).toFixed(1)}s)
              </span>
            )}
            {currentService === 'fallback' && (
              <span className="text-sm text-green-600 dark:text-green-400 ml-2">
                (via fallback service)
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Reset Button */}
      {(lastError || processingState.result) && (
        <Button
          variant="outline"
          onClick={resetState}
          className="w-full"
          size="sm"
        >
          Reset
        </Button>
      )}
    </div>
  )
}