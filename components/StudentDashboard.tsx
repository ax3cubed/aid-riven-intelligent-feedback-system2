"use client"

import { useState, useEffect } from "react"
import { useAuth } from "./AuthContext"
import { BookOpen, Clock, CheckCircle, AlertCircle, Brain, LogOut, FileText, TrendingUp, RefreshCw } from "lucide-react"
import type { Assignment, StudentResponse } from "../types"
import { toast } from "sonner"
import { Button } from "./ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Badge } from "./ui/badge"
import { Progress } from "./ui/progress"
import { MarkdownViewer } from "./ui/MarkdownViewer"
import { assignmentService } from "../services/assignmentService"

interface StudentDashboardProps {
  onSelectAssignment: (assignment: Assignment) => void
}

export function StudentDashboard({ onSelectAssignment }: StudentDashboardProps) {
  const { user, logout } = useAuth()
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [responses, setResponses] = useState<StudentResponse[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    setIsLoading(true)
    try {
      // Load published assignments for students
      const publishedAssignments = await assignmentService.getAssignments()
      const filteredAssignments = publishedAssignments.filter(assignment => assignment.status === "published")
      
      // Fetch student responses from API
      let studentResponses: StudentResponse[] = []
      if (user?.id) {
        try {
          const res = await fetch(`/api/responses?studentId=${user.id}`)
          const result = await res.json()
          if (result.success && Array.isArray(result.responses)) {
            studentResponses = result.responses
          }
        } catch (err) {
          console.error("Error fetching student responses:", err)
        }
      }
      setAssignments(filteredAssignments)
      setResponses(studentResponses)
    } catch (error) {
      console.error("Error loading dashboard data:", error)
      toast.error("Failed to load assignments")
    } finally {
      setIsLoading(false)
    }
  }

  const getAssignmentStatus = (assignment: Assignment) => {
    const response = responses.find((r) => r.assignmentId === assignment.id)
    const now = new Date()
    const isOverdue = assignment.dueDate < now

    if (response) {
      return {
        status: response.status,
        score: response.overallScore,
        variant: response.status === "reviewed" ? "default" : "secondary",
      }
    }

    if (isOverdue) {
      return {
        status: "overdue",
        variant: "destructive",
      }
    }

    return {
      status: "pending",
      variant: "outline",
    }
  }

  const formatDate = (date: Date) => {
    // Ensure date is a Date object
    const d = typeof date === "string" ? new Date(date) : date
    if (isNaN(d.getTime())) return "Invalid date"
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  const getProgressPercentage = () => {
    if (assignments.length === 0) return 0
    const completedAssignments = responses.filter((r) => r.status === "reviewed").length
    return Math.round((completedAssignments / assignments.length) * 100)
  }

  const getPDFBase64 = (assignment: Assignment): string | null => {
    // Mock base64 PDF data - in real app, this would come from the server
    if (assignment.briefText?.includes("PDF Document")) {
      return "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKPD4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgovTWVkaWFCb3ggWzAgMCA2MTIgNzkyXQovUmVzb3VyY2VzIDw8CiUgT2JqZWN0IHJlZmVyZW5jZXMgZm9yIGZvbnRzLCBpbWFnZXMsIGV0Yy4KPj4KL0NvbnRlbnRzIDQgMCBSCj4+CmVuZG9iago0IDAgb2JqCjw8Ci9MZW5ndGggMTIzCj4+CnN0cmVhbQpCVApxCjEgMCAwIDEgNTAgNzAwIGNtCi9GMSA4NiBUZgooU2FtcGxlIFBERiBEb2N1bWVudCkgVGoKRVQKZW5kc3RyZWFtCmVuZG9iago1IDAgb2JqCjw8Ci9UeXBlIC9Gb250CiUgRm9udCBkZXNjcmlwdGlvbiBnb2VzIGhlcmUKPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZgowMDAwMDAwMDA5IDAwMDAwIG4KMDAwMDAwMDA3NCAKMDAwMCBuCjAwMDAwMDAxNzggMDAwMDAgbgowMDAwMDAwMzAzIDAwMDAwIG4KMDAwMDAwMDM1MSAwMDAwMCBuCnRyYWlsZXIKPDwKL1NpemUgNgovUm9vdCAxIDAgUgo+PgpzdGFydHhyZWYKNDEwCiUlRU9G"
    }
    return null
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Welcome back, {user?.name}</h1>
              <p className="mt-1 text-sm text-gray-500">Track your assignments and academic progress</p>
            </div>
            <Button variant="outline" onClick={logout} className="flex items-center gap-2">
              <LogOut className="w-4 h-4" />
              Logout
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs defaultValue="assignments">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
            <TabsTrigger value="progress">Progress</TabsTrigger>
            <TabsTrigger value="submissions">Submissions</TabsTrigger>
          </TabsList>

          <TabsContent value="assignments" className="mt-6">
            <div className="space-y-6">
              {assignments.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-12">
                    <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No assignments available</h3>
                    <p className="text-gray-600">Check back later for new assignments from your instructors</p>
                  </CardContent>
                </Card>
              ) : (
                assignments.map((assignment) => {
                  const status = getAssignmentStatus(assignment)
                  const pdfBase64 = getPDFBase64(assignment)

                  return (
                    <Card key={assignment.id} className="hover:shadow-lg transition-shadow">
                      <CardHeader>
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <CardTitle className="text-xl flex items-center gap-2">
                              {assignment.title}
                              {assignment.briefText && (
                                <Brain className="w-5 h-5 text-blue-500" />
                              )}
                            </CardTitle>
                            <CardDescription className="mt-2">{assignment.description}</CardDescription>
                            <div className="flex gap-4 mt-4 text-sm text-gray-600">
                              <span>Due: {formatDate(assignment.dueDate)}</span>
                              <Badge variant={status.variant as any}>
                                {status.status}
                                {status.score && ` (${status.score}%)`}
                              </Badge>
                            </div>
                          </div>
                          <Button onClick={() => onSelectAssignment(assignment)}>
                            Start Assignment
                          </Button>
                        </div>
                      </CardHeader>
                      {(assignment.briefText || pdfBase64) && (
                        <CardContent>
                          <div className="border-t pt-4">
                            <h4 className="font-medium mb-2">Assignment Brief</h4>
                            {assignment.briefText && (
                              <div className="mb-4">
                                <MarkdownViewer content={assignment.briefText} />
                              </div>
                            )}
                          </div>
                        </CardContent>
                      )}
                    </Card>
                  )
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="progress" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Academic Progress
                </CardTitle>
                <CardDescription>Your overall performance and completion statistics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">Assignment Completion</span>
                      <span className="text-sm text-gray-600">{getProgressPercentage()}%</span>
                    </div>
                    <Progress value={getProgressPercentage()} className="h-2" />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="text-center p-4 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">{assignments.length}</div>
                      <div className="text-sm text-gray-600">Total Assignments</div>
                    </div>
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">
                        {responses.filter((r) => r.status === "reviewed").length}
                      </div>
                      <div className="text-sm text-gray-600">Completed</div>
                    </div>
                    <div className="text-center p-4 bg-orange-50 rounded-lg">
                      <div className="text-2xl font-bold text-orange-600">
                        {responses.filter((r) => r.status === "submitted").length}
                      </div>
                      <div className="text-sm text-gray-600">Pending Review</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="submissions" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Recent Submissions
                </CardTitle>
                <CardDescription>Your submitted assignments and feedback</CardDescription>
              </CardHeader>
              <CardContent>
                {responses.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No submissions yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {responses.map((response) => {
                      const assignment = assignments.find((a) => a.id === response.assignmentId)
                      return (
                        <div key={response.id} className="border rounded-lg p-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-medium">{assignment?.title || "Unknown Assignment"}</h4>
                              <p className="text-sm text-gray-600">
                                Submitted: {formatDate(response.submittedAt)}
                              </p>
                              <Badge variant={response.status === "reviewed" ? "default" : "secondary"} className="mt-2">
                                {response.status}
                              </Badge>
                            </div>
                            <div className="text-right">
                              <div className="text-2xl font-bold">{response.overallScore}%</div>
                              <div className="text-sm text-gray-600">Score</div>
                            </div>
                          </div>
                          {response.status === "reviewed" && (
                            <div className="mt-4 p-3 bg-gray-50 rounded">
                              <h5 className="font-medium mb-2">Feedback</h5>
                              <p className="text-sm">{response.feedback.overallFeedback}</p>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
