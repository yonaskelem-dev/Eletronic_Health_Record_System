import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../../lib/apiClient";
import { Doctor } from "../../doctors/types";
import { Patient } from "../types";

const initial = {
  name: "", age: 0, gender: "Female", phone: "", medical_history: "",
  allergies: "", medications: "", lab_results: "", imaging_reports: "", doctor_ids: [] as string[],
};

export function NewPatientPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [form, setForm] = useState(initial);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  useEffect(() => {
    api<{ items: Doctor[] }>("/doctors/?page_size=100")
      .then((response) => setDoctors(response.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load doctors"));
  }, []);

  function update(field: keyof typeof form, value: string | number) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleDoctor(doctorId: string, checked: boolean) {
    setForm((current) => ({
      ...current,
      doctor_ids: checked
        ? [...current.doctor_ids, doctorId]
        : current.doctor_ids.filter((id) => id !== doctorId),
    }));
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (form.doctor_ids.length === 0) {
      setError("Assign at least one doctor to this patient.");
      return;
    }
    try {
      await api<Patient>("/patients/", { method: "POST", body: JSON.stringify(form) });
      navigate("/patients");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save patient");
    }
  }

  return (
    <section>
      <h1>Add Patient</h1>
      <form className="record-form" onSubmit={submitForm}>
        <label>Name<input value={form.name} onChange={(e) => update("name", e.target.value)} required /></label>
        <label>Age<input type="number" min="0" max="150" value={form.age} onChange={(e) => update("age", Number(e.target.value))} required /></label>
        <label>Gender<select value={form.gender} onChange={(e) => update("gender", e.target.value)}><option>Female</option><option>Male</option><option>Other</option></select></label>
        <label>Phone<input value={form.phone} onChange={(e) => update("phone", e.target.value)} required /></label>
        <fieldset className="doctor-assignments">
          <legend>Assign at least one doctor</legend>
          {doctors.length === 0 && <p>Add a doctor before creating a patient.</p>}
          {doctors.map((doctor) => (
            <label key={doctor.id}>
              <input
                type="checkbox"
                checked={form.doctor_ids.includes(doctor.id)}
                onChange={(e) => toggleDoctor(doctor.id, e.target.checked)}
              />
              {doctor.name} - {doctor.specialization}
            </label>
          ))}
        </fieldset>
        <label>Medical History<textarea value={form.medical_history} onChange={(e) => update("medical_history", e.target.value)} /></label>
        <label>Allergies<textarea value={form.allergies} onChange={(e) => update("allergies", e.target.value)} /></label>
        <label>Medications<textarea value={form.medications} onChange={(e) => update("medications", e.target.value)} /></label>
        <label>Lab Results<textarea value={form.lab_results} onChange={(e) => update("lab_results", e.target.value)} /></label>
        <label>Imaging Reports<textarea value={form.imaging_reports} onChange={(e) => update("imaging_reports", e.target.value)} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button" type="submit">Save</button>
      </form>
    </section>
  );
}
