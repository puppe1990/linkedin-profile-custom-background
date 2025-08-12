/**
 * Startup validation and initialization for background removal services
 */

import { ConfigManager, ConfigValidationResult, ServiceStatus } from './config'
import { ServiceManager, initializeServiceManager } from './service-manager'
import { BackgroundRemovalError, ConfigurationError } from './errors'

export interface StartupResult {
  success: boolean
  configManager: ConfigManager
  serviceManager?: ServiceManager
  validation: ConfigValidationResult
  serviceStatuses: ServiceStatus[]
  errors: string[]
  warnings: string[]
}

export interface StartupOptions {
  skipServiceCheck?: boolean
  throwOnError?: boolean
  logLevel?: 'silent' | 'error' | 'warn' | 'info' | 'debug'
}

/**
 * Perform comprehensive startup validation and initialization
 */
export async function initializeBackgroundRemoval(
  options: StartupOptions = {}
): Promise<StartupResult> {
  const {
    skipServiceCheck = false,
    throwOnError = false,
    logLevel = 'info'
  } = options

  const log = createLogger(logLevel)
  const errors: string[] = []
  const warnings: string[] = []

  log.info('Initializing background removal services...')

  // Initialize configuration manager
  const configManager = new ConfigManager()
  
  // Validate configuration
  log.info('Validating configuration...')
  const validation = configManager.validateConfig()
  
  if (!validation.isValid) {
    errors.push(...validation.errors)
    log.error('Configuration validation failed:', validation.errors)
  }
  
  if (validation.warnings.length > 0) {
    warnings.push(...validation.warnings)
    log.warn('Configuration warnings:', validation.warnings)
  }

  // Log environment information
  log.info('Environment:', {
    nodeEnv: validation.environment.nodeEnv,
    isDevelopment: validation.environment.isDevelopment,
    hasRemoveBgKey: !!validation.environment.removebgApiKey,
    hasClipdropKey: !!validation.environment.clipdropApiKey,
  })

  let serviceManager: ServiceManager | undefined
  let serviceStatuses: ServiceStatus[] = []

  // Initialize service manager if configuration is valid
  if (validation.isValid) {
    try {
      log.info('Initializing service manager...')
      serviceManager = initializeServiceManager(configManager)
      
      // Check service availability if not skipped
      if (!skipServiceCheck) {
        log.info('Checking service availability...')
        serviceStatuses = await serviceManager.performHealthCheck()
        
        const availableServices = serviceStatuses.filter(s => s.isAvailable)
        const unavailableServices = serviceStatuses.filter(s => !s.isAvailable)
        
        log.info(`Services available: ${availableServices.length}/${serviceStatuses.length}`)
        
        if (availableServices.length === 0) {
          const error = 'No background removal services are currently available'
          errors.push(error)
          log.error(error)
        } else {
          log.info('Available services:', availableServices.map(s => s.serviceName))
        }
        
        if (unavailableServices.length > 0) {
          const warning = `Some services are unavailable: ${unavailableServices.map(s => `${s.serviceName} (${s.error})`).join(', ')}`
          warnings.push(warning)
          log.warn(warning)
        }
      }
    } catch (error) {
      const errorMessage = `Failed to initialize service manager: ${error instanceof Error ? error.message : error}`
      errors.push(errorMessage)
      log.error(errorMessage)
    }
  }

  const result: StartupResult = {
    success: errors.length === 0,
    configManager,
    serviceManager,
    validation,
    serviceStatuses,
    errors,
    warnings,
  }

  if (throwOnError && !result.success) {
    throw new ConfigurationError(`Background removal initialization failed: ${errors.join(', ')}`)
  }

  log.info(`Background removal initialization ${result.success ? 'completed successfully' : 'completed with errors'}`)
  
  return result
}

/**
 * Validate environment setup for development
 */
export function validateDevelopmentSetup(): {
  isValid: boolean
  errors: string[]
  warnings: string[]
  recommendations: string[]
} {
  const errors: string[] = []
  const warnings: string[] = []
  const recommendations: string[] = []

  // Check for .env.local file
  const hasEnvFile = typeof window === 'undefined' // Server-side check
  if (!hasEnvFile) {
    recommendations.push('Create a .env.local file with your API keys for local development')
  }

  // Check environment variables
  const removeBgKey = process.env.NEXT_PUBLIC_REMOVEBG_API_KEY
  const clipdropKey = process.env.NEXT_PUBLIC_CLIPDROP_API_KEY

  if (!removeBgKey && !clipdropKey) {
    errors.push('No API keys found. Set NEXT_PUBLIC_REMOVEBG_API_KEY or NEXT_PUBLIC_CLIPDROP_API_KEY')
    recommendations.push('Get a free API key from https://www.remove.bg/api')
  }

  if (removeBgKey && removeBgKey === 'your_removebg_api_key_here') {
    warnings.push('Remove.bg API key appears to be the placeholder value')
    recommendations.push('Replace the placeholder API key with your actual Remove.bg API key')
  }

  if (clipdropKey && clipdropKey === 'your_clipdrop_api_key_here') {
    warnings.push('Clipdrop API key appears to be the placeholder value')
    recommendations.push('Replace the placeholder API key with your actual Clipdrop API key')
  }

  // Check Node.js environment
  if (process.env.NODE_ENV !== 'development') {
    warnings.push(`NODE_ENV is ${process.env.NODE_ENV}, expected 'development' for development setup`)
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    recommendations,
  }
}

/**
 * Create a logger with specified level
 */
function createLogger(level: StartupOptions['logLevel']) {
  const levels = {
    silent: 0,
    error: 1,
    warn: 2,
    info: 3,
    debug: 4,
  }

  const currentLevel = levels[level || 'info']

  return {
    error: (message: string, ...args: any[]) => {
      if (currentLevel >= levels.error) {
        console.error(`[BG-Removal] ERROR: ${message}`, ...args)
      }
    },
    warn: (message: string, ...args: any[]) => {
      if (currentLevel >= levels.warn) {
        console.warn(`[BG-Removal] WARN: ${message}`, ...args)
      }
    },
    info: (message: string, ...args: any[]) => {
      if (currentLevel >= levels.info) {
        console.info(`[BG-Removal] INFO: ${message}`, ...args)
      }
    },
    debug: (message: string, ...args: any[]) => {
      if (currentLevel >= levels.debug) {
        console.debug(`[BG-Removal] DEBUG: ${message}`, ...args)
      }
    },
  }
}

/**
 * Quick health check for production environments
 */
export async function quickHealthCheck(): Promise<{
  healthy: boolean
  services: { name: string; available: boolean; responseTime?: number }[]
  timestamp: Date
}> {
  const configManager = new ConfigManager()
  const services: { name: string; available: boolean; responseTime?: number }[] = []
  
  const config = configManager.getConfig()
  
  // Check configured services
  if (config.apiKeys.removebg) {
    try {
      const status = await configManager.checkServiceAvailability('removebg')
      services.push({
        name: 'removebg',
        available: status.isAvailable,
        responseTime: status.responseTime,
      })
    } catch (error) {
      services.push({ name: 'removebg', available: false })
    }
  }

  if (config.apiKeys.clipdrop) {
    try {
      const status = await configManager.checkServiceAvailability('clipdrop')
      services.push({
        name: 'clipdrop',
        available: status.isAvailable,
        responseTime: status.responseTime,
      })
    } catch (error) {
      services.push({ name: 'clipdrop', available: false })
    }
  }

  const healthy = services.some(s => s.available)

  return {
    healthy,
    services,
    timestamp: new Date(),
  }
}