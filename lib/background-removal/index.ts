/**
 * Background removal service infrastructure
 * Exports all core types, configuration, and error handling utilities
 */

// Core types and interfaces
export type {
  BackgroundRemovalResult,
  BackgroundRemovalService,
  ImageProcessingState,
  UploadedImage,
  ProcessedImage,
  ProcessingSession,
} from './types'

// Configuration management
export {
  type BackgroundRemovalConfig,
  type ServiceConfig,
  type EnvironmentConfig,
  type ServiceStatus,
  type ConfigValidationResult,
  DEFAULT_CONFIG,
  SERVICE_CONFIGS,
  ConfigManager,
  configManager,
  loadEnvironmentConfig,
} from './config'

// Error handling
export {
  BackgroundRemovalError,
  ValidationError,
  ServiceError,
  ConfigurationError,
  ProcessingError,
  TimeoutError,
  RateLimitError,
  type ErrorRecoveryStrategy,
  ErrorHandler,
} from './errors'

// Service implementations
export { RemoveBgService } from './services/removebg'

// Validation utilities
export {
  type SupportedFormat,
  type ImageValidationResult,
  type ImageDimensions,
  SUPPORTED_FORMATS,
  MAX_FILE_SIZE,
  MIN_FILE_SIZE,
  MIN_DIMENSIONS,
  MAX_DIMENSIONS,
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
} from './validation'

// Export utilities
export {
  type ExportOptions,
  type ExportProgress,
  type ExportResult,
  type ExportProgressCallback,
  type BackgroundConfig,
  ImageExporter,
  createBackgroundConfig,
  imageExporter,
} from './export'

// Service management
export {
  type ServiceManagerConfig,
  type ServiceInfo,
  ServiceManager,
  getServiceManager,
  initializeServiceManager,
} from './service-manager'

// Startup and validation
export {
  type StartupResult,
  type StartupOptions,
  initializeBackgroundRemoval,
  validateDevelopmentSetup,
  quickHealthCheck,
} from './startup'