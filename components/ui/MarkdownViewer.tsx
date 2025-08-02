"use client"

import type React from "react"
import { Card, CardContent } from "./card"
import { FileText, Calendar, Hash } from "lucide-react"

interface MarkdownViewerProps {
  content: string
  metadata?: {
    pages?: number
    wordCount?: number
    extractedAt?: Date
  }
  className?: string
  showMetadata?: boolean
}

export function MarkdownViewer({ content, metadata, className = "", showMetadata = true }: MarkdownViewerProps) {
  const formatMarkdown = (markdown: string) => {
    // Split content into lines for processing
    const lines = markdown.split("\n")
    const elements: React.ReactNode[] = []
    let currentList: string[] = []
    let listType: "ul" | "ol" | null = null

    const flushList = () => {
      if (currentList.length > 0) {
        const ListComponent = listType === "ol" ? "ol" : "ul"
        elements.push(
          <ListComponent key={elements.length} className="list-disc list-inside ml-4 mb-4 space-y-1">
            {currentList.map((item, index) => (
              <li key={index} className="text-gray-700">
                {item}
              </li>
            ))}
          </ListComponent>,
        )
        currentList = []
        listType = null
      }
    }

    lines.forEach((line, index) => {
      const trimmedLine = line.trim()

      if (!trimmedLine) {
        flushList()
        return
      }

      // Headers
      if (trimmedLine.startsWith("# ")) {
        flushList()
        elements.push(
          <h1 key={index} className="text-3xl font-bold mb-4 text-gray-900 border-b pb-2">
            {trimmedLine.substring(2)}
          </h1>,
        )
      } else if (trimmedLine.startsWith("## ")) {
        flushList()
        elements.push(
          <h2 key={index} className="text-2xl font-semibold mb-3 text-gray-800">
            {trimmedLine.substring(3)}
          </h2>,
        )
      } else if (trimmedLine.startsWith("### ")) {
        flushList()
        elements.push(
          <h3 key={index} className="text-xl font-medium mb-2 text-gray-800">
            {trimmedLine.substring(4)}
          </h3>,
        )
      } else if (trimmedLine.startsWith("#### ")) {
        flushList()
        elements.push(
          <h4 key={index} className="text-lg font-medium mb-2 text-gray-700">
            {trimmedLine.substring(5)}
          </h4>,
        )
      }
      // Unordered lists
      else if (trimmedLine.match(/^[-*+]\s/)) {
        if (listType !== "ul") {
          flushList()
          listType = "ul"
        }
        currentList.push(trimmedLine.substring(2))
      }
      // Ordered lists
      else if (trimmedLine.match(/^\d+\.\s/)) {
        if (listType !== "ol") {
          flushList()
          listType = "ol"
        }
        const match = trimmedLine.match(/^\d+\.\s(.*)/)
        if (match) {
          currentList.push(match[1])
        }
      }
      // Blockquotes
      else if (trimmedLine.startsWith("> ")) {
        flushList()
        elements.push(
          <blockquote key={index} className="border-l-4 border-blue-500 pl-4 py-2 mb-4 bg-blue-50 italic text-gray-700">
            {trimmedLine.substring(2)}
          </blockquote>,
        )
      }
      // Code blocks (simplified)
      else if (trimmedLine.startsWith("```")) {
        flushList()
        // Skip for now, could be enhanced
      }
      // Regular paragraphs
      else {
        flushList()
        // Process inline formatting
        const processedText = processInlineFormatting(trimmedLine)
        elements.push(
          <p key={index} className="mb-3 text-gray-700 leading-relaxed">
            {processedText}
          </p>,
        )
      }
    })

    flushList() // Flush any remaining list items

    return elements
  }

  const processInlineFormatting = (text: string) => {
    // Split text by formatting markers and process
    const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g)

    return parts.map((part, index) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={index}>{part.slice(2, -2)}</strong>
      } else if (part.startsWith("*") && part.endsWith("*")) {
        return <em key={index}>{part.slice(1, -1)}</em>
      } else if (part.startsWith("`") && part.endsWith("`")) {
        return (
          <code key={index} className="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">
            {part.slice(1, -1)}
          </code>
        )
      }
      return part
    })
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {showMetadata && metadata && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex flex-wrap gap-4 text-sm text-gray-600">
              {metadata.pages && (
                <div className="flex items-center gap-1">
                  <FileText className="w-4 h-4" />
                  <span>
                    {metadata.pages} page{metadata.pages !== 1 ? "s" : ""}
                  </span>
                </div>
              )}
              {metadata.wordCount && (
                <div className="flex items-center gap-1">
                  <Hash className="w-4 h-4" />
                  <span>{metadata.wordCount.toLocaleString()} words</span>
                </div>
              )}
              {metadata.extractedAt && (
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  <span>Processed {metadata.extractedAt.toLocaleDateString()}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          <div className="prose prose-gray max-w-none">{formatMarkdown(content)}</div>
        </CardContent>
      </Card>
    </div>
  )
}
