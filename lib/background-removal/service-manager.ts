/**
 * Service manager for background removal services
 * Handles service availability, fallback logic, and health monitoring
 */

import { BackgroundRemovalService, BackgroundRemovalResult } from './types'
import { ConfigManager, ServiceStatus } from './config'
import { RemoveBgService } from './services/removebg'
import { ServiceError, ConfigurationError } from './errors'

export interface ServiceManagerConfig {
  enableFallback: boolean
  enableHealthCheck: boolean
  healthCheckInterval: number
  maxConsecutiveFailures: number
}

export interface ServiceInfo {
  name: string
  service: BackgroundRemovalService
  isAvailable: boolean
  consecutiveFailures: number
  lastFailure?: Date
}

/**
 * Manages multiple background removal services with fallback logic
 */
export class ServiceManager {
  private configManager: ConfigManager
  private services: Map<string, ServiceInfo> = new Map()
  private healthCheckInterval?: NodeJS.Timeout
  private config: ServiceManagerConfig

  constructor(
    configManager: ConfigManager,
    customConfig?: Partial<ServiceManagerConfig>
  ) {
    this.configManager = configManager
    this.config = {
      enableFallback: true,
      enableHealthCheck: true,
      healthCheckInterval: 300000, // 5 minutes
      maxConsecutiveFailures: 3,
      ...customConfig,
    }

    this.initializeServices()
    
    if (this.config.enableHealthCheck) {
      this.startHealthCheck()
    }
  }

  /**
   * Initialize available services based on configuration
   */
  private initializeServices(): void {
    const appConfig = this.configManager.getConfig()

    // Initialize Remove.bg service if API key is available
    if (appConfig.apiKeys.removebg) {
      try {
        const removeBgService = new RemoveBgService(
          this.configManager.getServiceConfig('removebg')
        )
        this.services.set('removebg', {
          name: 'removebg',
          service: removeBgService,
          isAvailable: true,
          consecutiveFailures: 0,
        })
      } catch (error) {
        console.warn('Failed to initialize Remove.bg service:', error)
      }
    }

    // TODO: Initialize Clipdrop service when implemented
    // if (appConfig.apiKeys.clipdrop) {
    //   const clipdropService = new ClipdropService(
    //     this.configManager.getServiceConfig('clipdrop')
    //   )
    //   this.services.set('clipdrop', clipdropService)
    // }

    if (this.services.size === 0) {
      throw new ConfigurationError('No background removal services are configured')
    }
  }

  /**
   * Get the primary service based on configuration
   */
  private getPrimaryService(): ServiceInfo | null {
    const appConfig = this.configManager.getConfig()
    const primaryServiceInfo = this.services.get(appConfig.primaryService)
    
    if (primaryServiceInfo && primaryServiceInfo.isAvailable) {
      return primaryServiceInfo
    }
    
    return null
  }

  /**
   * Get the fallback service based on configuration
   */
  private getFallbackService(): ServiceInfo | null {
    const appConfig = this.configManager.getConfig()
    
    if (!this.config.enableFallback || !appConfig.fallbackService) {
      return null
    }

    const fallbackServiceInfo = this.services.get(appConfig.fallbackService)
    
    if (fallbackServiceInfo && fallbackServiceInfo.isAvailable) {
      return fallbackServiceInfo
    }
    
    return null
  }

  /**
   * Get the best available service
   */
  private getBestAvailableService(): ServiceInfo | null {
    // Try primary service first
    const primary = this.getPrimaryService()
    if (primary) {
      return primary
    }

    // Try fallback service
    const fallback = this.getFallbackService()
    if (fallback) {
      return fallback
    }

    // Try any available service
    for (const serviceInfo of this.services.values()) {
      if (serviceInfo.isAvailable) {
        return serviceInfo
      }
    }

    return null
  }

  /**
   * Remove background using the best available service
   */
  async removeBackground(imageFile: File): Promise<BackgroundRemovalResult> {
    const serviceInfo = this.getBestAvailableService()
    
    if (!serviceInfo) {
      throw new ServiceError('No background removal services are currently available')
    }

    try {
      const result = await serviceInfo.service.removeBackground(imageFile)
      
      // Reset consecutive failures on success
      serviceInfo.consecutiveFailures = 0
      
      return result
    } catch (error) {
      // Track consecutive failures
      serviceInfo.consecutiveFailures++
      serviceInfo.lastFailure = new Date()

      // Mark service as unavailable if too many consecutive failures
      if (serviceInfo.consecutiveFailures >= this.config.maxConsecutiveFailures) {
        serviceInfo.isAvailable = false
        console.warn(`Service ${serviceInfo.name} marked as unavailable after ${serviceInfo.consecutiveFailures} consecutive failures`)
      }

      // Try fallback service if primary failed and fallback is enabled
      if (this.config.enableFallback && serviceInfo.name === this.configManager.getConfig().primaryService) {
        const fallbackService = this.getFallbackService()
        if (fallbackService) {
          console.log(`Primary service failed, trying fallback service: ${fallbackService.name}`)
          try {
            const result = await fallbackService.service.removeBackground(imageFile)
            fallbackService.consecutiveFailures = 0
            return result
          } catch (fallbackError) {
            fallbackService.consecutiveFailures++
            fallbackService.lastFailure = new Date()
            
            if (fallbackService.consecutiveFailures >= this.config.maxConsecutiveFailures) {
              fallbackService.isAvailable = false
            }
            
            throw fallbackError
          }
        }
      }

      throw error
    }
  }

  /**
   * Check if any service is available
   */
  isAnyServiceAvailable(): boolean {
    return Array.from(this.services.values()).some(info => info.isAvailable)
  }

  /**
   * Get information about all services
   */
  getServicesInfo(): ServiceInfo[] {
    return Array.from(this.services.values())
  }

  /**
   * Get service status for a specific service
   */
  getServiceInfo(serviceName: string): ServiceInfo | null {
    return this.services.get(serviceName) || null
  }

  /**
   * Manually mark a service as available/unavailable
   */
  setServiceAvailability(serviceName: string, isAvailable: boolean): void {
    const serviceInfo = this.services.get(serviceName)
    if (serviceInfo) {
      serviceInfo.isAvailable = isAvailable
      if (isAvailable) {
        serviceInfo.consecutiveFailures = 0
      }
    }
  }

  /**
   * Start periodic health checks
   */
  private startHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
    }

    this.healthCheckInterval = setInterval(async () => {
      await this.performHealthCheck()
    }, this.config.healthCheckInterval)
  }

  /**
   * Perform health check on all services
   */
  async performHealthCheck(): Promise<ServiceStatus[]> {
    const statuses: ServiceStatus[] = []

    for (const [serviceName, serviceInfo] of this.services.entries()) {
      try {
        const status = await this.configManager.checkServiceAvailability(
          serviceName as 'removebg' | 'clipdrop'
        )
        
        // Update service availability based on health check
        const wasAvailable = serviceInfo.isAvailable
        serviceInfo.isAvailable = status.isAvailable
        
        if (!wasAvailable && status.isAvailable) {
          console.log(`Service ${serviceName} is now available`)
          serviceInfo.consecutiveFailures = 0
        } else if (wasAvailable && !status.isAvailable) {
          console.warn(`Service ${serviceName} is now unavailable: ${status.error}`)
        }
        
        statuses.push(status)
      } catch (error) {
        console.error(`Health check failed for service ${serviceName}:`, error)
        serviceInfo.isAvailable = false
      }
    }

    return statuses
  }

  /**
   * Stop health checks
   */
  stopHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = undefined
    }
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.stopHealthCheck()
    this.services.clear()
  }
}

/**
 * Global service manager instance
 */
let globalServiceManager: ServiceManager | null = null

/**
 * Get or create the global service manager instance
 */
export function getServiceManager(configManager?: ConfigManager): ServiceManager {
  if (!globalServiceManager) {
    if (!configManager) {
      throw new ConfigurationError('ConfigManager is required to initialize ServiceManager')
    }
    globalServiceManager = new ServiceManager(configManager)
  }
  return globalServiceManager
}

/**
 * Initialize the global service manager
 */
export function initializeServiceManager(configManager: ConfigManager): ServiceManager {
  globalServiceManager = new ServiceManager(configManager)
  return globalServiceManager
}