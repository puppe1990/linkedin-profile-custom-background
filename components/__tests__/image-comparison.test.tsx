import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { ImageComparison } from '../image-comparison'

describe('ImageComparison', () => {
  const mockOriginalImage = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k='
  const mockProcessedImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

  it('renders both original and processed images', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
      />
    )

    expect(screen.getByAltText('Original image before background removal')).toBeInTheDocument()
    expect(screen.getByAltText('Image with background removed showing transparent areas')).toBeInTheDocument()
  })

  it('displays labels by default', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
      />
    )

    expect(screen.getByText('Original')).toBeInTheDocument()
    expect(screen.getByText('Background Removed')).toBeInTheDocument()
  })

  it('hides labels when showLabels is false', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
        showLabels={false}
      />
    )

    expect(screen.queryByText('Original')).not.toBeInTheDocument()
    expect(screen.queryByText('Background Removed')).not.toBeInTheDocument()
  })

  it('shows processing state when processedImage is not provided', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
      />
    )

    expect(screen.getByText('Processing...')).toBeInTheDocument()
    expect(screen.queryByAltText('Image with background removed showing transparent areas')).not.toBeInTheDocument()
  })

  it('applies custom className', () => {
    const { container } = render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
        className="custom-class"
      />
    )

    expect(container.firstChild).toHaveClass('custom-class')
  })

  it('has proper accessibility attributes', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
      />
    )

    const originalImage = screen.getByAltText('Original image before background removal')
    const processedImage = screen.getByAltText('Image with background removed showing transparent areas')

    expect(originalImage).toHaveAttribute('alt', 'Original image before background removal')
    expect(processedImage).toHaveAttribute('alt', 'Image with background removed showing transparent areas')
  })

  it('has checkered pattern background for transparency visualization', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
      />
    )

    // Find the checkered pattern div
    const checkeredDiv = document.querySelector('[aria-hidden="true"]')
    expect(checkeredDiv).toBeInTheDocument()
    expect(checkeredDiv).toHaveStyle({
      backgroundImage: expect.stringContaining('linear-gradient')
    })
  })

  it('maintains responsive grid layout', () => {
    const { container } = render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
      />
    )

    const gridContainer = container.querySelector('.grid')
    expect(gridContainer).toHaveClass('grid-cols-1', 'md:grid-cols-2')
  })

  it('maintains aspect ratio for images', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
      />
    )

    const imageContainers = document.querySelectorAll('.aspect-square')
    expect(imageContainers).toHaveLength(2)
  })

  it('uses object-contain for proper image scaling', () => {
    render(
      <ImageComparison
        originalImage={mockOriginalImage}
        processedImage={mockProcessedImage}
      />
    )

    const originalImage = screen.getByAltText('Original image before background removal')
    const processedImage = screen.getByAltText('Image with background removed showing transparent areas')

    expect(originalImage).toHaveClass('object-contain')
    expect(processedImage).toHaveClass('object-contain')
  })
})