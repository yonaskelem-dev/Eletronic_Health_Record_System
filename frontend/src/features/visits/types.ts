export type VisitStatus = "WAITING" | "WITH_DOCTOR" | "COMPLETED";

export interface Visit {
  id: string;
  patient_id: string;
  patient_number: string;
  patient_name: string;
  doctor_id: string | null;
  doctor_name: string | null;
  reason: string;
  status: VisitStatus;
  created_at: string;
  updated_at: string;
}
