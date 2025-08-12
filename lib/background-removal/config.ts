/**
 * Configuration management for background removal services
 */

export interface BackgroundRemovalConfig {
  primaryService: 'removebg' | 'clipdrop'
  fallbackService?: 'removebg' | 'clipdrop'
  apiKeys: {
    removebg?: string
    clipdrop?: string
  }
  maxFileSize: number
  supportedFormats: string[]
  timeout: number
  retryAttempts: number
  enableFallback: boolean
  enableServiceHealthCheck: boolean
  healthCheckInterval: number
}

export interface EnvironmentConfig {
  removebgApiKey?: string
  clipdropApiKey?: string
  nodeEnv: string
  isDevelopment: boolean
  isProduction: boolean
}

export interface ServiceConfig {
  apiKey: string
  baseUrl: string
  timeout: number
  maxRetries: number
}

/**
 * Environment configuration loader
 */
export function loadEnvironmentConfig(): EnvironmentConfig {
  return {
    removebgApiKey: process.env.NEXT_PUBLIC_REMOVEBG_API_KEY,
    clipdropApiKey: process.env.NEXT_PUBLIC_CLIPDROP_API_KEY,
    nodeEnv: process.env.NODE_ENV || 'development',
    isDevelopment: process.env.NODE_ENV === 'development',
    isProduction: process.env.NODE_ENV === 'production',
  }
}

/**
 * Default configuration for background removal services
 */
export const DEFAULT_CONFIG: BackgroundRemovalConfig = {
  primaryService: 'removebg',
  fallbackService: 'clipdrop',
  apiKeys: {
    removebg: process.env.NEXT_PUBLIC_REMOVEBG_API_KEY,
    clipdrop: process.env.NEXT_PUBLIC_CLIPDROP_API_KEY,
  },
  maxFileSize: 12 * 1024 * 1024, // 12MB
  supportedFormats: ['image/jpeg', 'image/png', 'image/webp'],
  timeout: 30000, // 30 seconds
  retryAttempts: 3,
  enableFallback: true,
  enableServiceHealthCheck: true,
  healthCheckInterval: 300000, // 5 minutes
}

/**
 * Service-specific configurations
 */
export const SERVICE_CONFIGS = {
  removebg: {
    baseUrl: 'https://api.remove.bg/v1.0/removebg',
    timeout: 30000,
    maxRetries: 3,
  },
  clipdrop: {
    baseUrl: 'https://clipdrop-api.co/remove-background/v1',
    timeout: 30000,
    maxRetries: 3,
  },
} as const

/**
 * Service availability status
 */
export interface ServiceStatus {
  serviceName: string
  isAvailable: boolean
  lastChecked: Date
  error?: string
  responseTime?: number
}

/**
 * Configuration validation result
 */
export interface ConfigValidationResult {
  isValid: boolean
  errors: string[]
  warnings: string[]
  environment: EnvironmentConfig
}

/**
 * Configuration manager class
 */
export class ConfigManager {
  private config: BackgroundRemovalConfig
  private environment: EnvironmentConfig
  private serviceStatuses: Map<string, ServiceStatus> = new Map()

  constructor(customConfig?: Partial<BackgroundRemovalConfig>) {
    this.environment = loadEnvironmentConfig()
    this.config = { 
      ...DEFAULT_CONFIG, 
      ...customConfig,
      // Override with environment variables if available
      apiKeys: {
        removebg: this.environment.removebgApiKey || customConfig?.apiKeys?.removebg,
        clipdrop: this.environment.clipdropApiKey || customConfig?.apiKeys?.clipdrop,
      }
    }
  }

  getConfig(): BackgroundRemovalConfig {
    return { ...this.config }
  }

  getEnvironment(): EnvironmentConfig {
    return { ...this.environment }
  }

  getServiceConfig(serviceName: 'removebg' | 'clipdrop'): ServiceConfig {
    const apiKey = this.config.apiKeys[serviceName]
    if (!apiKey) {
      throw new Error(`API key not configured for service: ${serviceName}`)
    }

    return {
      apiKey,
      ...SERVICE_CONFIGS[serviceName],
    }
  }

  updateConfig(updates: Partial<BackgroundRemovalConfig>): void {
    this.config = { ...this.config, ...updates }
  }

  /**
   * Comprehensive configuration validation
   */
  validateConfig(): ConfigValidationResult {
    const errors: string[] = []
    const warnings: string[] = []

    // Check environment variables
    if (!this.environment.removebgApiKey && !this.environment.clipdropApiKey) {
      errors.push('No API keys found in environment variables. Set NEXT_PUBLIC_REMOVEBG_API_KEY or NEXT_PUBLIC_CLIPDROP_API_KEY')
    }

    // Check if at least one API key is configured
    const hasApiKey = Object.values(this.config.apiKeys).some(key => key && key.length > 0)
    if (!hasApiKey) {
      errors.push('At least one API key must be configured')
    }

    // Validate API key formats
    if (this.config.apiKeys.removebg && !this.isValidRemoveBgApiKey(this.config.apiKeys.removebg)) {
      warnings.push('Remove.bg API key format appears invalid')
    }

    // Validate file size limit
    if (this.config.maxFileSize <= 0) {
      errors.push('Max file size must be greater than 0')
    }

    if (this.config.maxFileSize > 50 * 1024 * 1024) {
      warnings.push('Max file size is very large (>50MB), this may cause performance issues')
    }

    // Validate supported formats
    if (this.config.supportedFormats.length === 0) {
      errors.push('At least one supported format must be specified')
    }

    // Validate timeout
    if (this.config.timeout <= 0) {
      errors.push('Timeout must be greater than 0')
    }

    if (this.config.timeout < 10000) {
      warnings.push('Timeout is very short (<10s), this may cause frequent failures')
    }

    // Validate retry attempts
    if (this.config.retryAttempts < 0) {
      errors.push('Retry attempts cannot be negative')
    }

    if (this.config.retryAttempts > 5) {
      warnings.push('High retry attempts (>5) may cause long delays for users')
    }

    // Check service configuration consistency
    if (this.config.primaryService === this.config.fallbackService) {
      warnings.push('Primary and fallback services are the same')
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      environment: this.environment,
    }
  }

  /**
   * Check if a service is available
   */
  async checkServiceAvailability(serviceName: 'removebg' | 'clipdrop'): Promise<ServiceStatus> {
    const startTime = Date.now()
    const status: ServiceStatus = {
      serviceName,
      isAvailable: false,
      lastChecked: new Date(),
    }

    try {
      const serviceConfig = this.getServiceConfig(serviceName)
      
      // Perform a lightweight health check (HEAD request or minimal API call)
      const response = await fetch(serviceConfig.baseUrl, {
        method: 'HEAD',
        headers: {
          'X-Api-Key': serviceConfig.apiKey,
        },
        signal: AbortSignal.timeout(5000), // 5 second timeout for health check
      })

      status.isAvailable = response.status < 500 // Accept 4xx as "available but auth issue"
      status.responseTime = Date.now() - startTime

      if (!response.ok && response.status >= 500) {
        status.error = `Service returned ${response.status}: ${response.statusText}`
      }
    } catch (error) {
      status.error = error instanceof Error ? error.message : 'Unknown error'
      status.responseTime = Date.now() - startTime
    }

    this.serviceStatuses.set(serviceName, status)
    return status
  }

  /**
   * Get cached service status
   */
  getServiceStatus(serviceName: 'removebg' | 'clipdrop'): ServiceStatus | null {
    return this.serviceStatuses.get(serviceName) || null
  }

  /**
   * Get all service statuses
   */
  getAllServiceStatuses(): ServiceStatus[] {
    return Array.from(this.serviceStatuses.values())
  }

  /**
   * Perform startup checks
   */
  async performStartupChecks(): Promise<{
    configValid: boolean
    servicesAvailable: ServiceStatus[]
    errors: string[]
    warnings: string[]
  }> {
    const validation = this.validateConfig()
    const servicesAvailable: ServiceStatus[] = []

    // Check availability of configured services
    if (this.config.apiKeys.removebg) {
      try {
        const status = await this.checkServiceAvailability('removebg')
        servicesAvailable.push(status)
      } catch (error) {
        validation.errors.push(`Failed to check Remove.bg availability: ${error}`)
      }
    }

    if (this.config.apiKeys.clipdrop) {
      try {
        const status = await this.checkServiceAvailability('clipdrop')
        servicesAvailable.push(status)
      } catch (error) {
        validation.errors.push(`Failed to check Clipdrop availability: ${error}`)
      }
    }

    return {
      configValid: validation.isValid,
      servicesAvailable,
      errors: validation.errors,
      warnings: validation.warnings,
    }
  }

  /**
   * Validate Remove.bg API key format
   */
  private isValidRemoveBgApiKey(apiKey: string): boolean {
    // Remove.bg API keys are typically 32 character alphanumeric strings
    return /^[a-zA-Z0-9]{20,}$/.test(apiKey)
  }
}

/**
 * Global configuration instance
 */
export const configManager = new ConfigManager()