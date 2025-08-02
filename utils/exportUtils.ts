import type { TutorExportData, StudentResponse, Assignment, Submission, ExportData } from "../types"

export interface ExportOptions {
  format: "csv" | "json" | "pdf"
  includeResponses: boolean
  includeAnalytics: boolean
  includeStudentDetails: boolean
}

export const exportUtils = {
  async exportAssignmentData(
    assignment: Assignment,
    submissions: Submission[],
    options: ExportOptions,
  ): Promise<string | Blob> {
    const exportData: ExportData = {
      assignment,
      submissions,
      analytics: {
        averageScore: this.calculateAverageScore(submissions),
        completionRate: this.calculateCompletionRate(submissions),
        questionAnalytics: this.generateQuestionAnalytics(assignment, submissions),
      },
    }

    switch (options.format) {
      case "csv":
        return this.exportToCSV(exportData, options)
      case "json":
        return this.exportToJSON(exportData, options)
      case "pdf":
        return this.exportToPDF(exportData, options)
      default:
        throw new Error("Unsupported export format")
    }
  },

  exportToCSV(data: ExportData, options: ExportOptions): string {
    const lines: string[] = []

    // Header
    lines.push("Assignment Export - " + data.assignment.title)
    lines.push("Generated on: " + new Date().toISOString())
    lines.push("")

    // Assignment Summary
    lines.push("Assignment Summary")
    lines.push(`Title,${this.escapeCSV(data.assignment.title)}`)
    lines.push(`Description,${this.escapeCSV(data.assignment.description)}`)
    lines.push(`Created,${data.assignment.createdAt.toISOString()}`)
    lines.push(`Due Date,${data.assignment.dueDate.toISOString()}`)
    lines.push(`Total Submissions,${data.submissions.length}`)
    lines.push(`Average Score,${data.analytics.averageScore.toFixed(2)}`)
    lines.push(`Completion Rate,${(data.analytics.completionRate * 100).toFixed(1)}%`)
    lines.push("")

    if (options.includeResponses && data.submissions.length > 0) {
      // Submissions Header
      const headers = ["Student ID", "Student Name", "Submitted At", "Status", "Overall Score"]

      // Add question headers
      data.assignment.rubricGroups.forEach((group) => {
        group.questions.forEach((question) => {
          headers.push(`${group.title} - ${question.text}`)
          headers.push(`${group.title} - ${question.text} (Score)`)
        })
      })

      lines.push("Submissions")
      lines.push(headers.join(","))

      // Submission data
      data.submissions.forEach((submission) => {
        const row = [
          submission.studentId,
          this.escapeCSV(submission.studentName),
          submission.submittedAt.toISOString(),
          submission.status,
          submission.overallScore?.toString() || "0",
        ]

        // Add response data
        data.assignment.rubricGroups.forEach((group) => {
          group.questions.forEach((question) => {
            const response = submission.responses.find((r) => r.questionId === question.id)
            row.push(this.escapeCSV(response?.answer?.toString() || ""))
            row.push(response?.score?.toString() || "0")
          })
        })

        lines.push(row.join(","))
      })
      lines.push("")
    }

    if (options.includeAnalytics) {
      lines.push("Question Analytics")
      lines.push("Question,Group,Average Score,Response Count")
      data.analytics.questionAnalytics.forEach((qa) => {
        const group = data.assignment.rubricGroups
          .flatMap((g) => g.questions.map((q) => ({ question: q, groupTitle: g.title })))
          .find((item) => item.question.id === qa.questionId)

        lines.push(
          [
            this.escapeCSV(qa.questionText),
            this.escapeCSV(group?.groupTitle || "Unknown"),
            qa.averageScore.toFixed(2),
            qa.responseCount.toString(),
          ].join(","),
        )
      })
    }

    return lines.join("\n")
  },

  exportToJSON(data: ExportData, options: ExportOptions): string {
    const exportObject: any = {
      exportInfo: {
        generatedAt: new Date().toISOString(),
        format: "json",
        options,
      },
      assignment: {
        id: data.assignment.id,
        title: data.assignment.title,
        description: data.assignment.description,
        createdAt: data.assignment.createdAt,
        dueDate: data.assignment.dueDate,
        status: data.assignment.status,
      },
      analytics: data.analytics,
    }

    if (options.includeResponses) {
      exportObject.submissions = data.submissions.map((submission) => ({
        id: submission.id,
        studentId: options.includeStudentDetails ? submission.studentId : "***",
        studentName: options.includeStudentDetails ? submission.studentName : "Anonymous",
        submittedAt: submission.submittedAt,
        status: submission.status,
        overallScore: submission.overallScore,
        responses: submission.responses,
      }))
    }

    if (options.includeAnalytics) {
      exportObject.rubricGroups = data.assignment.rubricGroups
    }

    return JSON.stringify(exportObject, null, 2)
  },

  async exportToPDF(data: ExportData, options: ExportOptions): Promise<Blob> {
    // This is a simplified PDF export - in a real application, you'd use a library like jsPDF
    const content = this.generatePDFContent(data, options)

    // Create a simple text-based PDF-like content
    const pdfContent = `
%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj

4 0 obj
<<
/Length ${content.length}
>>
stream
BT
/F1 12 Tf
72 720 Td
${content}
ET
endstream
endobj

xref
0 5
0000000000 65535 f 
0000000010 00000 n 
0000000079 00000 n 
0000000173 00000 n 
0000000301 00000 n 
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
${400 + content.length}
%%EOF`

    return new Blob([pdfContent], { type: "application/pdf" })
  },

  generatePDFContent(data: ExportData, options: ExportOptions): string {
    const lines: string[] = []

    lines.push(`Assignment Report: ${data.assignment.title}`)
    lines.push(`Generated: ${new Date().toLocaleDateString()}`)
    lines.push("")
    lines.push(`Description: ${data.assignment.description}`)
    lines.push(`Due Date: ${data.assignment.dueDate.toLocaleDateString()}`)
    lines.push(`Total Submissions: ${data.submissions.length}`)
    lines.push(`Average Score: ${data.analytics.averageScore.toFixed(2)}`)
    lines.push(`Completion Rate: ${(data.analytics.completionRate * 100).toFixed(1)}%`)
    lines.push("")

    if (options.includeAnalytics) {
      lines.push("Question Performance:")
      data.analytics.questionAnalytics.forEach((qa, index) => {
        lines.push(`${index + 1}. ${qa.questionText}`)
        lines.push(`   Average Score: ${qa.averageScore.toFixed(2)}`)
        lines.push(`   Responses: ${qa.responseCount}`)
        lines.push("")
      })
    }

    return lines.join("\\n")
  },

  calculateAverageScore(submissions: Submission[]): number {
    const scores = submissions.filter((s) => s.overallScore !== undefined).map((s) => s.overallScore!)
    return scores.length > 0 ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0
  },

  calculateCompletionRate(submissions: Submission[]): number {
    const completed = submissions.filter((s) => s.status === "submitted" || s.status === "graded").length
    return submissions.length > 0 ? completed / submissions.length : 0
  },

  generateQuestionAnalytics(assignment: Assignment, submissions: Submission[]) {
    const analytics: any[] = []

    assignment.rubricGroups.forEach((group) => {
      group.questions.forEach((question) => {
        const responses = submissions
          .flatMap((s) => s.responses)
          .filter((r) => r.questionId === question.id && r.score !== undefined)

        const averageScore =
          responses.length > 0 ? responses.reduce((sum, r) => sum + (r.score || 0), 0) / responses.length : 0

        const commonResponses = responses
          .map((r) => r.answer?.toString() || "")
          .filter((answer) => answer.length > 0)
          .slice(0, 5) // Top 5 responses

        analytics.push({
          questionId: question.id,
          questionText: question.text,
          averageScore,
          responseCount: responses.length,
          commonResponses,
        })
      })
    })

    return analytics
  },

  escapeCSV(value: string): string {
    if (value.includes(",") || value.includes('"') || value.includes("\n")) {
      return `"${value.replace(/"/g, '""')}"`
    }
    return value
  },

  downloadFile(content: string | Blob, filename: string, mimeType: string) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  },

  generateCSV(data: TutorExportData): string {
    const headers = [
      "Student ID",
      "Submission Type",
      "Overall Score",
      "Status",
      "Submitted At",
      "Feedback Summary",
      "Strengths",
      "Areas for Improvement",
    ]

    const rows = data.studentResponses.map((response) => [
      response.studentId,
      response.submissionType,
      response.overallScore.toString(),
      response.status,
      response.submittedAt.toISOString(),
      response.feedback.overallFeedback.replace(/,/g, ";"), // Escape commas
      response.feedback.strengths.join("; "),
      response.feedback.areasForImprovement.join("; "),
    ])

    const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n")

    return csvContent
  },

  generateDetailedReport(data: TutorExportData): string {
    const report = `
ASSIGNMENT ANALYSIS REPORT
==========================

Assignment: ${data.assignmentTitle}
Generated: ${new Date().toLocaleString()}

SUMMARY STATISTICS
------------------
Total Students: ${data.summary.totalStudents}
Average Score: ${data.summary.averageScore}%
Completion Rate: ${data.summary.completionRate.toFixed(1)}%

GROUP PERFORMANCE
-----------------
${Array.isArray(data.summary.groupPerformance)
  ? data.summary.groupPerformance
      .map(
        (group) => `
${group.groupTitle}: ${group.averageScore}%
Common Issues: ${group.commonIssues.join(", ") || "None identified"}
`,
      )
  : "No group performance data available."}

INDIVIDUAL STUDENT RESULTS
--------------------------
${data.studentResponses
  .map(
    (response) => `
Student: ${response.studentId}
Score: ${response.overallScore}%
Type: ${response.submissionType}
Status: ${response.status}
Submitted: ${response.submittedAt.toLocaleString()}

Feedback: ${response.feedback.overallFeedback}

Strengths:
${response.feedback.strengths.map((s) => `- ${s}`).join("\n")}

Areas for Improvement:
${response.feedback.areasForImprovement.map((a) => `- ${a}`).join("\n")}

Group Breakdown:
${response.feedback.groupFeedback
  .map(
    (gf) => `
  ${gf.groupTitle}: ${gf.score}/${gf.maxScore} (${Math.round((gf.score / gf.maxScore) * 100)}%)
  Feedback: ${gf.feedback}
`,
  )
  .join("")}

${"=".repeat(50)}
`,
  )
  .join("")}

END OF REPORT
    `.trim()

    return report
  },

  generateStudentReport(response: StudentResponse, assignmentTitle: string): string {
    return `
STUDENT ASSESSMENT REPORT
=========================

Assignment: ${assignmentTitle}
Student: ${response.studentId}
Submitted: ${response.submittedAt.toLocaleString()}
Overall Score: ${response.overallScore}%

OVERALL FEEDBACK
----------------
${response.feedback.overallFeedback}

STRENGTHS
---------
${response.feedback.strengths.map((s) => `• ${s}`).join("\n")}

AREAS FOR IMPROVEMENT
--------------------
${response.feedback.areasForImprovement.map((a) => `• ${a}`).join("\n")}

RECOMMENDATIONS
---------------
${response.feedback.recommendations.map((r) => `• ${r}`).join("\n")}

DETAILED BREAKDOWN
------------------
${response.feedback.groupFeedback
  .map(
    (gf) => `
${gf.groupTitle}
Score: ${gf.score}/${gf.maxScore} (${Math.round((gf.score / gf.maxScore) * 100)}%)

Feedback: ${gf.feedback}

Strengths:
${gf.strengths.map((s) => `  • ${s}`).join("\n")}

Improvements:
${gf.improvements.map((i) => `  • ${i}`).join("\n")}
`,
  )
  .join("\n")}
    `.trim()
  },
}
