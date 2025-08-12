"use client"

import React from "react"
import { cn } from "@/lib/utils"

interface ImageComparisonProps {
  originalImage: string
  processedImage?: string
  className?: string
  showLabels?: boolean
}

export function ImageComparison({
  originalImage,
  processedImage,
  className,
  showLabels = true
}: ImageComparisonProps) {
  return (
    <div className={cn("w-full space-y-4", className)}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Original Image */}
        <div className="space-y-2">
          {showLabels && (
            <h3 className="text-sm font-medium text-center">Original</h3>
          )}
          <div className="relative aspect-square w-full overflow-hidden rounded-lg border bg-muted">
            <img
              src={originalImage}
              alt="Original image before background removal"
              className="h-full w-full object-contain"
            />
          </div>
        </div>

        {/* Processed Image */}
        <div className="space-y-2">
          {showLabels && (
            <h3 className="text-sm font-medium text-center">Background Removed</h3>
          )}
          <div className="relative aspect-square w-full overflow-hidden rounded-lg border">
            {/* Checkered pattern background for transparency */}
            <div 
              className="absolute inset-0 opacity-50"
              style={{
                backgroundImage: `
                  linear-gradient(45deg, #ccc 25%, transparent 25%), 
                  linear-gradient(-45deg, #ccc 25%, transparent 25%), 
                  linear-gradient(45deg, transparent 75%, #ccc 75%), 
                  linear-gradient(-45deg, transparent 75%, #ccc 75%)
                `,
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px'
              }}
              aria-hidden="true"
            />
            {processedImage ? (
              <img
                src={processedImage}
                alt="Image with background removed showing transparent areas"
                className="relative h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-muted/50">
                <span className="text-sm text-muted-foreground">
                  Processing...
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}