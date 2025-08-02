import { NextRequest, NextResponse } from "next/server"
import type { Assignment } from "@/types"
import { assignmentStore } from "@/lib/assignmentStore"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    
    const assignment = assignmentStore.getById(id)
    
    if (!assignment) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Assignment not found" 
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      assignment,
    })
  } catch (error) {
    console.error("Error fetching assignment:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to fetch assignment",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    const body = await request.json()
    
    const updatedAssignment = assignmentStore.update(id, {
      ...body,
      updatedAt: new Date(),
    })
    
    if (!updatedAssignment) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Assignment not found" 
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      assignment: updatedAssignment,
      message: "Assignment updated successfully"
    })
  } catch (error) {
    console.error("Error updating assignment:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to update assignment",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    
    const deleted = assignmentStore.delete(id)
    
    if (!deleted) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Assignment not found" 
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "Assignment deleted successfully"
    })
  } catch (error) {
    console.error("Error deleting assignment:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to delete assignment",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
