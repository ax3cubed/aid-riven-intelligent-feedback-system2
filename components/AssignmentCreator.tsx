"use client"

import type React from "react"

import { useState, useRef } from "react"
import { useAuth } from "./AuthContext"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Textarea } from "./ui/textarea"
import { Badge } from "./ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Alert, AlertDescription } from "./ui/alert"
import { Progress } from "./ui/progress"
import { PDFViewer } from "./ui/PDFViewer"
import {
  ArrowLeft,
  Plus,
  Trash2,
  Brain,
  Eye,
  Save,
  Loader2,
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  X,
  RefreshCw,
} from "lucide-react"
import type { Assignment, RubricGroup, RubricQuestion } from "../types"
import { openAIService } from "../services/openai"
import { createClient } from '@supabase/supabase-js'
import { pdfUtils, type PDFUploadResult } from "../utils/pdfUtils"
import { toast } from "sonner"

interface AssignmentCreatorProps {
  onBack: () => void
  onSave: (assignment: Partial<Assignment>) => void
}

interface PDFUploadState {
  result: PDFUploadResult | null
  isProcessing: boolean
  error: string | null
  progress: number
  isUploadingToOpenAI: boolean
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

export function AssignmentCreator({ onBack, onSave }: AssignmentCreatorProps) {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [assignment, setAssignment] = useState<Partial<Assignment>>({
    title: "",
    description: "",
    briefText: "",
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 1 week from now
    status: "draft",
    rubricGroups: [],
  })

  const [pdfUpload, setPdfUpload] = useState<PDFUploadState>({
    result: null,
    isProcessing: false,
    error: null,
    progress: 0,
    isUploadingToOpenAI: false,
  })

  const [isGeneratingRubric, setIsGeneratingRubric] = useState(false)
  const [currentTab, setCurrentTab] = useState("details")
  const [briefInputMode, setBriefInputMode] = useState<"text" | "pdf">("text")

  const handlePDFUpload = async (file: File) => {
    setPdfUpload({
      result: null,
      isProcessing: true,
      error: null,
      progress: 0,
      isUploadingToOpenAI: false,
    })

    try {
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setPdfUpload((prev) => ({
          ...prev,
          progress: Math.min(prev.progress + 20, 80),
        }))
      }, 200)

      // Process PDF
      const result = await pdfUtils.processPDFUpload(file)

      clearInterval(progressInterval)

      setPdfUpload({
        result,
        isProcessing: false,
        error: null,
        progress: 100,
        isUploadingToOpenAI: false,
      })

      // Store the PDF data in assignment
      setAssignment((prev) => ({
        ...prev,
        briefFile: file,
        briefText: `PDF Document: ${file.name}`, // Store reference
      }))

      toast.success(
        `PDF uploaded successfully! ${result.openAIFileId ? "Ready for AI analysis." : "File processed locally."}`,
      )
    } catch (error) {
      setPdfUpload((prev) => ({
        ...prev,
        isProcessing: false,
        error: error instanceof Error ? error.message : "Failed to process PDF",
        progress: 0,
      }))

      toast.error(error instanceof Error ? error.message : "Failed to process PDF")
    }
  }

  const handleRetryOpenAIUpload = async () => {
    if (!pdfUpload.result) return

    setPdfUpload((prev) => ({
      ...prev,
      isUploadingToOpenAI: true,
      error: null,
    }))

    try {
      const fileId = await pdfUtils.retryOpenAIUpload(pdfUpload.result.file)

      setPdfUpload((prev) => ({
        ...prev,
        result: prev.result ? { ...prev.result, openAIFileId: fileId } : null,
        isUploadingToOpenAI: false,
      }))

      toast.success("PDF uploaded to OpenAI successfully!")
    } catch (error) {
      setPdfUpload((prev) => ({
        ...prev,
        isUploadingToOpenAI: false,
        error: "Failed to upload to OpenAI. You can still generate rubrics manually.",
      }))

      toast.error("Failed to upload to OpenAI")
    }
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    handlePDFUpload(file)
  }

  const clearPDFUpload = () => {
    setPdfUpload({
      result: null,
      isProcessing: false,
      error: null,
      progress: 0,
      isUploadingToOpenAI: false,
    })

    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }

    // Clear the brief data if it came from PDF upload
    if (briefInputMode === "pdf") {
      setAssignment((prev) => ({
        ...prev,
        briefFile: undefined,
        briefText: "",
      }))
    }
  }

  const handleGenerateRubric = async () => {
    if (!assignment.title || !assignment.description) {
      toast.error("Please fill in title and description before generating rubric")
      return
    }

    if (briefInputMode === "pdf" && !pdfUpload.result) {
      toast.error("Please upload a PDF file first")
      return
    }

    if (briefInputMode === "text" && !assignment.briefText) {
      toast.error("Please provide assignment brief text")
      return
    }

    setIsGeneratingRubric(true)
    try {
      let rubricData

      if (briefInputMode === "pdf" && pdfUpload.result) {
        // Use PDF-based generation
        rubricData = await openAIService.generateRubric({
          assignmentTitle: assignment.title,
          assignmentDescription: assignment.description,
          pdfFileId: pdfUpload.result.openAIFileId,
          targetGrade: "University level",
          subject: "General",
        })
      } else {
        // Use text-based generation
        rubricData = await openAIService.generateRubric({
          assignmentTitle: assignment.title,
          assignmentDescription: assignment.description,
          briefText: assignment.briefText,
          targetGrade: "University level",
          subject: "General",
        })
      }

      // Add IDs to the generated rubric
      const rubricGroups: RubricGroup[] = rubricData.rubricGroups.map((group: any, groupIndex: number) => ({
        ...group,
        id: `group-${groupIndex + 1}`,
        questions: group.questions.map((question: any, questionIndex: number) => ({
          ...question,
          id: `q${groupIndex + 1}-${questionIndex + 1}`,
        })),
      }))

      setAssignment((prev) => ({
        ...prev,
        rubricGroups,
      }))

      setCurrentTab("rubric")
      toast.success("Rubric generated successfully!")
    } catch (error) {
      console.error("Error generating rubric:", error)
      toast.error("Failed to generate rubric. Please try again.")
    } finally {
      setIsGeneratingRubric(false)
    }
  }

  const addRubricGroup = () => {
    const newGroup: RubricGroup = {
      id: `group-${Date.now()}`,
      title: "New Assessment Group",
      description: "Description of what this group assesses",
      weight: 25,
      questions: [],
    }

    setAssignment((prev) => ({
      ...prev,
      rubricGroups: [...(prev.rubricGroups || []), newGroup],
    }))
  }

  const updateRubricGroup = (groupId: string, updates: Partial<RubricGroup>) => {
    setAssignment((prev) => ({
      ...prev,
      rubricGroups: prev.rubricGroups?.map((group) => (group.id === groupId ? { ...group, ...updates } : group)),
    }))
  }

  const deleteRubricGroup = (groupId: string) => {
    setAssignment((prev) => ({
      ...prev,
      rubricGroups: prev.rubricGroups?.filter((group) => group.id !== groupId),
    }))
  }

  const addQuestion = (groupId: string) => {
    const newQuestion: RubricQuestion = {
      id: `q-${Date.now()}`,
      text: "New question",
      type: "binary",
      weight: 10,
      criteria: "Evaluation criteria for this question",
    }

    setAssignment((prev) => ({
      ...prev,
      rubricGroups: prev.rubricGroups?.map((group) =>
        group.id === groupId ? { ...group, questions: [...group.questions, newQuestion] } : group,
      ),
    }))
  }

  const updateQuestion = (groupId: string, questionId: string, updates: Partial<RubricQuestion>) => {
    setAssignment((prev) => ({
      ...prev,
      rubricGroups: prev.rubricGroups?.map((group) =>
        group.id === groupId
          ? {
              ...group,
              questions: group.questions.map((question) =>
                question.id === questionId ? { ...question, ...updates } : question,
              ),
            }
          : group,
      ),
    }))
  }

  const deleteQuestion = (groupId: string, questionId: string) => {
    setAssignment((prev) => ({
      ...prev,
      rubricGroups: prev.rubricGroups?.map((group) =>
        group.id === groupId ? { ...group, questions: group.questions.filter((q) => q.id !== questionId) } : group,
      ),
    }))
  }

  const calculateTotalWeight = () => {
    return assignment.rubricGroups?.reduce((sum, group) => sum + group.weight, 0) || 0
  }

  const validateAssignment = () => {
    if (!assignment.title || !assignment.description) {
      toast.error("Please fill in title and description")
      return false
    }

    if (briefInputMode === "pdf" && !pdfUpload.result) {
      toast.error("Please upload a PDF file")
      return false
    }

    if (briefInputMode === "text" && !assignment.briefText) {
      toast.error("Please provide assignment brief text")
      return false
    }

    if (!assignment.rubricGroups || assignment.rubricGroups.length === 0) {
      toast.error("Please add at least one rubric group")
      return false
    }

    const totalWeight = calculateTotalWeight()
    if (Math.abs(totalWeight - 100) > 1) {
      toast.error(`Total weight must equal 100% (currently ${totalWeight}%)`)
      return false
    }

    return true
  }

  const handleSave = async () => {
    if (!validateAssignment()) return

    const completeAssignment: Partial<Assignment> = {
      ...assignment,
      id: `assign-${Date.now()}`,
      createdBy: user?.id || "",
      createdAt: new Date(),
      status: "draft",
    }

    // Store assignment in Supabase
    try {
      const { error } = await supabase.from('tutor_assignments').insert([{
        tutor_id: completeAssignment.createdBy,
        title: completeAssignment.title,
        details: completeAssignment.description,
        rubric: completeAssignment.rubricGroups,
        questions: completeAssignment.rubricGroups?.flatMap(g => g.questions),
        created_at: completeAssignment.createdAt,
        updated_at: completeAssignment.createdAt,
      }])
      if (error) {
        toast.error('Failed to save assignment to Supabase')
      } else {
        toast.success('Assignment saved to Supabase!')
      }
    } catch (err) {
      toast.error('Error saving assignment to Supabase')
    }

    onSave(completeAssignment)
  }

  const handlePublish = async () => {
    if (!validateAssignment()) return

    const completeAssignment: Partial<Assignment> = {
      ...assignment,
      id: `assign-${Date.now()}`,
      createdBy: user?.id || "",
      createdAt: new Date(),
      status: "published",
    }

    // Store assignment in Supabase
    try {
      const { error } = await supabase.from('tutor_assignments').insert([{
        tutor_id: completeAssignment.createdBy,
        title: completeAssignment.title,
        details: completeAssignment.description,
        rubric: completeAssignment.rubricGroups,
        questions: completeAssignment.rubricGroups?.flatMap(g => g.questions),
        created_at: completeAssignment.createdAt,
        updated_at: completeAssignment.createdAt,
      }])
      if (error) {
        toast.error('Failed to publish assignment to Supabase')
      } else {
        toast.success('Assignment published to Supabase!')
      }
    } catch (err) {
      toast.error('Error publishing assignment to Supabase')
    }

    onSave(completeAssignment)
  }

  const canGenerateRubric = () => {
    if (!assignment.title || !assignment.description) return false

    if (briefInputMode === "pdf") {
      return pdfUpload.result !== null && !pdfUpload.isProcessing
    }

    return !!assignment.briefText
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-6">
            <div className="flex items-center">
              <Button variant="ghost" onClick={onBack} className="mr-4">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">Create Assignment</h1>
                <p className="text-gray-600">Design a new assignment with AI-powered rubrics</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={handleSave}>
                <Save className="w-4 h-4 mr-2" />
                Save Draft
              </Button>
              <Button onClick={handlePublish}>Publish Assignment</Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={currentTab} onValueChange={setCurrentTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="details">Assignment Details</TabsTrigger>
            <TabsTrigger value="rubric">Rubric Design</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="mt-6">
            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Basic Information</CardTitle>
                  <CardDescription>Provide the essential details for your assignment</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Assignment Title</Label>
                    <Input
                      id="title"
                      placeholder="Enter assignment title"
                      value={assignment.title}
                      onChange={(e) => setAssignment((prev) => ({ ...prev, title: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Describe what students need to do"
                      value={assignment.description}
                      onChange={(e) => setAssignment((prev) => ({ ...prev, description: e.target.value }))}
                      className="min-h-[100px]"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="due-date">Due Date</Label>
                    <Input
                      id="due-date"
                      type="datetime-local"
                      value={assignment.dueDate?.toISOString().slice(0, 16)}
                      onChange={(e) =>
                        setAssignment((prev) => ({
                          ...prev,
                          dueDate: new Date(e.target.value),
                        }))
                      }
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Brain className="w-5 h-5 text-blue-500" />
                    Assignment Brief
                  </CardTitle>
                  <CardDescription>Provide assignment details for AI-powered rubric generation</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Tabs value={briefInputMode} onValueChange={(value: any) => setBriefInputMode(value)}>
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="text">Manual Text Entry</TabsTrigger>
                      <TabsTrigger value="pdf">PDF Upload</TabsTrigger>
                    </TabsList>

                    <TabsContent value="text" className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="brief">Assignment Brief</Label>
                        <Textarea
                          id="brief"
                          placeholder="Provide detailed instructions, learning objectives, and requirements..."
                          value={assignment.briefText}
                          onChange={(e) => setAssignment((prev) => ({ ...prev, briefText: e.target.value }))}
                          className="min-h-[200px]"
                        />
                      </div>
                      <Alert>
                        <FileText className="h-4 w-4" />
                        <AlertDescription>
                          Include learning objectives, specific requirements, evaluation expectations, and any special
                          instructions.
                        </AlertDescription>
                      </Alert>
                    </TabsContent>

                    <TabsContent value="pdf" className="space-y-4">
                      <div className="space-y-4">
                        {!pdfUpload.result ? (
                          <div
                            className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gray-400 transition-colors cursor-pointer"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 mb-2">Upload PDF Assignment Brief</h3>
                            <p className="text-gray-600 mb-4">Click to browse or drag and drop your PDF file here</p>
                            <Badge variant="outline" className="mb-4">
                              PDF Only
                            </Badge>
                            <p className="text-xs text-gray-500">Maximum file size: 25MB</p>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept=".pdf,application/pdf"
                              onChange={handleFileSelect}
                              className="hidden"
                            />
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between p-4 border rounded-lg bg-gray-50">
                              <div className="flex items-center gap-3">
                                <FileText className="w-8 h-8 text-red-500" />
                                <div>
                                  <p className="font-medium">{pdfUpload.result.file.name}</p>
                                  <div className="flex items-center gap-2 text-sm text-gray-600">
                                    <span>{(pdfUpload.result.file.size / 1024 / 1024).toFixed(2)} MB</span>
                                    {pdfUpload.result.openAIFileId ? (
                                      <Badge variant="default" className="text-xs">
                                        <CheckCircle className="w-3 h-3 mr-1" />
                                        AI Ready
                                      </Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-xs">
                                        Local Only
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {!pdfUpload.result.openAIFileId && !pdfUpload.isUploadingToOpenAI && (
                                  <Button variant="outline" size="sm" onClick={handleRetryOpenAIUpload}>
                                    <RefreshCw className="w-4 h-4 mr-1" />
                                    Upload to AI
                                  </Button>
                                )}
                                {pdfUpload.isUploadingToOpenAI && (
                                  <div className="flex items-center gap-2">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span className="text-sm">Uploading...</span>
                                  </div>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={clearPDFUpload}
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>

                            {pdfUpload.isProcessing && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  <span className="text-sm">Processing PDF...</span>
                                </div>
                                <Progress value={pdfUpload.progress} className="w-full" />
                              </div>
                            )}

                            {pdfUpload.error && (
                              <Alert variant="destructive">
                                <AlertCircle className="h-4 w-4" />
                                <AlertDescription>{pdfUpload.error}</AlertDescription>
                              </Alert>
                            )}

                            {pdfUpload.result && !pdfUpload.isProcessing && (
                              <PDFViewer
                                base64={pdfUpload.result.base64}
                                filename={pdfUpload.result.file.name}
                                metadata={pdfUpload.result.metadata}
                                height="400px"
                                showControls={true}
                                showMetadata={false}
                              />
                            )}
                          </div>
                        )}
                      </div>

                      <Alert>
                        <Upload className="h-4 w-4" />
                        <AlertDescription>
                          Upload your assignment brief as a PDF document. The file will be processed and uploaded to
                          OpenAI for AI-powered rubric generation.
                        </AlertDescription>
                      </Alert>
                    </TabsContent>
                  </Tabs>

                  <Button
                    onClick={handleGenerateRubric}
                    disabled={isGeneratingRubric || !canGenerateRubric()}
                    className="w-full"
                  >
                    {isGeneratingRubric ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Generating Rubric...
                      </>
                    ) : (
                      <>
                        <Brain className="w-4 h-4 mr-2" />
                        Generate AI Rubric
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="rubric" className="mt-6">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <div>
                      <CardTitle>Assessment Rubric</CardTitle>
                      <CardDescription>Design the criteria for evaluating student submissions</CardDescription>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge variant={Math.abs(calculateTotalWeight() - 100) <= 1 ? "default" : "destructive"}>
                        Total Weight: {calculateTotalWeight()}%
                      </Badge>
                      <Button onClick={addRubricGroup}>
                        <Plus className="w-4 h-4 mr-2" />
                        Add Group
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {assignment.rubricGroups && assignment.rubricGroups.length > 0 ? (
                    <div className="space-y-6">
                      {assignment.rubricGroups.map((group) => (
                        <Card key={group.id} className="border-l-4 border-l-primary">
                          <CardHeader>
                            <div className="flex justify-between items-start">
                              <div className="flex-1 space-y-3">
                                <div className="flex items-center gap-4">
                                  <Input
                                    value={group.title}
                                    onChange={(e) => updateRubricGroup(group.id, { title: e.target.value })}
                                    className="font-medium"
                                  />
                                  <div className="flex items-center gap-2">
                                    <Input
                                      type="number"
                                      value={group.weight}
                                      onChange={(e) =>
                                        updateRubricGroup(group.id, { weight: Number.parseInt(e.target.value) || 0 })
                                      }
                                      className="w-20"
                                    />
                                    <span className="text-sm text-gray-600">%</span>
                                  </div>
                                </div>
                                <Textarea
                                  value={group.description}
                                  onChange={(e) => updateRubricGroup(group.id, { description: e.target.value })}
                                  placeholder="Describe what this group assesses"
                                  className="text-sm"
                                />
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteRubricGroup(group.id)}
                                className="text-red-600 hover:text-red-700"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-4">
                              {group.questions.map((question) => (
                                <div key={question.id} className="border rounded-lg p-4 space-y-3">
                                  <div className="flex justify-between items-start">
                                    <div className="flex-1 space-y-3">
                                      <Input
                                        value={question.text}
                                        onChange={(e) =>
                                          updateQuestion(group.id, question.id, { text: e.target.value })
                                        }
                                        placeholder="Question text"
                                      />
                                      <Textarea
                                        value={question.criteria || ""}
                                        onChange={(e) =>
                                          updateQuestion(group.id, question.id, { criteria: e.target.value })
                                        }
                                        placeholder="Evaluation criteria"
                                        className="text-sm"
                                      />
                                      <div className="flex items-center gap-4">
                                        <Select
                                          value={question.type}
                                          onValueChange={(value: any) =>
                                            updateQuestion(group.id, question.id, { type: value })
                                          }
                                        >
                                          <SelectTrigger className="w-40">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent>
                                            <SelectItem value="binary">Yes/No</SelectItem>
                                            <SelectItem value="scale">Scale (1-10)</SelectItem>
                                            <SelectItem value="text">Text Response</SelectItem>
                                          </SelectContent>
                                        </Select>
                                        <div className="flex items-center gap-2">
                                          <Input
                                            type="number"
                                            value={question.weight}
                                            onChange={(e) =>
                                              updateQuestion(group.id, question.id, {
                                                weight: Number.parseInt(e.target.value) || 0,
                                              })
                                            }
                                            className="w-20"
                                          />
                                          <span className="text-sm text-gray-600">pts</span>
                                        </div>
                                        {question.type === "scale" && (
                                          <div className="flex items-center gap-2">
                                            <span className="text-sm text-gray-600">Max:</span>
                                            <Input
                                              type="number"
                                              value={question.scaleMax || 10}
                                              onChange={(e) =>
                                                updateQuestion(group.id, question.id, {
                                                  scaleMax: Number.parseInt(e.target.value) || 10,
                                                })
                                              }
                                              className="w-20"
                                            />
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => deleteQuestion(group.id, question.id)}
                                      className="text-red-600 hover:text-red-700"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </div>
                              ))}
                              <Button variant="outline" onClick={() => addQuestion(group.id)} className="w-full">
                                <Plus className="w-4 h-4 mr-2" />
                                Add Question
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No Rubric Yet</h3>
                      <p className="text-gray-600 mb-4">
                        Generate an AI rubric from your assignment details or add groups manually.
                      </p>
                      <Button onClick={addRubricGroup}>
                        <Plus className="w-4 h-4 mr-2" />
                        Add First Group
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="preview" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5" />
                  Assignment Preview
                </CardTitle>
                <CardDescription>Preview how students will see this assignment</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold mb-2">{assignment.title || "Assignment Title"}</h2>
                  <p className="text-gray-700 mb-4">{assignment.description || "Assignment description"}</p>
                  <div className="flex gap-4 text-sm text-gray-600">
                    <span>Due: {assignment.dueDate?.toLocaleDateString()}</span>
                    <span>Total Points: {calculateTotalWeight()}</span>
                  </div>
                </div>

                {(assignment.briefText || pdfUpload.result) && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">Assignment Brief</h3>
                    {briefInputMode === "pdf" && pdfUpload.result ? (
                      <PDFViewer
                        base64={pdfUpload.result.base64}
                        filename={pdfUpload.result.file.name}
                        metadata={pdfUpload.result.metadata}
                        height="500px"
                        showControls={true}
                        showMetadata={true}
                      />
                    ) : (
                      <div className="bg-gray-50 rounded-lg p-4 max-h-60 overflow-y-auto">
                        <p className="text-gray-700 whitespace-pre-wrap">{assignment.briefText}</p>
                      </div>
                    )}
                  </div>
                )}

                {assignment.rubricGroups && assignment.rubricGroups.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">Assessment Criteria</h3>
                    <div className="space-y-4">
                      {assignment.rubricGroups.map((group) => (
                        <Card key={group.id} className="border-l-4 border-l-blue-500">
                          <CardHeader>
                            <div className="flex justify-between items-center">
                              <CardTitle className="text-lg">{group.title}</CardTitle>
                              <Badge variant="outline">{group.weight} points</Badge>
                            </div>
                            <CardDescription>{group.description}</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-3">
                              {group.questions.map((question) => (
                                <div key={question.id} className="border-l-2 border-l-gray-200 pl-4">
                                  <div className="flex justify-between items-start mb-1">
                                    <p className="font-medium">{question.text}</p>
                                    <Badge variant="outline" className="ml-2">
                                      {question.weight} pts
                                    </Badge>
                                  </div>
                                  <p className="text-sm text-gray-600 mb-2">{question.criteria}</p>
                                  <Badge variant="secondary" className="text-xs">
                                    {question.type === "binary"
                                      ? "Yes/No"
                                      : question.type === "scale"
                                        ? `Scale 1-${question.scaleMax || 10}`
                                        : "Text Response"}
                                  </Badge>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
