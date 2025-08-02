import { NextRequest, NextResponse } from "next/server"
import type { StudentResponse } from "@/types"
import { studentResponseStore } from "../../../../lib/studentResponseStore"

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    
    const response = studentResponseStore.getById(id)
    
    if (!response) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Student response not found" 
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      response,
    })
  } catch (error) {
    console.error("Error fetching student response:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to fetch student response",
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
    
    const updatedResponse = studentResponseStore.update(id, {
      ...body,
      updatedAt: new Date(),
    })
    
    if (!updatedResponse) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Student response not found" 
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      response: updatedResponse,
      message: "Student response updated successfully"
    })
  } catch (error) {
    console.error("Error updating student response:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to update student response",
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
    
    const deleted = studentResponseStore.delete(id)
    
    if (!deleted) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Student response not found" 
        },
        { status: 404 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "Student response deleted successfully"
    })
  } catch (error) {
    console.error("Error deleting student response:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to delete student response",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
