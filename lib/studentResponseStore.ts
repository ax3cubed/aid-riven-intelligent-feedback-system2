import type { StudentResponse } from "@/types"

// Simple in-memory store for student responses
// In production, this would be replaced with a database
class StudentResponseStore {
  private responses: StudentResponse[] = []

  getAll(): StudentResponse[] {
    return [...this.responses]
  }

  getById(id: string): StudentResponse | undefined {
    return this.responses.find(r => r.id === id)
  }

  getByStudentId(studentId: string): StudentResponse[] {
    return this.responses.filter(r => r.studentId === studentId)
  }

  getByAssignmentId(assignmentId: string): StudentResponse[] {
    return this.responses.filter(r => r.assignmentId === assignmentId)
  }

  create(response: StudentResponse): StudentResponse {
    this.responses.push(response)
    return response
  }

  update(id: string, updates: Partial<StudentResponse>): StudentResponse | null {
    const index = this.responses.findIndex(r => r.id === id)
    if (index === -1) return null

    this.responses[index] = { ...this.responses[index], ...updates, id }
    return this.responses[index]
  }

  delete(id: string): boolean {
    const index = this.responses.findIndex(r => r.id === id)
    if (index === -1) return false

    this.responses.splice(index, 1)
    return true
  }

}

// Export a singleton instance
export const studentResponseStore = new StudentResponseStore()

// Seed with initial data
//studentResponseStore.seedData()
