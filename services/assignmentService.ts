import type { Assignment } from "../types"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000"

export class AssignmentService {
  /**
   * Create a new assignment
   */
  static async createAssignment(assignment: Partial<Assignment>): Promise<Assignment> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/assignments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(assignment),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to create assignment: ${response.status}`)
      }

      const data = await response.json()
      return data.assignment
    } catch (error) {
      console.error("Error creating assignment:", error)
      throw error
    }
  }

  /**
   * Get all assignments for a user (tutor)
   */
  static async getAssignments(userId?: string): Promise<Assignment[]> {
    try {
      const url = new URL(`${API_BASE_URL}/api/assignments`)
      if (userId) {
        url.searchParams.append("userId", userId)
      }

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to fetch assignments: ${response.status}`)
      }

      const data = await response.json()
      return data.assignments || []
    } catch (error) {
      console.error("Error fetching assignments:", error)
      throw error
    }
  }

  /**
   * Get a specific assignment by ID
   */
  static async getAssignment(id: string): Promise<Assignment> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/assignments/${id}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to fetch assignment: ${response.status}`)
      }

      const data = await response.json()
      return data.assignment
    } catch (error) {
      console.error("Error fetching assignment:", error)
      throw error
    }
  }

  /**
   * Update an existing assignment
   */
  static async updateAssignment(id: string, updates: Partial<Assignment>): Promise<Assignment> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/assignments/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to update assignment: ${response.status}`)
      }

      const data = await response.json()
      return data.assignment
    } catch (error) {
      console.error("Error updating assignment:", error)
      throw error
    }
  }

  /**
   * Delete an assignment
   */
  static async deleteAssignment(id: string): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/assignments/${id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to delete assignment: ${response.status}`)
      }
    } catch (error) {
      console.error("Error deleting assignment:", error)
      throw error
    }
  }
}

export const assignmentService = AssignmentService
