export interface User {
  id: string
  email: string
  name: string
  role: "student" | "tutor"
  avatar?: string
}

export interface Assignment {
  id: string
  title: string
  description: string
  briefText?: string
  briefFile?: File | null
  rubricGroups: RubricGroup[]
  createdBy: string
  createdAt: Date
  dueDate: Date
  status: "draft" | "published" | "archived"
  submissions?: Submission[]
}

export interface RubricGroup {
  id: string
  title: string
  description: string
  weight: number // percentage of total grade
  questions: RubricQuestion[]
}

export interface RubricQuestion {
  id: string
  text: string
  type: "binary" | "scale" | "text"
  weight: number // points for this question
  scaleMax?: number // for scale questions (default 10)
  criteria?: string // evaluation criteria
}

export interface Submission {
  id: string
  assignmentId: string
  studentId: string
  studentName: string
  submittedAt: Date
  status: "draft" | "submitted" | "graded"
  responses: QuestionResponse[]
  overallScore?: number
  feedback?: string
  gradedAt?: Date
  gradedBy?: string
}

export interface QuestionResponse {
  questionId: string
  answer: string | number | boolean
  score?: number
  feedback?: string
  aiConfidence?: number
}

export interface AIAnalysisResult {
  rubricGroups: RubricGroup[]
  confidence: number
  suggestions: string[]
}

export interface AIEvaluationResult {
  score: number
  feedback: string
  confidence: number
  reasoning: string
}

export interface AssessmentResult {
  submissionId: string
  responses: QuestionResponse[]
  groupScores: { [groupId: string]: number }
  overallScore: number
  maxScore: number
  percentage: number
  feedback: {
    overall: string
    byGroup: { [groupId: string]: string }
    strengths: string[]
    improvements: string[]
  }
  completedAt: Date
}

export interface DashboardStats {
  totalAssignments: number
  completedAssignments: number
  averageScore: number
  recentActivity: ActivityItem[]
}

export interface ActivityItem {
  id: string
  type: "assignment_created" | "assignment_completed" | "assignment_graded"
  title: string
  description: string
  timestamp: Date
  assignmentId?: string
}

export interface ExportData {
  assignment: Assignment
  submissions: Submission[]
  analytics: {
    averageScore: number
    completionRate: number
    questionAnalytics: QuestionAnalytics[]
  }
}

export interface QuestionAnalytics {
  questionId: string
  questionText: string
  averageScore: number
  responseCount: number
  commonResponses: string[]
}

export type AnswerValue = string | number | boolean;

export type FeedbackGroup = {
  groupId: string;
  groupTitle: string;
  score: number;
  maxScore: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
};

export type DetailedFeedback = {
  groupFeedback: FeedbackGroup[];
  overallFeedback: string;
  recommendations: string[];
  strengths: string[];
  areasForImprovement: string[];
};

export type SubmissionStatus = "pending" | "submitted" | "reviewed" | "graded" | "in_progress";
export type SubmissionType = "questionnaire" | "essay" | "project" | "upload"; // Extend as needed

export type StudentResponse = {
  id: string;
  studentId: string;
  assignmentId: string;
  responses: QuestionResponse[];
  overallScore: number;
  feedback: DetailedFeedback;
  submittedAt: Date;
  status: SubmissionStatus;
  submissionType: SubmissionType;
};

export interface TutorExportData {
  assignmentTitle: string;
  studentResponses: StudentResponse[];
  summary: {
    totalStudents: number;
    averageScore: number;
    completionRate: number;
    groupPerformance: { [groupId: string]: number };
    insights: any[];
    questionDifficulty: any[];
  };
}
