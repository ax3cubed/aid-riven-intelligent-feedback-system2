import { NextRequest, NextResponse } from "next/server"
import type { StudentResponse } from "@/types"
import { supabase } from "../../../lib/supabaseClient"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const assignmentId = searchParams.get("assignmentId")
    const studentId = searchParams.get("studentId")

    // Fetch student responses from Supabase
    let query = supabase.from('student_responses').select('*')
    if (assignmentId) {
      query = query.eq('assignmentId', assignmentId)
    }
    if (studentId) {
      query = query.eq('studentId', studentId)
    }
    const { data: responses, error } = await query
    if (error) {
      throw error
    }
    return NextResponse.json({
      success: true,
      responses,
    })
  } catch (error) {
    console.error("Error fetching student responses:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to fetch student responses",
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
    if (!body.studentId || !body.assignmentId) {
      return NextResponse.json(
        { 
          success: false, 
          message: "Student ID and assignment ID are required" 
        },
        { status: 400 }
      )
    }

    // Create new student response
    const newResponse: StudentResponse = {
      id: body.id || `resp-${Date.now()}`,
      studentId: body.studentId,
      assignmentId: body.assignmentId,
      responses: body.responses || [],
      overallScore: body.overallScore || 0,
      feedback: body.feedback || {
        groupFeedback: [],
        overallFeedback: "",
        recommendations: [],
        strengths: [],
        areasForImprovement: [],
      },
      submittedAt: body.submittedAt ? new Date(body.submittedAt) : new Date(),
      status: body.status || "pending",
      submissionType: body.submissionType || "questionnaire",
    }

    // Insert into Supabase
    const { data: savedResponse, error } = await supabase
      .from('student_responses')
      .insert([newResponse])
      .select()
    if (error) {
      throw error
    }
    return NextResponse.json({
      success: true,
      response: savedResponse?.[0],
      message: "Student response created successfully"
    })
  } catch (error) {
    console.error("Error creating student response:", error)
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to create student response",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
