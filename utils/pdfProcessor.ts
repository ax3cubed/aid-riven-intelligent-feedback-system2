export interface PDFProcessingResult {
  text: string
  markdown: string
  metadata: {
    pages: number
    wordCount: number
    extractedAt: Date
  }
}

export class PDFProcessor {
  async extractTextFromPDF(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()

      reader.onload = async (e) => {
        try {
          const arrayBuffer = e.target?.result as ArrayBuffer
          const uint8Array = new Uint8Array(arrayBuffer)

          // Convert to string for basic text extraction
          const text = new TextDecoder("utf-8", { fatal: false }).decode(uint8Array)

          // Extract readable text using various PDF patterns
          let extractedText = this.extractReadableText(text)

          if (extractedText.length < 50) {
            // Try alternative extraction method
            extractedText = this.alternativeExtraction(text)
          }

          if (extractedText.length < 20) {
            throw new Error("Could not extract sufficient text from PDF. The file may be image-based or corrupted.")
          }

          resolve(extractedText)
        } catch (error) {
          reject(new Error("Failed to process PDF file. Please ensure it contains readable text."))
        }
      }

      reader.onerror = () => reject(new Error("Failed to read PDF file"))
      reader.readAsArrayBuffer(file)
    })
  }

  private extractReadableText(pdfContent: string): string {
    let text = ""

    // Method 1: Extract text between BT/ET markers (common in PDFs)
    const btEtMatches = pdfContent.match(/BT\s*(.*?)\s*ET/gs)
    if (btEtMatches) {
      text = btEtMatches.map((match) => match.replace(/BT\s*|\s*ET/g, "")).join(" ")
    }

    // Method 2: Extract text from Tj operators
    const tjMatches = pdfContent.match(/$$(.*?)$$\s*Tj/g)
    if (tjMatches && tjMatches.length > 0) {
      const tjText = tjMatches.map((match) => match.replace(/$$(.*?)$$\s*Tj/, "$1")).join(" ")
      text = text.length > tjText.length ? text : tjText
    }

    // Method 3: Extract text from TJ arrays
    const tjArrayMatches = pdfContent.match(/\[(.*?)\]\s*TJ/g)
    if (tjArrayMatches && tjArrayMatches.length > 0) {
      const tjArrayText = tjArrayMatches
        .map((match) => {
          const content = match.replace(/\[(.*?)\]\s*TJ/, "$1")
          return content.replace(/$$(.*?)$$/g, "$1")
        })
        .join(" ")
      text = text.length > tjArrayText.length ? text : tjArrayText
    }

    // Clean up the extracted text
    return this.cleanExtractedText(text)
  }

  private alternativeExtraction(pdfContent: string): string {
    // Look for readable text patterns
    const patterns = [/stream\s*(.*?)\s*endstream/gs, />\s*([A-Za-z].*?)\s*</g, /$$(.*?)$$/g]

    let bestText = ""

    for (const pattern of patterns) {
      const matches = pdfContent.match(pattern)
      if (matches) {
        const candidateText = matches.map((match) => match.replace(pattern, "$1")).join(" ")

        const cleanText = this.cleanExtractedText(candidateText)
        if (cleanText.length > bestText.length) {
          bestText = cleanText
        }
      }
    }

    return bestText
  }

  private cleanExtractedText(text: string): string {
    return (
      text
        // Remove PDF-specific characters and commands
        .replace(/[^\w\s.,!?;:()\-'"]/g, " ")
        // Remove multiple spaces
        .replace(/\s+/g, " ")
        // Remove common PDF artifacts
        .replace(/\b(obj|endobj|stream|endstream|xref|trailer)\b/gi, "")
        // Clean up punctuation
        .replace(/\s+([.,!?;:])/g, "$1")
        .replace(/([.,!?;:])\s*([.,!?;:])/g, "$1 $2")
        // Trim and normalize
        .trim()
    )
  }

  async processPDFToMarkdown(file: File): Promise<PDFProcessingResult> {
    try {
      // Extract text from PDF
      const extractedText = await this.extractTextFromPDF(file)

      // Convert to markdown using AI service
      const { openAIService } = await import("../services/openai")
      const markdown = await openAIService.convertTextToMarkdown(extractedText)

      // Calculate metadata
      const wordCount = extractedText.split(/\s+/).length
      const estimatedPages = Math.ceil(wordCount / 250) // Rough estimate

      return {
        text: extractedText,
        markdown,
        metadata: {
          pages: estimatedPages,
          wordCount,
          extractedAt: new Date(),
        },
      }
    } catch (error) {
      throw new Error(`PDF processing failed: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  validatePDFFile(file: File): { isValid: boolean; error?: string } {
    // Check file type
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return { isValid: false, error: "File must be a PDF document" }
    }

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      return { isValid: false, error: "PDF file must be smaller than 10MB" }
    }

    // Check minimum file size (avoid empty files)
    if (file.size < 1024) {
      return { isValid: false, error: "PDF file appears to be too small or empty" }
    }

    return { isValid: true }
  }
}

export const pdfProcessor = new PDFProcessor()
