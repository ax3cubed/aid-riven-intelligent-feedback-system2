import { generateText } from "ai"
import { createOpenAI } from "@ai-sdk/openai"
import type { RubricGroup, AIEvaluationResult, QuestionResponse } from "../types"

// Configure OpenAI client with API key
const openaiClient = createOpenAI({
  apiKey: process.env.NEXT_PUBLIC_OPENAI_API_KEY,
})

interface RubricGenerationParams {
  assignmentTitle: string
  assignmentDescription: string
  pdfFileId?: string
  briefText?: string
  targetGrade?: string
  subject?: string
}

interface OpenAIFile {
  id: string
  object: string
  bytes: number
  created_at: number
  filename: string
  purpose: string
}

class OpenAIService {
  private async uploadFileToOpenAI(file: File): Promise<OpenAIFile> {
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("purpose", "assistants")

      const response = await fetch("https://api.openai.com/v1/files", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_OPENAI_API_KEY}`,
        },
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`OpenAI file upload failed: ${response.statusText}`)
      }

      return await response.json()
    } catch (error) {
      console.error("Error uploading file to OpenAI:", error)
      throw new Error("Failed to upload file to OpenAI")
    }
  }

  async generateRubricFromPDF(params: RubricGenerationParams): Promise<{ rubricGroups: RubricGroup[] }> {
    try {
      const systemPrompt = `You are an expert educational assessment designer. Create comprehensive rubrics that are fair, measurable, and aligned with learning objectives. 

      Analyze the uploaded PDF document to understand the assignment requirements and create an appropriate rubric.

      Always respond with valid JSON only in this exact format:
      {
        "rubricGroups": [
          {
            "title": "Group Title",
            "description": "What this group assesses",
            "weight": 25,
            "questions": [
              {
                "text": "Specific question about student work",
                "type": "binary",
                "weight": 12,
                "criteria": "Clear evaluation criteria"
              },
              {
                "text": "Another assessment question", 
                "type": "scale",
                "weight": 13,
                "scaleMax": 10,
                "criteria": "Detailed scoring criteria"
              }
            ]
          }
        ]
      }`

      let prompt = `Create a detailed assessment rubric for the following assignment:

Title: ${params.assignmentTitle}
Description: ${params.assignmentDescription}
Target Level: ${params.targetGrade || "University level"}
Subject Area: ${params.subject || "General"}`

      if (params.pdfFileId) {
        prompt += `

Please analyze the uploaded PDF document (file ID: ${params.pdfFileId}) to understand the full assignment requirements and create an appropriate rubric based on the document content.`
      } else if (params.briefText) {
        prompt += `

Assignment Brief:
${params.briefText}`
      }

      prompt += `

Create a rubric with 3-5 assessment groups that total exactly 100% weight. Each group should have 2-4 specific, measurable questions.`

      const { text } = await generateText({
        model: openaiClient("gpt-4o"),
        system: systemPrompt,
        prompt: prompt,
        temperature: 0.7,
        maxOutputTokens: 2000,
      })

      // Extract JSON from response
      let jsonStr = text.trim()
      const jsonMatch = jsonStr.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        jsonStr = jsonMatch[0]
      }

      const result = JSON.parse(jsonStr)

      // Validate and normalize the result
      if (!result.rubricGroups || !Array.isArray(result.rubricGroups)) {
        throw new Error("Invalid rubric format")
      }

      // Ensure weights add up to 100
      const totalWeight = result.rubricGroups.reduce((sum: number, group: any) => sum + (group.weight || 0), 0)
      if (Math.abs(totalWeight - 100) > 5) {
        // Normalize weights
        result.rubricGroups.forEach((group: any) => {
          group.weight = Math.round((group.weight / totalWeight) * 100)
        })
      }

      return result
    } catch (error) {
      console.error("Error generating rubric from PDF:", error)
      return this.getFallbackRubric()
    }
  }

  async generateRubric(params: RubricGenerationParams): Promise<{ rubricGroups: RubricGroup[] }> {
    // If we have a PDF file ID, use the PDF-based generation
    if (params.pdfFileId) {
      return this.generateRubricFromPDF(params)
    }

    // Fallback to text-based generation
    try {
      const systemPrompt = `You are an expert educational assessment designer. Create comprehensive rubrics that are fair, measurable, and aligned with learning objectives. Always respond with valid JSON only.`

      const prompt = `Create a detailed assessment rubric for the following assignment:

Title: ${params.assignmentTitle}
Description: ${params.assignmentDescription}
Target Level: ${params.targetGrade || "University level"}
Subject Area: ${params.subject || "General"}

Assignment Brief:
${params.briefText || "No additional brief provided"}

Create a rubric with 3-5 assessment groups that total exactly 100% weight. Each group should have 2-4 specific, measurable questions.

Respond with ONLY a JSON object in this exact format:
{
  "rubricGroups": [
    {
      "title": "Group Title",
      "description": "What this group assesses",
      "weight": 25,
      "questions": [
        {
          "text": "Specific question about student work",
          "type": "binary",
          "weight": 12,
          "criteria": "Clear evaluation criteria"
        }
      ]
    }
  ]
}`

      const { text } = await generateText({
        model: openaiClient("gpt-4o"),
        system: systemPrompt,
        prompt: prompt,
        temperature: 0.7,
        maxOutputTokens: 2000,
      })

      // Extract JSON from response
      let jsonStr = text.trim()
      const jsonMatch = jsonStr.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        jsonStr = jsonMatch[0]
      }

      const result = JSON.parse(jsonStr)

      // Validate and normalize the result
      if (!result.rubricGroups || !Array.isArray(result.rubricGroups)) {
        throw new Error("Invalid rubric format")
      }

      return result
    } catch (error) {
      console.error("Error generating rubric:", error)
      return this.getFallbackRubric()
    }
  }

  async evaluateTextResponse(
    question: string,
    studentAnswer: string,
    criteria: string,
    maxScore: number,
  ): Promise<AIEvaluationResult> {
    try {
      const { text } = await generateText({
        model: openaiClient("gpt-4o"),
        system: `You are an expert academic evaluator. Evaluate student responses against specific criteria.
        
        Return a JSON object with this exact structure:
        {
          "score": number (0 to maxScore),
          "feedback": "Detailed feedback explaining the score",
          "confidence": number (0 to 1),
          "reasoning": "Step-by-step reasoning for the evaluation"
        }
        
        Be fair, constructive, and specific in your evaluation.`,
        prompt: `Question: ${question}
        
        Evaluation Criteria: ${criteria}
        
        Student Answer: ${studentAnswer}
        
        Maximum Score: ${maxScore}
        
        Evaluate this response and provide a score with detailed feedback.`,
      })

      let result
      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          result = JSON.parse(jsonMatch[0])
        } else {
          result = JSON.parse(text)
        }
      } catch (parseError) {
        console.error("Failed to parse evaluation response:", parseError)
        return {
          score: Math.floor(maxScore * 0.7),
          feedback: "Unable to provide AI evaluation at this time. Please review manually.",
          confidence: 0.1,
          reasoning: "AI evaluation failed",
        }
      }

      // Validate score is within bounds
      result.score = Math.max(0, Math.min(result.score, maxScore))

      return result
    } catch (error) {
      console.error("Error evaluating text response:", error)
      return {
        score: Math.floor(maxScore * 0.7),
        feedback: "Unable to provide AI evaluation at this time. Please review manually.",
        confidence: 0.1,
        reasoning: "AI evaluation failed",
      }
    }
  }

  async generateGroupFeedback(
    groupTitle: string,
    responses: QuestionResponse[],
    totalScore: number,
    maxScore: number,
  ): Promise<{ feedback: string; strengths: string[]; improvements: string[] }> {
    try {
      const { text } = await generateText({
        model: openaiClient("gpt-4o"),
        system: `You are an expert academic feedback provider. Generate constructive feedback for a group of assessment questions.
        
        Return a JSON object with this structure:
        {
          "feedback": "Overall feedback for this assessment group",
          "strengths": ["Strength 1", "Strength 2"],
          "improvements": ["Area for improvement 1", "Area for improvement 2"]
        }
        
        Be encouraging, specific, and actionable in your feedback.`,
        prompt: `Assessment Group: ${groupTitle}
        
        Student Responses: ${JSON.stringify(responses, null, 2)}
        
        Score: ${totalScore}/${maxScore} (${Math.round((totalScore / maxScore) * 100)}%)
        
        Generate comprehensive feedback for this assessment group.`,
      })

      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0])
        } else {
          return JSON.parse(text)
        }
      } catch (parseError) {
        console.error("Failed to parse feedback response:", parseError)
        return {
          feedback: `You scored ${totalScore}/${maxScore} on ${groupTitle}. Please review your responses and consider areas for improvement.`,
          strengths: ["Completed the assessment"],
          improvements: ["Review the assessment criteria and improve your responses"],
        }
      }
    } catch (error) {
      console.error("Error generating group feedback:", error)
      return {
        feedback: `You scored ${totalScore}/${maxScore} on ${groupTitle}. Please review your responses and consider areas for improvement.`,
        strengths: ["Completed the assessment"],
        improvements: ["Review the assessment criteria and improve your responses"],
      }
    }
  }

  async analyzeUploadedAssignment(assignmentContent: string, rubricGroups: RubricGroup[]): Promise<QuestionResponse[]> {
    try {
      const responses: QuestionResponse[] = []

      for (const group of rubricGroups) {
        for (const question of group.questions) {
          try {
            const { text } = await generateText({
              model: openaiClient("gpt-4o"),
              system: `You are an expert academic evaluator. Analyze uploaded assignment content against specific rubric questions.
              
              Return a JSON object with this structure:
              {
                "answer": "Extracted answer or assessment",
                "score": number,
                "feedback": "Specific feedback for this criterion",
                "confidence": number (0 to 1)
              }
              
              Extract relevant information from the assignment content and evaluate it against the question criteria.`,
              prompt: `Assignment Content: ${assignmentContent}
              
              Rubric Question: ${question.text}
              Evaluation Criteria: ${question.criteria || "Standard academic criteria"}
              Question Type: ${question.type}
              Maximum Score: ${question.weight}
              
              Analyze the assignment content for this specific question and provide an evaluation.`,
            })

            let evaluation
            try {
              const jsonMatch = text.match(/\{[\s\S]*\}/)
              if (jsonMatch) {
                evaluation = JSON.parse(jsonMatch[0])
              } else {
                evaluation = JSON.parse(text)
              }
            } catch (parseError) {
              console.error("Failed to parse evaluation response:", parseError)
              evaluation = {
                answer: "Unable to analyze",
                score: Math.floor(question.weight * 0.5),
                feedback: "AI analysis failed for this question",
                confidence: 0.1,
              }
            }

            responses.push({
              questionId: question.id,
              answer: evaluation.answer,
              score: Math.max(0, Math.min(evaluation.score, question.weight)),
              feedback: evaluation.feedback,
              aiConfidence: evaluation.confidence,
            })
          } catch (error) {
            console.error(`Error analyzing question ${question.id}:`, error)
            responses.push({
              questionId: question.id,
              answer: "Analysis failed",
              score: 0,
              feedback: "Unable to analyze this question",
              aiConfidence: 0,
            })
          }
        }
      }

      return responses
    } catch (error) {
      console.error("Error analyzing uploaded assignment:", error)
      throw new Error("Failed to analyze uploaded assignment")
    }
  }

  async generateOverallFeedback(
    responses: QuestionResponse[],
    overallScore: number,
    maxScore: number,
  ): Promise<{
    overallFeedback: string
    recommendations: string[]
    strengths: string[]
    areasForImprovement: string[]
  }> {
    try {
      const { text } = await generateText({
        model: openaiClient("gpt-4o"),
        system: `You are an expert academic advisor. Generate comprehensive overall feedback for a student's assessment.
        
        Return a JSON object with this structure:
        {
          "overallFeedback": "Comprehensive overall feedback",
          "recommendations": ["Recommendation 1", "Recommendation 2"],
          "strengths": ["Strength 1", "Strength 2"],
          "areasForImprovement": ["Area 1", "Area 2"]
        }
        
        Be encouraging, specific, and provide actionable advice.`,
        prompt: `Student Assessment Results:
        ${JSON.stringify(responses, null, 2)}
        
        Overall Score: ${overallScore}/${maxScore} (${Math.round((overallScore / maxScore) * 100)}%)
        
        Generate comprehensive feedback including strengths, areas for improvement, and specific recommendations.`,
      })

      try {
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0])
        } else {
          return JSON.parse(text)
        }
      } catch (parseError) {
        console.error("Failed to parse overall feedback response:", parseError)
        return {
          overallFeedback: `You achieved a score of ${overallScore}/${maxScore} (${Math.round((overallScore / maxScore) * 100)}%). Review the detailed feedback for each section to understand your performance.`,
          recommendations: [
            "Review the assessment criteria",
            "Practice similar questions",
            "Seek additional support if needed",
          ],
          strengths: ["Completed the assessment"],
          areasForImprovement: ["Review feedback for specific areas to improve"],
        }
      }
    } catch (error) {
      console.error("Error generating overall feedback:", error)
      return {
        overallFeedback: `You achieved a score of ${overallScore}/${maxScore} (${Math.round((overallScore / maxScore) * 100)}%). Review the detailed feedback for each section to understand your performance.`,
        recommendations: [
          "Review the assessment criteria",
          "Practice similar questions",
          "Seek additional support if needed",
        ],
        strengths: ["Completed the assessment"],
        areasForImprovement: ["Review feedback for specific areas to improve"],
      }
    }
  }

  async uploadPDFFile(file: File): Promise<{ fileId: string; filename: string }> {
    try {
      const uploadedFile = await this.uploadFileToOpenAI(file)
      return {
        fileId: uploadedFile.id,
        filename: uploadedFile.filename,
      }
    } catch (error) {
      console.error("Error uploading PDF to OpenAI:", error)
      throw new Error("Failed to upload PDF file")
    }
  }

  private getFallbackRubric(): { rubricGroups: RubricGroup[] } {
    return {
      rubricGroups: [
        {
          id: "content-quality",
          title: "Content Quality",
          description: "Assessment of content depth, accuracy, and understanding",
          weight: 40,
          questions: [
            {
              id: "understanding",
              text: "Does the response demonstrate clear understanding of the topic?",
              type: "binary",
              weight: 20,
              criteria: "Clear evidence of topic comprehension with accurate information",
            },
            {
              id: "depth",
              text: "Rate the depth of analysis and critical thinking",
              type: "scale",
              weight: 20,
              scaleMax: 10,
              criteria: "Thorough analysis with supporting evidence and critical evaluation",
            },
          ],
        },
        {
          id: "structure-organization",
          title: "Structure and Organization",
          description: "Assessment of logical flow, clarity, and presentation",
          weight: 30,
          questions: [
            {
              id: "organization",
              text: "Is the response well-organized with clear structure?",
              type: "binary",
              weight: 15,
              criteria: "Logical flow with clear introduction, body, and conclusion",
            },
            {
              id: "clarity",
              text: "Rate the clarity and coherence of expression",
              type: "scale",
              weight: 15,
              scaleMax: 10,
              criteria: "Clear, concise, and professional communication throughout",
            },
          ],
        },
        {
          id: "critical-thinking",
          title: "Critical Thinking and Analysis",
          description: "Assessment of analytical and evaluative skills",
          weight: 30,
          questions: [
            {
              id: "analysis",
              text: "Does the response show evidence of critical thinking?",
              type: "binary",
              weight: 15,
              criteria: "Analysis, evaluation, and synthesis of ideas with original insights",
            },
            {
              id: "arguments",
              text: "Rate the quality and strength of arguments presented",
              type: "scale",
              weight: 15,
              scaleMax: 10,
              criteria: "Well-reasoned arguments with appropriate evidence and logical reasoning",
            },
          ],
        },
      ],
    }
  }
}

export const openAIService = new OpenAIService()
