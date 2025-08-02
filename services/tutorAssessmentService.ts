import { supabase } from '../lib/supabaseClient';
import type { TutorExportData } from '../types';

export class TutorAssessmentService {
  static async saveAssessment(assessment: TutorExportData) {
    // You may want to adjust the table name and columns to match your Supabase schema
    const { data, error } = await supabase
      .from('tutor_assessments')
      .insert([assessment])
      .select();
    if (error) throw error;
    return data?.[0];
  }

  static async getAssessments(assignmentTitle?: string) {
    let query = supabase.from('tutor_assessments').select('*');
    if (assignmentTitle) {
      query = query.eq('assignmentTitle', assignmentTitle);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }
}

export const tutorAssessmentService = TutorAssessmentService;
