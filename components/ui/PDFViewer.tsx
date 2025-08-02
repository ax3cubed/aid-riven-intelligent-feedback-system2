"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "./card"
import { Button } from "./button"
import { Badge } from "./badge"
import { Alert, AlertDescription } from "./alert"
import { FileText, Download, ZoomIn, ZoomOut, Maximize2, AlertCircle, Loader2 } from "lucide-react"

interface PDFViewerProps {
  base64: string
  filename: string
  metadata?: {
    size: number
    uploadedAt: Date
    pages?: number
  }
  className?: string
  showControls?: boolean
  showMetadata?: boolean
  height?: string
}

export function PDFViewer({
  base64,
  filename,
  metadata,
  className = "",
  showControls = true,
  showMetadata = true,
  height = "600px",
}: PDFViewerProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(100)

  const pdfDataURL = `data:application/pdf;base64,${base64}`

  const handleLoad = () => {
    setIsLoading(false)
    setError(null)
  }

  const handleError = () => {
    setIsLoading(false)
    setError("Failed to load PDF. The file may be corrupted or invalid.")
  }

  const handleDownload = () => {
    const link = document.createElement("a")
    link.href = pdfDataURL
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 25, 200))
  }

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 25, 50))
  }

  const handleFullscreen = () => {
    window.open(pdfDataURL, "_blank")
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <Card className={className}>
      {showMetadata && (
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-red-500" />
              <CardTitle className="text-lg">{filename}</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              {metadata && (
                <>
                  <Badge variant="outline">{formatFileSize(metadata.size)}</Badge>
                  {metadata.pages && <Badge variant="outline">{metadata.pages} pages</Badge>}
                </>
              )}
            </div>
          </div>
          {metadata && <p className="text-sm text-gray-600">Uploaded {formatDate(metadata.uploadedAt)}</p>}
        </CardHeader>
      )}

      <CardContent className="p-0">
        {showControls && (
          <div className="flex items-center justify-between p-4 border-b bg-gray-50">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleZoomOut} disabled={zoom <= 50}>
                <ZoomOut className="w-4 h-4" />
              </Button>
              <span className="text-sm font-medium min-w-[60px] text-center">{zoom}%</span>
              <Button variant="outline" size="sm" onClick={handleZoomIn} disabled={zoom >= 200}>
                <ZoomIn className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleFullscreen}>
                <Maximize2 className="w-4 h-4 mr-1" />
                Fullscreen
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="w-4 h-4 mr-1" />
                Download
              </Button>
            </div>
          </div>
        )}

        <div className="relative" style={{ height }}>
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
              <div className="text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-gray-400" />
                <p className="text-sm text-gray-600">Loading PDF...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <Alert variant="destructive" className="max-w-md">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            </div>
          )}

          <iframe
            src={`${pdfDataURL}#zoom=${zoom}`}
            className="w-full h-full border-0"
            title={filename}
            onLoad={handleLoad}
            onError={handleError}
            style={{ display: error ? "none" : "block" }}
          />
        </div>
      </CardContent>
    </Card>
  )
}
