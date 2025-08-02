import type { Assignment } from "@/types"

// Simple in-memory store for assignments
// In production, this would be replaced with a database
class AssignmentStore {
  private assignments: Assignment[] = []

  getAll(): Assignment[] {
    return [...this.assignments]
  }

  getById(id: string): Assignment | undefined {
    return this.assignments.find(a => a.id === id)
  }

  getByUserId(userId: string): Assignment[] {
    return this.assignments.filter(a => a.createdBy === userId)
  }

  create(assignment: Assignment): Assignment {
    this.assignments.push(assignment)
    return assignment
  }

  update(id: string, updates: Partial<Assignment>): Assignment | null {
    const index = this.assignments.findIndex(a => a.id === id)
    if (index === -1) return null

    this.assignments[index] = { ...this.assignments[index], ...updates, id }
    return this.assignments[index]
  }

  delete(id: string): boolean {
    const index = this.assignments.findIndex(a => a.id === id)
    if (index === -1) return false

    this.assignments.splice(index, 1)
    return true
  }
}

// Export a singleton instance
export const assignmentStore = new AssignmentStore()
