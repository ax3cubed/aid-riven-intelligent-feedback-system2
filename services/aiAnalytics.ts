import type { Submission, Assignment } from "../types"

export interface AIInsight {
  type: "performance" | "engagement" | "difficulty" | "improvement"
  title: string
  description: string
  confidence: number
  actionable: boolean
  recommendations?: string[]
}

export interface PerformanceMetrics {
  averageScore: number
  medianScore: number
  standardDeviation: number
  completionRate: number
  timeToComplete: number
  improvementTrend: number
}

export interface QuestionDifficulty {
  questionId: string
  questionText: string
  averageScore: number
  successRate: number
  difficultyLevel: "easy" | "medium" | "hard"
  commonMistakes: string[]
}

export const aiAnalyticsService = {
  generateInsights(submissions: Submission[], assignment: Assignment): AIInsight[] {
    const insights: AIInsight[] = []

    // Performance Analysis
    const scores = submissions.filter((s) => s.overallScore !== undefined).map((s) => s.overallScore!)

    if (scores.length > 0) {
      const averageScore = scores.reduce((sum, score) => sum + score, 0) / scores.length
      const maxPossibleScore = assignment.rubricGroups.reduce(
        (sum, group) => sum + group.questions.reduce((qSum, q) => qSum + q.weight, 0),
        0,
      )

      if (averageScore < maxPossibleScore * 0.6) {
        insights.push({
          type: "performance",
          title: "Low Average Performance",
          description: `Students are averaging ${Math.round((averageScore / maxPossibleScore) * 100)}% on this assignment.`,
          confidence: 0.9,
          actionable: true,
          recommendations: [
            "Consider providing additional learning resources",
            "Review assignment difficulty and expectations",
            "Offer supplementary tutorials or examples",
          ],
        })
      }
    }

    // Completion Rate Analysis
    const completionRate = submissions.filter((s) => s.status === "submitted").length / submissions.length
    if (completionRate < 0.8) {
      insights.push({
        type: "engagement",
        title: "Low Completion Rate",
        description: `Only ${Math.round(completionRate * 100)}% of students have completed this assignment.`,
        confidence: 0.85,
        actionable: true,
        recommendations: [
          "Send reminder notifications to students",
          "Check if assignment instructions are clear",
          "Consider extending the deadline",
        ],
      })
    }

    // Question Difficulty Analysis
    const questionAnalytics = this.analyzeQuestionDifficulty(submissions, assignment)
    const hardQuestions = questionAnalytics.filter((q) => q.difficultyLevel === "hard")

    if (hardQuestions.length > 0) {
      insights.push({
        type: "difficulty",
        title: "Challenging Questions Identified",
        description: `${hardQuestions.length} questions are proving particularly difficult for students.`,
        confidence: 0.8,
        actionable: true,
        recommendations: [
          "Provide additional guidance for difficult questions",
          "Consider adjusting question weights",
          "Offer practice exercises for challenging concepts",
        ],
      })
    }

    // Improvement Suggestions
    if (submissions.length >= 5) {
      insights.push({
        type: "improvement",
        title: "Data-Driven Improvements Available",
        description: "Sufficient data collected to provide detailed improvement recommendations.",
        confidence: 0.95,
        actionable: true,
        recommendations: [
          "Review detailed question analytics",
          "Analyze common student mistakes",
          "Consider rubric adjustments based on performance patterns",
        ],
      })
    }

    return insights
  },

  calculatePerformanceMetrics(submissions: Submission[]): PerformanceMetrics {
    const completedSubmissions = submissions.filter((s) => s.overallScore !== undefined)
    const scores = completedSubmissions.map((s) => s.overallScore!)

    if (scores.length === 0) {
      return {
        averageScore: 0,
        medianScore: 0,
        standardDeviation: 0,
        completionRate: 0,
        timeToComplete: 0,
        improvementTrend: 0,
      }
    }

    const averageScore = scores.reduce((sum, score) => sum + score, 0) / scores.length
    const sortedScores = [...scores].sort((a, b) => a - b)
    const medianScore = sortedScores[Math.floor(sortedScores.length / 2)]

    const variance = scores.reduce((sum, score) => sum + Math.pow(score - averageScore, 2), 0) / scores.length
    const standardDeviation = Math.sqrt(variance)

    const completionRate = completedSubmissions.length / submissions.length

    // Calculate average time to complete (mock calculation)
    const timeToComplete =
      completedSubmissions.reduce((sum, submission) => {
        const timeDiff = submission.submittedAt.getTime() - submission.submittedAt.getTime() // This would be creation time in real app
        return sum + timeDiff
      }, 0) / completedSubmissions.length

    // Mock improvement trend calculation
    const improvementTrend = scores.length > 1 ? (scores[scores.length - 1] - scores[0]) / scores[0] : 0

    return {
      averageScore,
      medianScore,
      standardDeviation,
      completionRate,
      timeToComplete,
      improvementTrend,
    }
  },

  analyzeQuestionDifficulty(submissions: Submission[], assignment: Assignment): QuestionDifficulty[] {
    const questionDifficulties: QuestionDifficulty[] = []

    assignment.rubricGroups.forEach((group) => {
      group.questions.forEach((question) => {
        const responses = submissions
          .flatMap((s) => s.responses)
          .filter((r) => r.questionId === question.id && r.score !== undefined)

        if (responses.length === 0) {
          questionDifficulties.push({
            questionId: question.id,
            questionText: question.text,
            averageScore: 0,
            successRate: 0,
            difficultyLevel: "medium",
            commonMistakes: [],
          })
          return
        }

        const averageScore = responses.reduce((sum, r) => sum + (r.score || 0), 0) / responses.length
        const successRate = responses.filter((r) => (r.score || 0) >= question.weight * 0.7).length / responses.length

        let difficultyLevel: "easy" | "medium" | "hard"
        if (successRate >= 0.8) {
          difficultyLevel = "easy"
        } else if (successRate >= 0.5) {
          difficultyLevel = "medium"
        } else {
          difficultyLevel = "hard"
        }

        // Analyze common mistakes (simplified)
        const commonMistakes: string[] = []
        const lowScoreResponses = responses.filter((r) => (r.score || 0) < question.weight * 0.5)
        if (lowScoreResponses.length > responses.length * 0.3) {
          commonMistakes.push("Many students scored below 50% on this question")
        }

        questionDifficulties.push({
          questionId: question.id,
          questionText: question.text,
          averageScore,
          successRate,
          difficultyLevel,
          commonMistakes,
        })
      })
    })

    return questionDifficulties
  },

  generateRecommendations(
    insights: AIInsight[],
    metrics: PerformanceMetrics,
    questionDifficulties: QuestionDifficulty[],
  ): string[] {
    const recommendations: string[] = []

    // Performance-based recommendations
    if (metrics.averageScore < 70) {
      recommendations.push("Consider providing additional learning resources or tutorials")
      recommendations.push("Review assignment difficulty and adjust expectations if necessary")
    }

    if (metrics.completionRate < 0.8) {
      recommendations.push("Send reminder notifications to improve completion rates")
      recommendations.push("Clarify assignment instructions to reduce confusion")
    }

    // Question-specific recommendations
    const hardQuestions = questionDifficulties.filter((q) => q.difficultyLevel === "hard")
    if (hardQuestions.length > 0) {
      recommendations.push(`Focus on improving guidance for ${hardQuestions.length} challenging questions`)
      recommendations.push("Consider providing worked examples for difficult concepts")
    }

    // Engagement recommendations
    if (metrics.standardDeviation > 20) {
      recommendations.push("Large score variation detected - consider differentiated instruction")
    }

    // General improvement recommendations
    if (insights.some((i) => i.type === "improvement")) {
      recommendations.push("Use detailed analytics to refine rubric criteria")
      recommendations.push("Implement peer review or collaborative learning opportunities")
    }

    return recommendations
  },

  exportAnalytics(submissions: Submission[], assignment: Assignment) {
    const insights = this.generateInsights(submissions, assignment)
    const metrics = this.calculatePerformanceMetrics(submissions)
    const questionDifficulties = this.analyzeQuestionDifficulty(submissions, assignment)
    const recommendations = this.generateRecommendations(insights, metrics, questionDifficulties)

    return {
      assignment: {
        id: assignment.id,
        title: assignment.title,
        totalSubmissions: submissions.length,
      },
      metrics,
      insights,
      questionDifficulties,
      recommendations,
      generatedAt: new Date(),
    }
  },
}
