"use client"

import type React from "react"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Upload, Download, RotateCcw, Palette, Sparkles, ImageIcon } from "lucide-react"
import Image from "next/image"
import { BackgroundRemovalProcessor } from "@/components/background-removal-processor"
import { ImageComparison } from "@/components/image-comparison"
import { BackgroundRemovalResult } from "@/lib/background-removal"
import { useImageExport } from "@/hooks/use-image-export"

const backgroundOptions = [
  { id: "none", name: "Transparent", preview: "transparent", color: "transparent" },
  { id: "white", name: "White", preview: "#ffffff", color: "#ffffff" },
  { id: "black", name: "Black", preview: "#000000", color: "#000000" },
  { id: "blue", name: "Professional Blue", preview: "#1e40af", color: "#1e40af" },
  {
    id: "gradient1",
    name: "Blue Gradient",
    preview: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
  },
  {
    id: "gradient2",
    name: "Sunset",
    preview: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
    color: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
  },
  {
    id: "gradient3",
    name: "Ocean",
    preview: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
    color: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
  },
  {
    id: "gradient4",
    name: "Purple Dream",
    preview: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
    color: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
  },
  {
    id: "gradient5",
    name: "Forest",
    preview: "linear-gradient(135deg, #134e5e 0%, #71b280 100%)",
    color: "linear-gradient(135deg, #134e5e 0%, #71b280 100%)",
  },
  {
    id: "gradient6",
    name: "Fire",
    preview: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)",
    color: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)",
  },
  {
    id: "gradient7",
    name: "Royal",
    preview: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
  },
  {
    id: "gradient8",
    name: "Mint",
    preview: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
    color: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
  },
  {
    id: "gradient9",
    name: "Golden Hour",
    preview: "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)",
    color: "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)",
  },
  {
    id: "gradient10",
    name: "Deep Space",
    preview: "linear-gradient(135deg, #000428 0%, #004e92 100%)",
    color: "linear-gradient(135deg, #000428 0%, #004e92 100%)",
  },
  {
    id: "gradient11",
    name: "Cherry Blossom",
    preview: "linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)",
    color: "linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)",
  },
  {
    id: "gradient12",
    name: "Emerald",
    preview: "linear-gradient(135deg, #d299c2 0%, #fef9d7 100%)",
    color: "linear-gradient(135deg, #d299c2 0%, #fef9d7 100%)",
  },
  {
    id: "gradient13",
    name: "Cosmic",
    preview: "linear-gradient(135deg, #ff0844 0%, #ffb199 100%)",
    color: "linear-gradient(135deg, #ff0844 0%, #ffb199 100%)",
  },
  {
    id: "gradient14",
    name: "Arctic",
    preview: "linear-gradient(135deg, #e6ddd4 0%, #d5def5 100%)",
    color: "linear-gradient(135deg, #e6ddd4 0%, #d5def5 100%)",
  },
  {
    id: "gradient15",
    name: "Tropical",
    preview: "linear-gradient(135deg, #ff9a56 0%, #ff6b95 100%)",
    color: "linear-gradient(135deg, #ff9a56 0%, #ff6b95 100%)",
  },
  {
    id: "gradient16",
    name: "Lavender",
    preview: "linear-gradient(135deg, #c471f5 0%, #fa71cd 100%)",
    color: "linear-gradient(135deg, #c471f5 0%, #fa71cd 100%)",
  },
  {
    id: "gradient17",
    name: "Peachy",
    preview: "linear-gradient(135deg, #ff758c 0%, #ff7eb3 100%)",
    color: "linear-gradient(135deg, #ff758c 0%, #ff7eb3 100%)",
  },
  {
    id: "gradient18",
    name: "Aqua",
    preview: "linear-gradient(135deg, #00c6ff 0%, #0072ff 100%)",
    color: "linear-gradient(135deg, #00c6ff 0%, #0072ff 100%)",
  },
  {
    id: "gradient19",
    name: "Neon",
    preview: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
    color: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
  },
  {
    id: "gradient20",
    name: "Professional Gray",
    preview: "linear-gradient(135deg, #bdc3c7 0%, #2c3e50 100%)",
    color: "linear-gradient(135deg, #bdc3c7 0%, #2c3e50 100%)",
  },
  {
    id: "gradient21",
    name: "Warm Sunset",
    preview: "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
    color: "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
  },
  {
    id: "gradient22",
    name: "Cool Breeze",
    preview: "linear-gradient(135deg, #a8caba 0%, #5d4e75 100%)",
    color: "linear-gradient(135deg, #a8caba 0%, #5d4e75 100%)",
  },
  {
    id: "gradient23",
    name: "Rose Gold",
    preview: "linear-gradient(135deg, #f7971e 0%, #ffd200 100%)",
    color: "linear-gradient(135deg, #f7971e 0%, #ffd200 100%)",
  },
  {
    id: "gradient24",
    name: "Midnight",
    preview: "linear-gradient(135deg, #2c3e50 0%, #000000 100%)",
    color: "linear-gradient(135deg, #2c3e50 0%, #000000 100%)",
  },
  {
    id: "gradient25",
    name: "Spring",
    preview: "linear-gradient(135deg, #a8e6cf 0%, #dcedc1 100%)",
    color: "linear-gradient(135deg, #a8e6cf 0%, #dcedc1 100%)",
  },
  {
    id: "gradient26",
    name: "Electric",
    preview: "linear-gradient(135deg, #667db6 0%, #0082c8 100%)",
    color: "linear-gradient(135deg, #667db6 0%, #0082c8 100%)",
  },
  {
    id: "gradient27",
    name: "Coral",
    preview: "linear-gradient(135deg, #ff7b7b 0%, #ff416c 100%)",
    color: "linear-gradient(135deg, #ff7b7b 0%, #ff416c 100%)",
  },
  {
    id: "gradient28",
    name: "Sage",
    preview: "linear-gradient(135deg, #c2e59c 0%, #64b3f4 100%)",
    color: "linear-gradient(135deg, #c2e59c 0%, #64b3f4 100%)",
  },
  {
    id: "pattern1",
    name: "Dots",
    preview: "radial-gradient(circle, #e5e7eb 1px, transparent 1px)",
    color: "radial-gradient(circle, #e5e7eb 1px, transparent 1px)",
  },
]

export default function PhotoEditor() {
  const [uploadedImage, setUploadedImage] = useState<string | null>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [processedImage, setProcessedImage] = useState<string | null>(null)
  const [selectedBackground, setSelectedBackground] = useState("none")
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingError, setProcessingError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Enhanced export functionality
  const {
    isExporting,
    progress: exportProgress,
    error: exportError,
    exportWithBackground,
    exportTransparent,
    clearError: clearExportError,
  } = useImageExport({
    onSuccess: (result) => {
      console.log('Export successful:', result)
    },
    onError: (error) => {
      console.error('Export failed:', error)
    },
  })

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        const result = e.target?.result as string
        setUploadedImage(result)
        setUploadedFile(file)
        setProcessedImage(null)
        setProcessingError(null)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleBackgroundRemovalComplete = (result: BackgroundRemovalResult) => {
    if (result.success && result.processedImageUrl) {
      setProcessedImage(result.processedImageUrl)
      setProcessingError(null)
    }
    setIsProcessing(false)
  }

  const handleBackgroundRemovalError = (error: string) => {
    setProcessingError(error)
    setIsProcessing(false)
  }

  const handleProcessingStart = () => {
    setIsProcessing(true)
    setProcessingError(null)
  }

  const applyBackground = (backgroundId: string) => {
    setSelectedBackground(backgroundId)
  }

  const downloadImage = async () => {
    if (!processedImage) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const img = new window.Image()
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height

      // Apply background
      const selectedBg = backgroundOptions.find((bg) => bg.id === selectedBackground)
      if (selectedBg && selectedBg.id !== "none") {
        if (selectedBg.color.startsWith("linear-gradient")) {
          // Parse the linear gradient and apply it to canvas
          const gradientMatch = selectedBg.color.match(/linear-gradient$$([^,]+),\s*([^)]+)$$/)
          if (gradientMatch) {
            const [, direction, colors] = gradientMatch
            const colorStops = colors.split(/,\s*(?![^()]*\))/)

            // Create linear gradient
            let gradient
            if (direction.includes("135deg")) {
              gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
            } else {
              gradient = ctx.createLinearGradient(0, 0, canvas.width, 0)
            }

            // Add color stops
            colorStops.forEach((colorStop, index) => {
              const color = colorStop.trim().split(" ")[0]
              const stop = index / (colorStops.length - 1)
              gradient.addColorStop(stop, color)
            })

            ctx.fillStyle = gradient
          }
        } else if (selectedBg.color.startsWith("radial-gradient")) {
          // Handle radial gradients (patterns)
          ctx.fillStyle = "#f8f9fa"
          ctx.fillRect(0, 0, canvas.width, canvas.height)

          // Create dot pattern
          ctx.fillStyle = "#e5e7eb"
          const dotSize = 2
          const spacing = 20
          for (let x = 0; x < canvas.width; x += spacing) {
            for (let y = 0; y < canvas.height; y += spacing) {
              ctx.beginPath()
              ctx.arc(x, y, dotSize, 0, 2 * Math.PI)
              ctx.fill()
            }
          }
        } else {
          // Solid color
          ctx.fillStyle = selectedBg.color
        }

        // Fill the background (except for patterns which are already drawn)
        if (!selectedBg.color.startsWith("radial-gradient")) {
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        }
      }

      // Draw the image on top
      ctx.drawImage(img, 0, 0)

      // Download
      const link = document.createElement("a")
      link.download = "profile-photo.png"
      link.href = canvas.toDataURL("image/png", 1.0)
      link.click()
    }
    img.crossOrigin = "anonymous"
    img.src = processedImage
  }

  const downloadImageNew = async () => {
    if (!processedImage) return

    const selectedBg = backgroundOptions.find((bg) => bg.id === selectedBackground)
    if (!selectedBg) return

    try {
      if (selectedBg.id === "none") {
        // Export transparent image
        await exportTransparent(processedImage, {
          filename: 'profile-photo-transparent'
        })
      } else {
        // Export with background
        await exportWithBackground(processedImage, selectedBg, {
          filename: 'profile-photo'
        })
      }
    } catch (error) {
      console.error('Download failed:', error)
    }
  }

  const resetEditor = () => {
    setUploadedImage(null)
    setUploadedFile(null)
    setProcessedImage(null)
    setSelectedBackground("none")
    setProcessingError(null)
    setIsProcessing(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Profile Photo Editor</h1>
          <p className="text-lg text-gray-600">Upload, remove background, and customize your profile photo</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Upload and Preview Section */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="w-5 h-5" />
                  Upload Photo
                </CardTitle>
                <CardDescription>Choose a high-quality photo for best results</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="flex-1"
                    />
                    <Button onClick={() => fileInputRef.current?.click()} variant="outline">
                      Browse
                    </Button>
                  </div>

                  {uploadedImage && (
                    <div className="space-y-4">
                      <div className="relative aspect-square max-w-sm mx-auto bg-gray-100 rounded-lg overflow-hidden">
                        <Image
                          src={uploadedImage || "/placeholder.svg"}
                          alt="Uploaded photo"
                          fill
                          className="object-cover"
                        />
                      </div>

                      <BackgroundRemovalProcessor
                        imageFile={uploadedFile}
                        onStart={handleProcessingStart}
                        onComplete={handleBackgroundRemovalComplete}
                        onError={handleBackgroundRemovalError}
                        disabled={isProcessing}
                        enableFallback={true}
                        showErrorDetails={false}
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {uploadedImage && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ImageIcon className="w-5 h-5" />
                    {processedImage ? "Comparison" : "Preview"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {processedImage ? (
                    <ImageComparison
                      originalImage={uploadedImage}
                      processedImage={processedImage}
                      showLabels={true}
                    />
                  ) : (
                    <div className="relative aspect-square max-w-sm mx-auto bg-gray-100 rounded-lg overflow-hidden">
                      <Image
                        src={uploadedImage || "/placeholder.svg"}
                        alt="Uploaded photo"
                        fill
                        className="object-cover"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {processedImage && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="w-5 h-5" />
                    Final Preview
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div
                    className="relative aspect-square max-w-sm mx-auto rounded-lg overflow-hidden border-2 border-dashed border-gray-300"
                    style={{
                      background:
                        selectedBackground === "none"
                          ? "url(\"data:image/svg+xml,%3csvg width='20' height='20' xmlns='http://www.w3.org/2000/svg'%3e%3cdefs%3e%3cpattern id='a' patternUnits='userSpaceOnUse' width='20' height='20'%3e%3crect fill='%23f8f9fa' width='10' height='10'/%3e%3crect fill='%23e9ecef' x='10' width='10' height='10'/%3e%3crect fill='%23e9ecef' y='10' width='10' height='10'/%3e%3crect fill='%23f8f9fa' x='10' y='10' width='10' height='10'/%3e%3c/pattern%3e%3c/defs%3e%3crect fill='url(%23a)' width='100%25' height='100%25'/%3e%3c/svg%3e\")"
                          : backgroundOptions.find((bg) => bg.id === selectedBackground)?.color,
                    }}
                  >
                    <Image
                      src={processedImage || "/placeholder.svg"}
                      alt="Processed photo with selected background"
                      fill
                      className="object-cover"
                    />
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Background Options Section */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="w-5 h-5" />
                  Background Options
                </CardTitle>
                <CardDescription>
                  {!processedImage 
                    ? "Remove background first to apply custom backgrounds"
                    : "Choose a background for your profile photo"
                  }
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="solid" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="solid">Solid</TabsTrigger>
                    <TabsTrigger value="gradient">Gradient</TabsTrigger>
                    <TabsTrigger value="pattern">Pattern</TabsTrigger>
                  </TabsList>

                  <TabsContent value="solid" className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      {backgroundOptions
                        .filter((bg) => ["none", "white", "black", "blue"].includes(bg.id))
                        .map((bg) => (
                          <button
                            key={bg.id}
                            onClick={() => applyBackground(bg.id)}
                            disabled={!processedImage || isProcessing}
                            className={`p-3 rounded-lg border-2 transition-all ${
                              selectedBackground === bg.id
                                ? "border-blue-500 ring-2 ring-blue-200"
                                : "border-gray-200 hover:border-gray-300"
                            } ${
                              !processedImage || isProcessing 
                                ? "opacity-50 cursor-not-allowed" 
                                : ""
                            }`}
                          >
                            <div
                              className="w-full h-12 rounded mb-2"
                              style={{
                                background:
                                  bg.id === "none"
                                    ? "url(\"data:image/svg+xml,%3csvg width='20' height='20' xmlns='http://www.w3.org/2000/svg'%3e%3cdefs%3e%3cpattern id='a' patternUnits='userSpaceOnUse' width='20' height='20'%3e%3crect fill='%23f8f9fa' width='10' height='10'/%3e%3crect fill='%23e9ecef' x='10' width='10' height='10'/%3e%3crect fill='%23e9ecef' y='10' width='10' height='10'/%3e%3crect fill='%23f8f9fa' x='10' y='10' width='10' height='10'/%3e%3c/pattern%3e%3c/defs%3e%3crect fill='url(%23a)' width='100%25' height='100%25'/%3e%3c/svg%3e\")"
                                    : bg.color,
                              }}
                            />
                            <p className="text-sm font-medium">{bg.name}</p>
                          </button>
                        ))}
                    </div>
                  </TabsContent>

                  <TabsContent value="gradient" className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                      {backgroundOptions
                        .filter((bg) => bg.id.startsWith("gradient"))
                        .map((bg) => (
                          <button
                            key={bg.id}
                            onClick={() => applyBackground(bg.id)}
                            disabled={!processedImage || isProcessing}
                            className={`p-3 rounded-lg border-2 transition-all ${
                              selectedBackground === bg.id
                                ? "border-blue-500 ring-2 ring-blue-200"
                                : "border-gray-200 hover:border-gray-300"
                            } ${
                              !processedImage || isProcessing 
                                ? "opacity-50 cursor-not-allowed" 
                                : ""
                            }`}
                          >
                            <div className="w-full h-12 rounded mb-2" style={{ background: bg.color }} />
                            <p className="text-xs font-medium text-center">{bg.name}</p>
                          </button>
                        ))}
                    </div>
                  </TabsContent>

                  <TabsContent value="pattern" className="space-y-4">
                    <div className="grid grid-cols-1 gap-3">
                      {backgroundOptions
                        .filter((bg) => bg.id.startsWith("pattern"))
                        .map((bg) => (
                          <button
                            key={bg.id}
                            onClick={() => applyBackground(bg.id)}
                            disabled={!processedImage || isProcessing}
                            className={`p-3 rounded-lg border-2 transition-all ${
                              selectedBackground === bg.id
                                ? "border-blue-500 ring-2 ring-blue-200"
                                : "border-gray-200 hover:border-gray-300"
                            } ${
                              !processedImage || isProcessing 
                                ? "opacity-50 cursor-not-allowed" 
                                : ""
                            }`}
                          >
                            <div
                              className="w-full h-12 rounded mb-2"
                              style={{
                                background: bg.color,
                                backgroundSize: "20px 20px",
                              }}
                            />
                            <p className="text-sm font-medium">{bg.name}</p>
                          </button>
                        ))}
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {processedImage && (
              <Card>
                <CardHeader>
                  <CardTitle>Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {exportProgress && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>{exportProgress.message}</span>
                        <span>{exportProgress.progress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                          style={{ width: `${exportProgress.progress}%` }}
                        />
                      </div>
                    </div>
                  )}
                  
                  {exportError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                      <p className="text-sm text-red-600">{exportError}</p>
                      <Button 
                        onClick={clearExportError}
                        variant="outline"
                        size="sm"
                        className="mt-2"
                      >
                        Dismiss
                      </Button>
                    </div>
                  )}

                  <Button 
                    onClick={downloadImageNew} 
                    disabled={isProcessing || isExporting}
                    className="w-full"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    {isExporting ? 'Exporting...' : 'Download Photo'}
                  </Button>
                  <Button 
                    onClick={resetEditor} 
                    variant="outline" 
                    disabled={isProcessing || isExporting}
                    className="w-full bg-transparent"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Start Over
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Features Section */}
        <div className="mt-12 grid md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Sparkles className="w-5 h-5 text-blue-600" />
                </div>
                <h3 className="font-semibold">AI Background Removal</h3>
              </div>
              <p className="text-sm text-gray-600">
                Automatically remove backgrounds with precision using advanced AI technology.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Palette className="w-5 h-5 text-green-600" />
                </div>
                <h3 className="font-semibold">Custom Backgrounds</h3>
              </div>
              <p className="text-sm text-gray-600">
                Choose from solid colors, gradients, and patterns to create the perfect backdrop.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Download className="w-5 h-5 text-purple-600" />
                </div>
                <h3 className="font-semibold">High Quality Export</h3>
              </div>
              <p className="text-sm text-gray-600">
                Download your edited photos in high resolution, perfect for any platform.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Hidden canvas for image processing */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  )
}
