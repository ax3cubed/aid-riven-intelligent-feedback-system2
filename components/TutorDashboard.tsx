"use client"

import { useState, useEffect } from "react"
import { useAuth } from "./AuthContext"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Button } from "./ui/button"
import { Badge } from "./ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table"
import { Plus, Users, FileText, Download, LogOut, Eye, Edit, Brain, BarChart3, TrendingUp, RefreshCw } from "lucide-react"
import type { Assignment, StudentResponse, TutorExportData, SubmissionType } from "../types"
import { aiAnalyticsService } from "../services/aiAnalytics"
import { exportUtils } from "../utils/exportUtils"
import { studentResponseService } from "../services/studentResponseService"
import { toast } from "sonner"

interface TutorDashboardProps {
  onCreateAssignment: () => void
  onViewAssignment: (assignment: Assignment) => void
  assignments: Assignment[]
  isLoadingAssignments: boolean
  onRefreshAssignments: () => Promise<void>
}

export function TutorDashboard({ 
  onCreateAssignment, 
  onViewAssignment, 
  assignments, 
  isLoadingAssignments, 
  onRefreshAssignments 
}: TutorDashboardProps) {
  const { user, logout } = useAuth()
  const [studentResponses, setStudentResponses] = useState<StudentResponse[]>([])
  const [isLoadingResponses, setIsLoadingResponses] = useState(false)
  const [selectedTab, setSelectedTab] = useState("overview")

  useEffect(() => {
    loadStudentResponses()
  }, [])

  const loadStudentResponses = async () => {
    setIsLoadingResponses(true)
    try {
      const responses = await studentResponseService.getResponses()
      setStudentResponses(responses)
    } catch (error) {
      console.error("Error loading student responses:", error)
      toast.error("Failed to load student responses")
    } finally {
      setIsLoadingResponses(false)
    }
  }

  const handleRefreshAll = async () => {
    await Promise.all([
      onRefreshAssignments(),
      loadStudentResponses()
    ])
    toast.success("Dashboard refreshed successfully")
  }

  const getAssignmentStats = (assignmentId: string) => {
    const responses = studentResponses.filter((r) => r.assignmentId === assignmentId)
    const submitted = responses.filter((r) => r.status === "submitted" || r.status === "reviewed").length
    const inProgress = responses.filter((r) => r.status === "in_progress").length
    const averageScore =
      responses.length > 0 ? Math.round(responses.reduce((sum, r) => sum + r.overallScore, 0) / responses.length) : 0

    return { submitted, inProgress, total: responses.length, averageScore }
  }

  const handleExportData = async (assignmentId: string) => {
    try {
      const assignment = assignments.find((a) => a.id === assignmentId)
      const responses = studentResponses.filter((r) => r.assignmentId === assignmentId)

      if (!assignment) {
        toast.error("Assignment not found")
        return
      }

      // Convert StudentResponse to Submission format for compatibility with aiAnalyticsService
      const submissions = responses.map(response => ({
        id: response.id,
        assignmentId: response.assignmentId,
        studentId: response.studentId,
        studentName: `Student ${response.studentId}`,
        submittedAt: response.submittedAt,
        status: response.status === "submitted" ? "submitted" as const : 
                response.status === "reviewed" ? "graded" as const : "draft" as const,
        responses: response.responses,
        overallScore: response.overallScore,
        feedback: response.feedback.overallFeedback,
      }))

      // Generate analytics using available methods
      const metrics = aiAnalyticsService.calculatePerformanceMetrics(submissions)
      const insights = aiAnalyticsService.generateInsights(submissions, assignment)
      const questionDifficulty = aiAnalyticsService.analyzeQuestionDifficulty(submissions, assignment)

      const exportData: TutorExportData = {
        assignmentTitle: assignment.title,
        studentResponses: responses,
        summary: {
          totalStudents: responses.length,
          averageScore: metrics.averageScore,
          completionRate: metrics.completionRate,
          groupPerformance: {}, // Calculate group performance from responses
          insights,
          questionDifficulty,
        },
      }

      // Store tutor assessment in Supabase
      try {
        const { tutorAssessmentService } = await import("../services/tutorAssessmentService")
        await tutorAssessmentService.saveAssessment(exportData)
      } catch (err) {
        console.error("Error saving tutor assessment to Supabase:", err)
      }

      // Generate and download CSV
      const csvContent = exportUtils.generateCSV(exportData)
      exportUtils.downloadFile(csvContent, `${assignment.title.replace(/\s+/g, "_")}_responses.csv`, "text/csv")

      // Also generate detailed report
      const reportContent = exportUtils.generateDetailedReport(exportData)
      exportUtils.downloadFile(
        reportContent,
        `${assignment.title.replace(/\s+/g, "_")}_detailed_report.txt`,
        "text/plain",
      )

      toast.success(`Data exported for "${assignment.title}"`)
    } catch (error) {
      console.error("Error exporting data:", error)
      toast.error("Failed to export data")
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

  const getSubmissionTypeIcon = (type: SubmissionType) => {
    switch (type) {
      case "questionnaire":
        return <Brain className="w-4 h-4" />
      case "upload":
        return <FileText className="w-4 h-4" />
      case "essay":
      case "project":
        return <FileText className="w-4 h-4" />
      default:
        return <FileText className="w-4 h-4" />
    }
  }

  if (isLoadingAssignments || isLoadingResponses) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">
            {isLoadingAssignments ? "Loading assignments..." : "Loading student responses..."}
          </p>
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
              <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
                <Brain className="w-6 h-6 text-primary" />
                AI-Powered Tutor Dashboard
              </h1>
              <p className="text-gray-600">Welcome back, {user?.name}</p>
            </div>
            <div className="flex gap-3">
              <Button onClick={onCreateAssignment} className="flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Create Assignment
              </Button>
              <Button variant="outline" onClick={logout} className="flex items-center gap-2 bg-transparent">
                <LogOut className="w-4 h-4" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="assignments">Assignments</TabsTrigger>
            <TabsTrigger value="responses">Student Responses</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-semibold">Dashboard Overview</h3>
                <p className="text-sm text-gray-600">Summary of assignments and student performance</p>
              </div>
              <Button 
                variant="outline" 
                onClick={handleRefreshAll} 
                disabled={isLoadingAssignments || isLoadingResponses}
                className="flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${(isLoadingAssignments || isLoadingResponses) ? 'animate-spin' : ''}`} />
                {(isLoadingAssignments || isLoadingResponses) ? 'Refreshing...' : 'Refresh All'}
              </Button>
            </div>
            
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Assignments</CardTitle>
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{assignments.length}</div>
                  <p className="text-xs text-muted-foreground">
                    {assignments.filter((a) => a.status === "published").length} published
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{studentResponses.length}</div>
                  <p className="text-xs text-muted-foreground">Across all assignments</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Average Score</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {studentResponses.length > 0
                      ? Math.round(
                          studentResponses.reduce((sum, r) => sum + r.overallScore, 0) / studentResponses.length,
                        )
                      : 0}
                    %
                  </div>
                  <p className="text-xs text-muted-foreground">Across all submissions</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">AI Evaluations</CardTitle>
                  <Brain className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {studentResponses.filter((r) => r.submissionType === "upload").length}
                  </div>
                  <p className="text-xs text-muted-foreground">Upload-based assessments</p>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Assignment Activity</CardTitle>
                <CardDescription>Latest submissions and AI-powered evaluations</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {studentResponses.length === 0 ? (
                    <div className="text-center py-8">
                      <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-600">No recent activity</p>
                      <p className="text-sm text-gray-500">Student submissions will appear here</p>
                    </div>
                  ) : (
                    studentResponses.slice(0, 5).map((response) => {
                      const assignment = assignments.find((a) => a.id === response.assignmentId)
                      return (
                        <div key={response.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex items-center gap-3">
                            {getSubmissionTypeIcon(response.submissionType)}
                            <div>
                              <p className="font-medium">
                                {response.submissionType === "upload" ? "AI-Analyzed Upload" : "Questionnaire Response"}
                              </p>
                              <p className="text-sm text-gray-600">{assignment?.title || "Unknown Assignment"}</p>
                              <p className="text-xs text-gray-500">{formatDate(response.submittedAt)}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-semibold text-primary">{response.overallScore}%</div>
                            <Badge variant={response.status === "submitted" ? "default" : "secondary"}>
                              {response.status}
                            </Badge>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="assignments" className="mt-6">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-semibold">Assignments</h3>
                <p className="text-sm text-gray-600">Manage and review your assignments</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onRefreshAssignments} disabled={isLoadingAssignments}>
                  <RefreshCw className={`w-4 h-4 mr-2 ${isLoadingAssignments ? 'animate-spin' : ''}`} />
                  {isLoadingAssignments ? 'Loading...' : 'Refresh'}
                </Button>
                <Button onClick={onCreateAssignment} className="flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Create Assignment
                </Button>
              </div>
            </div>
            <div className="space-y-6">
              {assignments.length === 0 && !isLoadingAssignments ? (
                <Card>
                  <CardContent className="text-center py-12">
                    <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No assignments yet</h3>
                    <p className="text-gray-600 mb-6">Get started by creating your first assignment</p>
                    <Button onClick={onCreateAssignment} className="flex items-center gap-2">
                      <Plus className="w-4 h-4" />
                      Create Assignment
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                assignments.map((assignment) => {
                  const stats = getAssignmentStats(assignment.id)

                  return (
                    <Card key={assignment.id}>
                      <CardHeader>
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <CardTitle className="text-xl flex items-center gap-2">
                              {assignment.title}
                              {assignment.briefText && (
                                <span title="AI-Generated Rubric">
                                  <Brain className="w-5 h-5 text-blue-500" />
                                </span>
                              )}
                            </CardTitle>
                            <CardDescription className="mt-2">{assignment.description}</CardDescription>
                            <div className="flex gap-4 mt-4 text-sm text-gray-600">
                              <span>Created: {formatDate(assignment.createdAt)}</span>
                              <span>Due: {formatDate(assignment.dueDate)}</span>
                              <Badge variant={assignment.status === "published" ? "default" : "secondary"}>
                                {assignment.status}
                              </Badge>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => onViewAssignment(assignment)}>
                              <Eye className="w-4 h-4 mr-1" />
                              View
                            </Button>
                            <Button variant="outline" size="sm">
                              <Edit className="w-4 h-4 mr-1" />
                              Edit
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => handleExportData(assignment.id)}>
                              <Download className="w-4 h-4 mr-1" />
                              Export
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="text-center p-3 bg-gray-50 rounded-lg">
                            <div className="text-lg font-semibold">{stats.submitted}</div>
                            <div className="text-sm text-gray-600">Submitted</div>
                          </div>
                          <div className="text-center p-3 bg-gray-50 rounded-lg">
                            <div className="text-lg font-semibold">{stats.inProgress}</div>
                            <div className="text-sm text-gray-600">In Progress</div>
                          </div>
                          <div className="text-center p-3 bg-gray-50 rounded-lg">
                            <div className="text-lg font-semibold">{stats.total}</div>
                            <div className="text-sm text-gray-600">Total Students</div>
                          </div>
                          <div className="text-center p-3 bg-gray-50 rounded-lg">
                            <div className="text-lg font-semibold text-primary">{stats.averageScore}%</div>
                            <div className="text-sm text-gray-600">Avg Score</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="responses" className="mt-6">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="w-5 h-5" />
                      Student Responses & AI Analysis
                    </CardTitle>
                    <CardDescription>Review AI-powered assessments and student submissions</CardDescription>
                  </div>
                  <Button 
                    variant="outline" 
                    onClick={loadStudentResponses} 
                    disabled={isLoadingResponses}
                    className="flex items-center gap-2"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingResponses ? 'animate-spin' : ''}`} />
                    {isLoadingResponses ? 'Loading...' : 'Refresh'}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingResponses ? (
                  <div className="text-center py-8">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading student responses...</p>
                  </div>
                ) : studentResponses.length === 0 ? (
                  <div className="text-center py-8">
                    <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No student responses yet</h3>
                    <p className="text-gray-600 mb-4">Student responses will appear here once assignments are submitted</p>
                    <Button variant="outline" onClick={loadStudentResponses}>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Check for New Responses
                    </Button>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Assignment</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Score</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {studentResponses.map((response) => {
                        const assignment = assignments.find((a) => a.id === response.assignmentId)
                        return (
                          <TableRow key={response.id}>
                            <TableCell>Student {response.studentId}</TableCell>
                            <TableCell>{assignment?.title || "Unknown Assignment"}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {getSubmissionTypeIcon(response.submissionType)}
                                <span className="capitalize">{response.submissionType}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <span className="font-semibold text-primary">{response.overallScore}%</span>
                            </TableCell>
                            <TableCell>
                              <Badge variant={response.status === "submitted" ? "default" : "secondary"}>
                                {response.status}
                              </Badge>
                            </TableCell>
                            <TableCell>{formatDate(response.submittedAt)}</TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Button variant="outline" size="sm">
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button variant="outline" size="sm">
                                  <Download className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
