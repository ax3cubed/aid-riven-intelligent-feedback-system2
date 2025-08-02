import type { StudentResponse } from "../types"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000"

export class StudentResponseService {
  /**
   * Get all student responses, optionally filtered by assignment or student
   */
  static async getResponses(options?: {
    assignmentId?: string
    studentId?: string
  }): Promise<StudentResponse[]> {
    try {
      const url = new URL(`${API_BASE_URL}/api/responses`)
      
      if (options?.assignmentId) {
        url.searchParams.append("assignmentId", options.assignmentId)
      }
      
      if (options?.studentId) {
        url.searchParams.append("studentId", options.studentId)
      }

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to fetch student responses: ${response.status}`)
      }

      const data = await response.json()
      return data.responses || []
    } catch (error) {
      console.error("Error fetching student responses:", error)
      throw error
    }
  }

  /**
   * Get student responses for a specific assignment
   */
  static async getResponsesByAssignment(assignmentId: string): Promise<StudentResponse[]> {
    return this.getResponses({ assignmentId })
  }

  /**
   * Get student responses for a specific student
   */
  static async getResponsesByStudent(studentId: string): Promise<StudentResponse[]> {
    return this.getResponses({ studentId })
  }

  /**
   * Create a new student response
   */
  static async createResponse(response: Partial<StudentResponse>): Promise<StudentResponse> {
    try {
      const apiResponse = await fetch(`${API_BASE_URL}/api/responses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(response),
      })

      if (!apiResponse.ok) {
        const errorData = await apiResponse.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to create student response: ${apiResponse.status}`)
      }

      const data = await apiResponse.json()
      return data.response
    } catch (error) {
      console.error("Error creating student response:", error)
      throw error
    }
  }

  /**
   * Update an existing student response
   */
  static async updateResponse(id: string, updates: Partial<StudentResponse>): Promise<StudentResponse> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/responses/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to update student response: ${response.status}`)
      }

      const data = await response.json()
      return data.response
    } catch (error) {
      console.error("Error updating student response:", error)
      throw error
    }
  }
}

export const studentResponseService = StudentResponseService
