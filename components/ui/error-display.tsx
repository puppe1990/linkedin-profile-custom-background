"use client"

import React from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { 
  AlertCircle, 
  RefreshCw, 
  ExternalLink, 
  Info, 
  Clock,
  Zap,
  Shield,
  Settings
} from 'lucide-react'
import { BackgroundRemovalError } from '@/lib/background-removal/errors'

interface ErrorDisplayProps {
  error: BackgroundRemovalError | string
  onRetry?: () => void
  onDismiss?: () => void
  retryCount?: number
  maxRetries?: number
  showDetails?: boolean
  className?: string
}

interface ErrorAction {
  label: string
  action: () => void
  variant?: 'default' | 'destructive' | 'outline' | 'secondary'
  icon?: React.ReactNode
}

export function ErrorDisplay({
  error,
  onRetry,
  onDismiss,
  retryCount = 0,
  maxRetries = 3,
  showDetails = false,
  className = ''
}: ErrorDisplayProps) {
  const errorObj = typeof error === 'string' 
    ? { code: 'UNKNOWN_ERROR', userMessage: error, retryable: false } as BackgroundRemovalError
    : error

  const getErrorIcon = () => {
    switch (errorObj.code) {
      case 'VALIDATION_ERROR':
        return <Info className="h-4 w-4" />
      case 'TIMEOUT_ERROR':
        return <Clock className="h-4 w-4" />
      case 'RATE_LIMIT_ERROR':
        return <Zap className="h-4 w-4" />
      case 'CONFIGURATION_ERROR':
        return <Settings className="h-4 w-4" />
      case 'SERVICE_ERROR':
        return <Shield className="h-4 w-4" />
      default:
        return <AlertCircle className="h-4 w-4" />
    }
  }

  const getErrorVariant = (): 'default' | 'destructive' => {
    switch (errorObj.code) {
      case 'VALIDATION_ERROR':
        return 'default'
      case 'TIMEOUT_ERROR':
      case 'RATE_LIMIT_ERROR':
        return 'default'
      default:
        return 'destructive'
    }
  }

  const getErrorTitle = (): string => {
    switch (errorObj.code) {
      case 'VALIDATION_ERROR':
        return 'Invalid Image'
      case 'TIMEOUT_ERROR':
        return 'Request Timeout'
      case 'RATE_LIMIT_ERROR':
        return 'Rate Limit Exceeded'
      case 'CONFIGURATION_ERROR':
        return 'Configuration Error'
      case 'SERVICE_ERROR':
        return 'Service Error'
      case 'PROCESSING_ERROR':
        return 'Processing Error'
      default:
        return 'Error'
    }
  }

  const getHelpText = (): string | null => {
    switch (errorObj.code) {
      case 'VALIDATION_ERROR':
        return 'Make sure your image is in JPEG, PNG, or WebP format and smaller than 12MB.'
      case 'TIMEOUT_ERROR':
        return 'This usually happens with large images or slow connections. Try a smaller image or check your internet connection.'
      case 'RATE_LIMIT_ERROR':
        return 'You\'ve made too many requests. Please wait a few minutes before trying again.'
      case 'CONFIGURATION_ERROR':
        return 'The background removal service is not properly configured. Please contact support.'
      case 'SERVICE_ERROR':
        return 'The background removal service is temporarily unavailable. This is usually resolved quickly.'
      default:
        return null
    }
  }

  const getActions = (): ErrorAction[] => {
    const actions: ErrorAction[] = []

    // Add retry action if error is retryable and we haven't exceeded max retries
    if (errorObj.retryable && onRetry && retryCount < maxRetries) {
      actions.push({
        label: `Retry (${retryCount}/${maxRetries})`,
        action: onRetry,
        variant: 'outline',
        icon: <RefreshCw className="w-3 h-3" />
      })
    }

    // Add specific actions based on error type
    switch (errorObj.code) {
      case 'RATE_LIMIT_ERROR':
        actions.push({
          label: 'Learn More',
          action: () => window.open('https://www.remove.bg/api#limits', '_blank'),
          variant: 'outline',
          icon: <ExternalLink className="w-3 h-3" />
        })
        break
      
      case 'CONFIGURATION_ERROR':
        actions.push({
          label: 'Contact Support',
          action: () => window.open('mailto:support@example.com', '_blank'),
          variant: 'outline',
          icon: <ExternalLink className="w-3 h-3" />
        })
        break
    }

    // Add dismiss action if provided
    if (onDismiss) {
      actions.push({
        label: 'Dismiss',
        action: onDismiss,
        variant: 'secondary'
      })
    }

    return actions
  }

  const actions = getActions()
  const helpText = getHelpText()
  const canRetry = errorObj.retryable && retryCount < maxRetries

  return (
    <Alert variant={getErrorVariant()} className={className}>
      {getErrorIcon()}
      <div className="flex-1">
        <AlertTitle className="flex items-center gap-2">
          {getErrorTitle()}
          <Badge variant="outline" className="text-xs">
            {errorObj.code}
          </Badge>
        </AlertTitle>
        
        <AlertDescription className="space-y-3">
          <p>{errorObj.userMessage}</p>
          
          {helpText && (
            <p className="text-sm text-muted-foreground">
              {helpText}
            </p>
          )}

          {showDetails && errorObj instanceof BackgroundRemovalError && errorObj.originalError && (
            <details className="text-xs">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                Technical Details
              </summary>
              <pre className="mt-2 p-2 bg-muted rounded text-xs overflow-auto">
                {errorObj.originalError.message}
                {errorObj.originalError.stack && (
                  <>
                    {'\n\n'}
                    {errorObj.originalError.stack}
                  </>
                )}
              </pre>
            </details>
          )}

          {actions.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {actions.map((action, index) => (
                <Button
                  key={index}
                  variant={action.variant || 'default'}
                  size="sm"
                  onClick={action.action}
                  className="h-8"
                >
                  {action.icon && <span className="mr-1">{action.icon}</span>}
                  {action.label}
                </Button>
              ))}
            </div>
          )}

          {!canRetry && retryCount >= maxRetries && (
            <p className="text-sm text-muted-foreground">
              Maximum retry attempts reached. Please try again later or contact support if the problem persists.
            </p>
          )}
        </AlertDescription>
      </div>
    </Alert>
  )
}