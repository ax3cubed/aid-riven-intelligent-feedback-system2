"use client"

import { useState, useEffect } from "react"
import { useAuth } from "./AuthContext"
import { ArrowLeft, Clock, CheckCircle, FileText, Brain, AlertTriangle, Upload } from "lucide-react"
import type { Assignment } from "../types"
import { toast } from "sonner"
import { Button } from "./ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Badge } from "./ui/badge"
import { Textarea } from "./ui/textarea"
import { MarkdownViewer } from "./ui/MarkdownViewer"
import { PDFViewer } from "./ui/PDFViewer"

interface StudentAssessmentProps {
  assignment: Assignment
  onBack: () => void
}

export function StudentAssessment({ assignment, onBack }: StudentAssessmentProps) {
  const { user } = useAuth()
  const [responses, setResponses] = useState<Record<string, any>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState<string>("")

  useEffect(() => {
    const updateTimeRemaining = () => {
      const now = new Date()
      const timeLeft = assignment.dueDate.getTime() - now.getTime()
      
      if (timeLeft <= 0) {
        setTimeRemaining("Overdue")
        return
      }

      const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24))
      const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
      const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60))

      if (days > 0) {
        setTimeRemaining(`${days}d ${hours}h remaining`)
      } else if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m remaining`)
      } else {
        setTimeRemaining(`${minutes}m remaining`)
      }
    }

    updateTimeRemaining()
    const interval = setInterval(updateTimeRemaining, 60000) // Update every minute

    return () => clearInterval(interval)
  }, [assignment.dueDate])

  const handleInputChange = (questionId: string, value: any) => {
    setResponses(prev => ({
      ...prev,
      [questionId]: value
    }))
  }

  const handleSubmit = async () => {
    if (!user) return

    // Basic validation - check if main response is provided
    if (!responses["main-response"] || responses["main-response"].trim() === "") {
      toast.error("Please provide a response to the assignment")
      return
    }

    setIsSubmitting(true)
    try {
      // Here you would submit to your backend
      // For now, just show success
      await new Promise(resolve => setTimeout(resolve, 2000)) // Simulate API call
      
      toast.success("Assignment submitted successfully!")
      onBack()
    } catch (error) {
      console.error("Error submitting assignment:", error)
      toast.error("Failed to submit assignment")
    } finally {
      setIsSubmitting(false)
    }
  }

const formatDate = (date: string | Date) => {
  const parsedDate = typeof date === "string" ? new Date(date) : date;
  return parsedDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

  const isOverdue = assignment.dueDate < new Date()

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center gap-4">
              <Button variant="ghost" onClick={onBack} className="flex items-center gap-2">
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{assignment.title}</h1>
                <div className="flex items-center gap-4 mt-1 text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    Due: {formatDate(assignment.dueDate)}
                  </span>
                  <Badge variant={isOverdue ? "destructive" : "outline"}>
                    {timeRemaining}
                  </Badge>
                </div>
              </div>
            </div>
            {!isOverdue && (
              <Button 
                onClick={handleSubmit} 
                disabled={isSubmitting}
                className="flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    Submit Assignment
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Assignment Description */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Assignment Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose max-w-none">
                <MarkdownViewer content={assignment.description} />
              </div>
              
              {/* Assignment Brief */}
              {assignment.briefText && (
                <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2 flex items-center gap-2">
                    <Brain className="w-4 h-4" />
                    Assignment Brief
                  </h4>
                  <div className="text-blue-800">
                    <MarkdownViewer content={assignment.briefText} />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Questions */}
          <Card>
            <CardHeader>
              <CardTitle>Assessment Questions</CardTitle>
              <CardDescription>
                Complete the assessment below based on the assignment brief and requirements.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="border-b border-gray-200 pb-6">
                  <h4 className="font-medium text-gray-900 mb-2">
                    1. Written Response
                  </h4>
                  <p className="text-sm text-gray-600 mb-3">
                    Provide your analysis and response to the assignment requirements.
                  </p>
                  <Textarea
                    placeholder="Enter your response here..."
                    value={responses["main-response"] || ""}
                    onChange={(e) => handleInputChange("main-response", e.target.value)}
                    className="mt-2"
                    rows={8}
                  />
                </div>

                <div className="border-b border-gray-200 pb-6">
                  <h4 className="font-medium text-gray-900 mb-2">
                    2. File Upload (Optional)
                  </h4>
                  <p className="text-sm text-gray-600 mb-3">
                    Upload any supporting documents or files for your submission.
                  </p>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-600">
                      Drag and drop files here, or click to browse
                    </p>
                    <Button variant="outline" className="mt-2">
                      Choose Files
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Submission Warning */}
          {isOverdue && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-red-700">
                  <AlertTriangle className="w-5 h-5" />
                  <span className="font-medium">Assignment Overdue</span>
                </div>
                <p className="text-red-600 mt-1">
                  This assignment was due on {formatDate(assignment.dueDate)}. 
                  Contact your instructor for late submission options.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
