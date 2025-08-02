import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { createClient } from '@supabase/supabase-js'
import * as kv from './kv_store'

const app = new Hono()

app.use('*', cors())
app.use('*', logger(console.log))


const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// User signup endpoint
app.post('/make-server-1dc53d4d/signup', async (c) => {
  try {
    const { email, password, name, role } = await c.req.json()
    
    // Create user with Supabase Auth
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name, role },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    })

    if (error) {
      console.error('Signup error:', error)
      return c.json({ success: false, error: error.message }, 400)
    }

    if (data.user) {
      // Store user profile in KV store
      const userProfile = {
        id: data.user.id,
        name,
        email,
        role,
        created_at: new Date().toISOString()
      }
      
      await kv.set(`user:${data.user.id}`, userProfile)
      console.log('User created successfully:', email)
      return c.json({ success: true, user: userProfile })
    }

    return c.json({ success: false, error: 'Failed to create user' }, 400)
  } catch (error) {
    console.error('Signup error:', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// Get user profile
app.get('/make-server-1dc53d4d/users/:id', async (c) => {
  try {
    const userId = c.req.param('id')
    const userProfile = await kv.get(`user:${userId}`)
    
    if (!userProfile) {
      return c.json({ error: 'User not found' }, 404)
    }
    
    return c.json(userProfile)
  } catch (error) {
    console.error('Get user error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

// Create assignment
app.post('/make-server-1dc53d4d/assignments', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1]
    const { data: { user }, error } = await supabase.auth.getUser(accessToken)
    
    if (!user?.id) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const assignmentData = await c.req.json()
    const assignmentId = `assignment:${Date.now()}`
    
    const assignment = {
      id: assignmentId,
      ...assignmentData,
      createdBy: user.id,
      createdAt: new Date().toISOString(),
      status: assignmentData.status || 'draft'
    }
    
    await kv.set(assignmentId, assignment)
    
    // Add to user's assignments list
    const userAssignments = await kv.get(`user_assignments:${user.id}`) || []
    userAssignments.push(assignmentId)
    await kv.set(`user_assignments:${user.id}`, userAssignments)
    
    console.log('Assignment created:', assignmentId)
    return c.json({ success: true, assignment })
  } catch (error) {
    console.error('Create assignment error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

// Get assignments
app.get('/make-server-1dc53d4d/assignments', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1]
    const { data: { user }, error } = await supabase.auth.getUser(accessToken)
    
    if (!user?.id) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const userProfile = await kv.get(`user:${user.id}`)
    if (!userProfile) {
      return c.json({ error: 'User profile not found' }, 404)
    }

    // Get all assignments
    const assignmentKeys = await kv.getByPrefix('assignment:')
    const assignments = []
    
    for (const assignmentData of assignmentKeys) {
      if (userProfile.role === 'tutor' && assignmentData.createdBy === user.id) {
        // Tutors see their own assignments
        assignments.push(assignmentData)
      } else if (userProfile.role === 'student' && assignmentData.status === 'published') {
        // Students see published assignments
        assignments.push(assignmentData)
      }
    }
    
    return c.json(assignments)
  } catch (error) {
    console.error('Get assignments error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

// Submit student response
app.post('/make-server-1dc53d4d/responses', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1]
    const { data: { user }, error } = await supabase.auth.getUser(accessToken)
    
    if (!user?.id) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const responseData = await c.req.json()
    const responseId = `response:${user.id}:${responseData.assignmentId}`
    
    const response = {
      id: responseId,
      studentId: user.id,
      ...responseData,
      submittedAt: new Date().toISOString(),
      status: 'submitted'
    }
    
    await kv.set(responseId, response)
    
    console.log('Response submitted:', responseId)
    return c.json({ success: true, response })
  } catch (error) {
    console.error('Submit response error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

// Get student responses (for tutors)
app.get('/make-server-1dc53d4d/responses', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1]
    const { data: { user }, error } = await supabase.auth.getUser(accessToken)
    
    if (!user?.id) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const assignmentId = c.req.query('assignmentId')
    
    // Get all responses
    const responses = await kv.getByPrefix('response:')
    
    let filteredResponses = responses
    if (assignmentId) {
      filteredResponses = responses.filter(r => r.assignmentId === assignmentId)
    }
    
    return c.json(filteredResponses)
  } catch (error) {
    console.error('Get responses error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

// Get student's own response
app.get('/make-server-1dc53d4d/responses/:assignmentId', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1]
    const { data: { user }, error } = await supabase.auth.getUser(accessToken)
    
    if (!user?.id) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const assignmentId = c.req.param('assignmentId')
    const responseId = `response:${user.id}:${assignmentId}`
    
    const response = await kv.get(responseId)
    
    if (!response) {
      return c.json({ error: 'Response not found' }, 404)
    }
    
    return c.json(response)
  } catch (error) {
    console.error('Get response error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

// File upload for assignment briefs
app.post('/make-server-1dc53d4d/upload', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1]
    const { data: { user }, error } = await supabase.auth.getUser(accessToken)
    
    if (!user?.id) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const bucketName = 'make-1dc53d4d-uploads'
    
    // Create bucket if it doesn't exist
    const { data: buckets } = await supabase.storage.listBuckets()
    const bucketExists = buckets?.some(bucket => bucket.name === bucketName)
    
    if (!bucketExists) {
      await supabase.storage.createBucket(bucketName, { public: false })
    }

    const formData = await c.req.formData()
    const file = formData.get('file') as File
    
    if (!file) {
      return c.json({ error: 'No file provided' }, 400)
    }

    const fileName = `${user.id}/${Date.now()}-${file.name}`
    const fileBuffer = await file.arrayBuffer()
    
    const { data, error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(fileName, fileBuffer, {
        contentType: file.type,
      })

    if (uploadError) {
      console.error('File upload error:', uploadError)
      return c.json({ error: 'Failed to upload file' }, 500)
    }

    // Create signed URL for access
    const { data: signedUrlData } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(fileName, 3600) // 1 hour expiry

    return c.json({ 
      success: true, 
      fileName: data.path,
      signedUrl: signedUrlData?.signedUrl 
    })
  } catch (error) {
    console.error('Upload error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

// AI-powered rubric generation
app.post('/make-server-1dc53d4d/generate-rubric', async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1]
    const { data: { user }, error } = await supabase.auth.getUser(accessToken)
    
    if (!user?.id) {
      return c.json({ error: 'Unauthorized' }, 401)
    }

    const { briefText, title } = await c.req.json()
    
    // Mock AI generation - in production, integrate with OpenAI or similar
    const generatedRubric = {
      groups: [
        {
          id: `gen-group-${Date.now()}-1`,
          title: 'Content Understanding',
          description: 'Demonstrates understanding of key concepts and theories',
          weight: 30,
          questions: [
            {
              id: `gen-q-${Date.now()}-1`,
              text: 'Does the submission clearly demonstrate understanding of the core concepts?',
              type: 'yes_no',
              weight: 40,
              required: true
            },
            {
              id: `gen-q-${Date.now()}-2`,
              text: 'Rate the depth of understanding shown (1-10)',
              type: 'scale',
              weight: 60,
              required: true
            }
          ]
        },
        {
          id: `gen-group-${Date.now()}-2`,
          title: 'Analysis and Application',
          description: 'Ability to analyze and apply concepts effectively',
          weight: 35,
          questions: [
            {
              id: `gen-q-${Date.now()}-3`,
              text: 'Does the submission provide clear analysis of the topic?',
              type: 'yes_no',
              weight: 50,
              required: true
            },
            {
              id: `gen-q-${Date.now()}-4`,
              text: 'Describe the quality of analysis and application',
              type: 'text',
              weight: 50,
              required: true
            }
          ]
        },
        {
          id: `gen-group-${Date.now()}-3`,
          title: 'Presentation and Structure',
          description: 'Quality of presentation and organization',
          weight: 25,
          questions: [
            {
              id: `gen-q-${Date.now()}-5`,
              text: 'Is the submission well-organized and clearly structured?',
              type: 'yes_no',
              weight: 60,
              required: true
            },
            {
              id: `gen-q-${Date.now()}-6`,
              text: 'Rate the overall presentation quality (1-10)',
              type: 'scale',
              weight: 40,
              required: true
            }
          ]
        },
        {
          id: `gen-group-${Date.now()}-4`,
          title: 'Research and Sources',
          description: 'Use of appropriate research and sources',
          weight: 10,
          questions: [
            {
              id: `gen-q-${Date.now()}-7`,
              text: 'Are appropriate and credible sources used?',
              type: 'yes_no',
              weight: 100,
              required: true
            }
          ]
        }
      ]
    }
    
    console.log('Generated rubric for assignment:', title)
    return c.json(generatedRubric)
  } catch (error) {
    console.error('Generate rubric error:', error)
    return c.json({ error: 'Internal server error' }, 500)
  }
})

console.log('Intelligent Feedback System server starting...')
