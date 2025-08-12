# Background Removal Service

This module provides AI-powered background removal capabilities for the Profile Photo Editor application.

## Quick Start

### 1. Environment Setup

Create a `.env.local` file in your project root:

```bash
# Remove.bg API Configuration (Primary service)
NEXT_PUBLIC_REMOVEBG_API_KEY=your_removebg_api_key_here

# Clipdrop API Configuration (Optional fallback)
NEXT_PUBLIC_CLIPDROP_API_KEY=your_clipdrop_api_key_here
```

### 2. Get API Keys

#### Remove.bg (Recommended)
1. Visit [https://www.remove.bg/api](https://www.remove.bg/api)
2. Sign up for a free account
3. Get your API key from the dashboard
4. Free tier includes 50 API calls per month

#### Clipdrop (Alternative)
1. Visit [https://clipdrop.co/apis](https://clipdrop.co/apis)
2. Sign up and get your API key
3. Add to your environment variables

### 3. Basic Usage

```typescript
import { initializeBackgroundRemoval } from '@/lib/background-removal/startup'
import { getServiceManager } from '@/lib/background-removal/service-manager'

// Initialize the service
const { success, serviceManager } = await initializeBackgroundRemoval()

if (success && serviceManager) {
  // Remove background from an image
  const result = await serviceManager.removeBackground(imageFile)
  
  if (result.success) {
    console.log('Background removed successfully!')
    // Use result.processedImageUrl
  }
}
```

## Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_REMOVEBG_API_KEY` | Yes* | Remove.bg API key |
| `NEXT_PUBLIC_CLIPDROP_API_KEY` | Yes* | Clipdrop API key |
| `NODE_ENV` | No | Environment (development/production) |

*At least one API key is required

### Service Configuration

The service can be configured through the `ConfigManager`:

```typescript
import { ConfigManager } from '@/lib/background-removal/config'

const configManager = new ConfigManager({
  primaryService: 'removebg',
  fallbackService: 'clipdrop',
  timeout: 30000,
  retryAttempts: 3,
  enableFallback: true,
  maxFileSize: 12 * 1024 * 1024, // 12MB
})
```

### Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `primaryService` | `'removebg'` | Primary service to use |
| `fallbackService` | `'clipdrop'` | Fallback service if primary fails |
| `timeout` | `30000` | Request timeout in milliseconds |
| `retryAttempts` | `3` | Number of retry attempts |
| `enableFallback` | `true` | Enable automatic fallback |
| `maxFileSize` | `12MB` | Maximum file size allowed |
| `supportedFormats` | `['image/jpeg', 'image/png', 'image/webp']` | Supported image formats |

## Development Setup

### 1. Validate Your Setup

```typescript
import { validateDevelopmentSetup } from '@/lib/background-removal/startup'

const validation = validateDevelopmentSetup()

if (!validation.isValid) {
  console.error('Setup issues:', validation.errors)
  console.warn('Warnings:', validation.warnings)
  console.info('Recommendations:', validation.recommendations)
}
```

### 2. Test Service Availability

```typescript
import { quickHealthCheck } from '@/lib/background-removal/startup'

const health = await quickHealthCheck()
console.log('Services healthy:', health.healthy)
console.log('Service status:', health.services)
```

### 3. Development Mode Features

- Detailed logging and error messages
- Configuration validation warnings
- Service health monitoring
- Automatic fallback between services

## API Services

### Remove.bg

- **Best for**: High-quality portrait photos
- **Strengths**: Excellent edge detection, handles hair well
- **Limitations**: 50 free API calls/month
- **Response time**: ~2-5 seconds

### Clipdrop

- **Best for**: General purpose background removal
- **Strengths**: Fast processing, good for various image types
- **Limitations**: Requires paid subscription
- **Response time**: ~1-3 seconds

## Error Handling

The service includes comprehensive error handling:

```typescript
try {
  const result = await serviceManager.removeBackground(imageFile)
} catch (error) {
  if (error instanceof ValidationError) {
    // Handle validation errors (file format, size, etc.)
  } else if (error instanceof ServiceError) {
    // Handle API service errors
  } else if (error instanceof TimeoutError) {
    // Handle timeout errors
  }
}
```

### Common Error Types

- `ValidationError`: Invalid file format or size
- `ServiceError`: API service unavailable or failed
- `TimeoutError`: Request timed out
- `RateLimitError`: API rate limit exceeded
- `ConfigurationError`: Missing or invalid configuration

## Performance Optimization

### File Size Optimization

```typescript
// Validate file before processing
import { validateImage } from '@/lib/background-removal/validation'

const validation = await validateImage(file)
if (!validation.isValid) {
  console.error('Validation failed:', validation.errors)
}
```

### Caching

The service includes session-based caching to avoid reprocessing the same image:

```typescript
// Results are automatically cached during the session
// Subsequent calls with the same image will return cached results
```

## Testing

### Unit Tests

```bash
npm test lib/background-removal
```

### Integration Tests

```bash
# Test with real API keys (requires valid keys in .env.local)
npm test -- --integration
```

### Manual Testing

```typescript
// Test configuration
const configManager = new ConfigManager()
const validation = configManager.validateConfig()
console.log('Config valid:', validation.isValid)

// Test service availability
const status = await configManager.checkServiceAvailability('removebg')
console.log('Service available:', status.isAvailable)
```

## Troubleshooting

### Common Issues

#### "No API keys found"
- Ensure `.env.local` exists in project root
- Check variable names match exactly: `NEXT_PUBLIC_REMOVEBG_API_KEY`
- Restart development server after adding environment variables

#### "Service unavailable"
- Check your API key is valid and not expired
- Verify you haven't exceeded rate limits
- Test API key directly with curl:

```bash
curl -X POST https://api.remove.bg/v1.0/removebg \
  -H "X-Api-Key: YOUR_API_KEY" \
  -F "image_file=@test-image.jpg" \
  -F "size=auto"
```

#### "Request timeout"
- Increase timeout in configuration
- Check network connectivity
- Try with smaller image files

#### "File too large"
- Compress image before upload
- Adjust `maxFileSize` in configuration
- Use supported formats: JPEG, PNG, WebP

### Debug Mode

Enable detailed logging:

```typescript
const result = await initializeBackgroundRemoval({
  logLevel: 'debug'
})
```

### Health Monitoring

Monitor service health in production:

```typescript
// Set up periodic health checks
setInterval(async () => {
  const health = await quickHealthCheck()
  if (!health.healthy) {
    console.error('Background removal services unhealthy:', health.services)
  }
}, 300000) // Check every 5 minutes
```

## Production Deployment

### Environment Variables

Set these in your production environment:

```bash
NEXT_PUBLIC_REMOVEBG_API_KEY=your_production_api_key
NODE_ENV=production
```

### Health Checks

Add health check endpoint:

```typescript
// pages/api/health/background-removal.ts
import { quickHealthCheck } from '@/lib/background-removal/startup'

export default async function handler(req, res) {
  const health = await quickHealthCheck()
  
  res.status(health.healthy ? 200 : 503).json({
    status: health.healthy ? 'healthy' : 'unhealthy',
    services: health.services,
    timestamp: health.timestamp,
  })
}
```

### Monitoring

Monitor these metrics:
- Service availability
- Response times
- Error rates
- API quota usage

## Contributing

When adding new background removal services:

1. Implement the `BackgroundRemovalService` interface
2. Add service configuration to `SERVICE_CONFIGS`
3. Update the `ServiceManager` to include the new service
4. Add tests for the new service
5. Update documentation

## License

This module is part of the Profile Photo Editor application.