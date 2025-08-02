"use client"

import { useState, useEffect } from "react"
import { AuthProvider, useAuth } from "@/components/AuthContext"
import { Login } from "@/components/Login"
import { TutorDashboard } from "@/components/TutorDashboard"
import { AssignmentCreator } from "@/components/AssignmentCreator"
import type { Assignment } from "@/types"
import { Toaster } from "@/components/ui/sonner"
import { toast } from "sonner"
import { assignmentService } from "@/services/assignmentService"
import { StudentDashboard } from "@/components/StudentDashboard"
import { StudentAssessment } from "@/components/StudentAssessment"

type AppView = "dashboard" | "assessment" | "create-assignment" | "view-assignment"

function AppContent() {
  const { user, isLoading } = useAuth()
  const [currentView, setCurrentView] = useState<AppView>("dashboard")
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false)

  const loadAssignments = async () => {
    if (!user || user.role !== "tutor") return

    setIsLoadingAssignments(true)
    try {
      const fetchedAssignments = await assignmentService.getAssignments(user.id)
      setAssignments(fetchedAssignments)
    } catch (error) {
      console.error("Error loading assignments:", error)
      toast.error("Failed to load assignments")
    } finally {
      setIsLoadingAssignments(false)
    }
  }

  useEffect(() => {
    loadAssignments()
  }, [user])

  const handleSelectAssignment = (assignment: Assignment) => {
    setSelectedAssignment(assignment)
    setCurrentView("assessment")
  }

  const handleCreateAssignment = () => {
    setCurrentView("create-assignment")
  }

  const handleViewAssignment = (assignment: Assignment) => {
    setSelectedAssignment(assignment)
    setCurrentView("view-assignment")
  }

  const handleBackToDashboard = () => {
    setCurrentView("dashboard")
    setSelectedAssignment(null)
  }

  const handleSaveAssignment = async (assignment: Partial<Assignment>) => {
    try {
      toast.loading("Saving assignment...")
      await assignmentService.createAssignment(assignment)
      toast.dismiss()
      toast.success("Assignment saved successfully!")
      setCurrentView("dashboard")
      // Refresh assignments list
      loadAssignments()
    } catch (error) {
      toast.dismiss()
      console.error("Error saving assignment:", error)
      toast.error(error instanceof Error ? error.message : "Failed to save assignment")
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Login />
  }

  // Student Views
  if (user.role === "student") {
    if (currentView === "assessment" && selectedAssignment) {
      return <StudentAssessment assignment={selectedAssignment} onBack={handleBackToDashboard} />
      
    }

        return <StudentDashboard onSelectAssignment={handleSelectAssignment} />
  }

  // Tutor Views
  if (user.role === "tutor") {
    if (currentView === "create-assignment") {
      return <AssignmentCreator onBack={handleBackToDashboard} onSave={handleSaveAssignment} />
    }

    if (currentView === "view-assignment" && selectedAssignment) {
      // For now, show the same assessment interface - in production this would be a read-only view
      // return <StudentAssessment assignment={selectedAssignment} onBack={handleBackToDashboard} />
      return (
        <div className="min-h-screen bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900 mb-4">Assignment View</h1>
              <p className="text-gray-600">Assignment view is temporarily unavailable</p>
            </div>
          </div>
        </div>
      )
    }

    return (
      <TutorDashboard 
        onCreateAssignment={handleCreateAssignment} 
        onViewAssignment={handleViewAssignment}
        assignments={assignments}
        isLoadingAssignments={isLoadingAssignments}
        onRefreshAssignments={loadAssignments}
      />
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-semibold mb-4">Access Denied</h1>
        <p className="text-gray-600">Your role is not supported yet.</p>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
      <Toaster />
    </AuthProvider>
  )
}
