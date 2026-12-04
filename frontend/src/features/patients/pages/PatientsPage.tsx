import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../lib/apiClient";
import { Doctor } from "../../doctors/types";
import { Patient } from "../types";

export function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<string[]>([]);
  const [savingAssignment, setSavingAssignment] = useState(false);

  useEffect(() => {
    api<{ items: Patient[] }>(`/patients/?search=${encodeURIComponent(search)}`)
      .then((data) => setPatients(data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load patients"));
  }, [search]);

  useEffect(() => {
    api<{ items: Doctor[] }>("/doctors/?page_size=100")
      .then((data) => setDoctors(data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load doctors"));
  }, []);

  function editDoctors(patient: Patient) {
    setEditingPatientId(patient.id);
    setSelectedDoctorIds(patient.doctor_ids);
    setError("");
  }

  function toggleDoctor(doctorId: string, checked: boolean) {
    setSelectedDoctorIds((current) => checked
      ? [...current, doctorId]
      : current.filter((id) => id !== doctorId));
  }

  async function saveDoctors() {
    if (!editingPatientId || selectedDoctorIds.length === 0) {
      setError("Assign at least one doctor to this patient.");
      return;
    }

    setSavingAssignment(true);
    setError("");
    try {
      const updated = await api<Patient>(`/patients/${editingPatientId}/doctors`, {
        method: "PATCH",
        body: JSON.stringify({ doctor_ids: selectedDoctorIds }),
      });
      setPatients((current) => current.map((patient) => patient.id === updated.id ? updated : patient));
      setEditingPatientId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update doctor assignment");
    } finally {
      setSavingAssignment(false);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Patients</h1>
        <Link className="primary-button" to="/patients/new">Add Patient</Link>
      </div>
      <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search patients..." aria-label="Search patients" />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="table-wrapper">
        <table>
          <thead><tr><th>Patient ID</th><th>Name</th><th>Age</th><th>Gender</th><th>Phone</th><th>Assigned Doctors</th><th>Medical History</th></tr></thead>
          <tbody>
            {patients.map((patient) => (
              <tr key={patient.id}>
                <td>{patient.patient_number}</td><td>{patient.name}</td><td>{patient.age}</td><td>{patient.gender}</td><td>{patient.phone}</td>
                <td>
                  {editingPatientId === patient.id ? (
                    <div className="doctor-assignments">
                      {doctors.map((doctor) => (
                        <label key={doctor.id}>
                          <input
                            type="checkbox"
                            checked={selectedDoctorIds.includes(doctor.id)}
                            onChange={(e) => toggleDoctor(doctor.id, e.target.checked)}
                          />
                          {doctor.name}
                        </label>
                      ))}
                      <button className="link-button" type="button" onClick={saveDoctors} disabled={savingAssignment}>
                        {savingAssignment ? "Saving..." : "Save"}
                      </button>
                      <button className="link-button" type="button" onClick={() => setEditingPatientId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <span>{patient.doctor_names.length ? patient.doctor_names.join(", ") : "No doctor assigned"}</span>
                      <button className="link-button" type="button" onClick={() => editDoctors(patient)}>
                        {patient.doctor_ids.length ? "Change" : "Assign"}
                      </button>
                    </>
                  )}
                </td>
                <td>{patient.medical_history}</td>
              </tr>
            ))}
            {!patients.length && <tr><td colSpan={7}>No patient records found.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
