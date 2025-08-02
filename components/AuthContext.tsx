"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { createClient } from "@supabase/supabase-js"

export type UserRole = "student" | "tutor" | "admin"

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
}

interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => Promise<boolean>
  logout: () => void
  signup: (email: string, password: string, name: string, role: UserRole) => Promise<boolean>
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

// Supabase configuration using environment variables
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Check for existing session
    const checkSession = async () => {
      try {
        // For demo purposes, we'll use mock authentication
        const savedUser = localStorage.getItem("demo-user")
        if (savedUser) {
          setUser(JSON.parse(savedUser))
        }
      } catch (error) {
        console.error("Error checking session:", error)
      }
      setIsLoading(false)
    }

    checkSession()
  }, [])

  const login = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true)

    try {
      // Mock authentication - replace with actual Supabase auth
      let mockUser: User

      if (email === "tutor@example.com" && password === "password") {
        mockUser = {
          id: "tutor-1",
          name: "Dr. Sarah Johnson",
          email: "tutor@example.com",
          role: "tutor",
        }
      } else if (email === "student@example.com" && password === "password") {
        mockUser = {
          id: "student-1",
          name: "John Smith",
          email: "student@example.com",
          role: "student",
        }
      } else {
        setIsLoading(false)
        return false
      }

      localStorage.setItem("demo-user", JSON.stringify(mockUser))
      setUser(mockUser)
      setIsLoading(false)
      return true
    } catch (error) {
      console.error("Login error:", error)
      setIsLoading(false)
      return false
    }
  }

  const signup = async (email: string, password: string, name: string, role: UserRole): Promise<boolean> => {
    setIsLoading(true)

    try {
      // Mock signup - replace with actual Supabase auth
      const mockUser: User = {
        id: `${role}-${Date.now()}`,
        name,
        email,
        role,
      }

      localStorage.setItem("demo-user", JSON.stringify(mockUser))
      setUser(mockUser)
      setIsLoading(false)
      return true
    } catch (error) {
      console.error("Signup error:", error)
      setIsLoading(false)
      return false
    }
  }

  const logout = async () => {
    localStorage.removeItem("demo-user")
    setUser(null)
  }

  const contextValue: AuthContextType = {
    user,
    login,
    logout,
    signup,
    isLoading,
  }

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
