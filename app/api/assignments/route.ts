import { NextRequest, NextResponse } from "next/server"
import type { Assignment } from "@/types"
import { assignmentStore } from "@/lib/assignmentStore"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get("userId")

    // Get assignments from store
    const assignments = userId 
      ? assignmentStore.getByUserId(userId)
      : assignmentStore.getAll()

    return NextResponse.json({
      success: true,
      assignments,
    })
  } catch (error) {
    console.error("Error fetching assignments:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to fetch assignments",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate required fields
    if (!body.title || !body.description) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Title and description are required" 
        },
        { status: 400 }
      )
    }

    // Create new assignment
    const newAssignment: Assignment = {
      id: body.id || `assign-${Date.now()}`,
      title: body.title,
      description: body.description,
      briefText: body.briefText || "",
      createdBy: body.createdBy || "",
      createdAt: body.createdAt ? new Date(body.createdAt) : new Date(),
      dueDate: body.dueDate ? new Date(body.dueDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: body.status || "draft",
      rubricGroups: body.rubricGroups || [],
    }

    // Add to store
    const savedAssignment = assignmentStore.create(newAssignment)

    return NextResponse.json({
      success: true,
      assignment: savedAssignment,
      message: "Assignment created successfully"
    })
  } catch (error) {
    console.error("Error creating assignment:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to create assignment",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
