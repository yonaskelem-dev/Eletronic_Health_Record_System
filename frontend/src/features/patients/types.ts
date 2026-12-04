export interface Patient {
  id: string;
  patient_number: string;
  name: string;
  age: number;
  gender: string;
  phone: string;
  medical_history: string;
  allergies: string;
  medications: string;
  lab_results: string;
  imaging_reports: string;
  doctor_ids: string[];
  doctor_names: string[];
  created_at: string;
  updated_at: string;
}
