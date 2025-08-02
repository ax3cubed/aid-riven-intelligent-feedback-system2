export interface PDFUploadResult {
  file: File
  base64: string
  openAIFileId?: string
  metadata: {
    size: number
    name: string
    type: string
    uploadedAt: Date
  }
}

export class PDFUtils {
  async convertToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()

      reader.onload = () => {
        const result = reader.result as string
        // Remove the data URL prefix to get just the base64 string
        const base64 = result.split(",")[1]
        resolve(base64)
      }

      reader.onerror = () => {
        reject(new Error("Failed to convert PDF to base64"))
      }

      reader.readAsDataURL(file)
    })
  }

  async processPDFUpload(file: File): Promise<PDFUploadResult> {
    try {
      // Validate PDF file
      const validation = this.validatePDFFile(file)
      if (!validation.isValid) {
        throw new Error(validation.error)
      }

      // Convert to base64
      const base64 = await this.convertToBase64(file)

      // Upload to OpenAI (optional - can be done later)
      let openAIFileId: string | undefined

      try {
        const { openAIService } = await import("../services/openai")
        const uploadResult = await openAIService.uploadPDFFile(file)
        openAIFileId = uploadResult.fileId
      } catch (error) {
        console.warn("Failed to upload to OpenAI, will retry later:", error)
        // Continue without OpenAI file ID - can be uploaded later
      }

      return {
        file,
        base64,
        openAIFileId,
        metadata: {
          size: file.size,
          name: file.name,
          type: file.type,
          uploadedAt: new Date(),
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

    // Check file size (max 25MB for OpenAI)
    if (file.size > 25 * 1024 * 1024) {
      return { isValid: false, error: "PDF file must be smaller than 25MB" }
    }

    // Check minimum file size (avoid empty files)
    if (file.size < 1024) {
      return { isValid: false, error: "PDF file appears to be too small or empty" }
    }

    return { isValid: true }
  }

  generatePDFDataURL(base64: string): string {
    return `data:application/pdf;base64,${base64}`
  }

  async retryOpenAIUpload(file: File): Promise<string> {
    try {
      const { openAIService } = await import("../services/openai")
      const uploadResult = await openAIService.uploadPDFFile(file)
      return uploadResult.fileId
    } catch (error) {
      console.error("Failed to upload PDF to OpenAI:", error)
      throw new Error("Failed to upload PDF to OpenAI")
    }
  }
}

export const pdfUtils = new PDFUtils()
