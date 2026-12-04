import { FormEvent, useEffect, useState } from "react";
import { api } from "../../../lib/apiClient";
import { Doctor } from "../../doctors/types";
import { Patient } from "../../patients/types";
import { Visit, VisitStatus } from "../types";

interface VisitForm {
  patient_id: string;
  doctor_id: string;
  reason: string;
}

const emptyForm: VisitForm = { patient_id: "", doctor_id: "", reason: "" };

function statusLabel(status: VisitStatus) {
  return status === "WITH_DOCTOR" ? "With doctor" : status === "WAITING" ? "Waiting" : "Completed";
}

export function VisitsPage() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<VisitForm>(emptyForm);
  const [selectedDoctors, setSelectedDoctors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingVisitId, setSavingVisitId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setIsLoading(true);
    setError("");
    const visitQuery = statusFilter ? `?status=${statusFilter}&page_size=100` : "?page_size=100";
    Promise.all([
      api<{ items: Visit[] }>(`/visits/${visitQuery}`),
      api<{ items: Patient[] }>("/patients/?page_size=100"),
      api<{ items: Doctor[] }>("/doctors/?page_size=100"),
    ])
      .then(([visitResponse, patientResponse, doctorResponse]) => {
        setVisits(visitResponse.items);
        setPatients(patientResponse.items);
        setDoctors(doctorResponse.items);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load visit queue"))
      .finally(() => setIsLoading(false));
  }, [statusFilter, refreshKey]);

  async function createVisit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api<Visit>("/visits/", {
        method: "POST",
        body: JSON.stringify({
          patient_id: form.patient_id,
          doctor_id: form.doctor_id || null,
          reason: form.reason,
        }),
      });
      setForm(emptyForm);
      setShowForm(false);
      setRefreshKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create visit");
    } finally {
      setSaving(false);
    }
  }

  async function saveDoctor(visit: Visit) {
    setError("");
    setSavingVisitId(visit.id);
    const doctorId = selectedDoctors[visit.id] ?? visit.doctor_id ?? "";
    try {
      await api<Visit>(`/visits/${visit.id}`, {
        method: "PATCH",
        body: JSON.stringify({ doctor_id: doctorId || null }),
      });
      setRefreshKey((key) => key + 1);
      setSelectedDoctors((current) => {
        const next = { ...current };
        delete next[visit.id];
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to assign doctor");
    } finally {
      setSavingVisitId(null);
    }
  }

  async function advanceVisit(visit: Visit) {
    setError("");
    setSavingVisitId(visit.id);
    const nextStatus: VisitStatus = visit.status === "WAITING" ? "WITH_DOCTOR" : "COMPLETED";
    try {
      await api<Visit>(`/visits/${visit.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setRefreshKey((key) => key + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update visit status");
    } finally {
      setSavingVisitId(null);
    }
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Visits &amp; Queue</h1>
          <p className="dashboard-subtitle">Register visits, assign an available doctor, and track progress.</p>
        </div>
        <button className="primary-button" type="button" onClick={() => setShowForm((visible) => !visible)}>
          {showForm ? "Close" : "Register Visit"}
        </button>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      {showForm && (
        <form className="record-form visit-form" onSubmit={createVisit}>
          <label>
            Patient
            <select
              value={form.patient_id}
              onChange={(event) => setForm((current) => ({ ...current, patient_id: event.target.value }))}
              required
            >
              <option value="">Select a patient</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>{patient.patient_number} — {patient.name}</option>
              ))}
            </select>
          </label>
          <label>
            Treating doctor (optional)
            <select
              value={form.doctor_id}
              onChange={(event) => setForm((current) => ({ ...current, doctor_id: event.target.value }))}
            >
              <option value="">Leave unassigned</option>
              {doctors.filter((doctor) => doctor.is_available).map((doctor) => (
                <option key={doctor.id} value={doctor.id}>{doctor.name} — {doctor.specialization}</option>
              ))}
            </select>
          </label>
          <label className="visit-reason-field">
            Symptoms / reason for visit
            <textarea
              value={form.reason}
              onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))}
              maxLength={4000}
              required
            />
          </label>
          {!patients.length && <p className="form-error">Add a patient before registering a visit.</p>}
          <button className="primary-button" type="submit" disabled={saving || !patients.length}>
            {saving ? "Saving..." : "Add to Queue"}
          </button>
        </form>
      )}

      <div className="visit-filter">
        <label htmlFor="visit-status-filter">Show</label>
        <select id="visit-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">All visits</option>
          <option value="WAITING">Waiting</option>
          <option value="WITH_DOCTOR">With doctor</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </div>

      {isLoading ? (
        <p className="dashboard-message">Loading visits...</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr><th>Patient</th><th>Reason</th><th>Treating doctor</th><th>Status</th><th>Checked in</th><th>Action</th></tr>
            </thead>
            <tbody>
              {visits.map((visit) => {
                const currentDoctorId = selectedDoctors[visit.id] ?? visit.doctor_id ?? "";
                const doctorOptions = doctors.filter((doctor) => doctor.is_available || doctor.id === visit.doctor_id);
                if (visit.doctor_id && !doctorOptions.some((doctor) => doctor.id === visit.doctor_id)) {
                  doctorOptions.push({
                    id: visit.doctor_id,
                    doctor_id: visit.doctor_id,
                    name: visit.doctor_name ?? "Unavailable doctor",
                    address: "",
                    phone: "",
                    specialization: "Unavailable",
                    is_available: false,
                    created_at: "",
                    updated_at: "",
                  });
                }
                return (
                  <tr key={visit.id}>
                    <td><strong>{visit.patient_number}</strong><br />{visit.patient_name}</td>
                    <td>{visit.reason}</td>
                    <td>
                      {visit.status === "WAITING" ? (
                        <div className="visit-doctor-control">
                          <select
                            aria-label={`Treating doctor for ${visit.patient_number}`}
                            value={currentDoctorId}
                            onChange={(event) => setSelectedDoctors((current) => ({ ...current, [visit.id]: event.target.value }))}
                          >
                            <option value="">Unassigned</option>
                            {doctorOptions.map((doctor) => (
                              <option key={doctor.id} value={doctor.id} disabled={!doctor.is_available}>
                                {doctor.name}{doctor.is_available ? "" : " (unavailable)"}
                              </option>
                            ))}
                          </select>
                          {currentDoctorId !== (visit.doctor_id ?? "") && (
                            <button
                              className="link-button"
                              type="button"
                              onClick={() => saveDoctor(visit)}
                              disabled={savingVisitId === visit.id}
                            >
                              Save
                            </button>
                          )}
                        </div>
                      ) : visit.doctor_name ?? "—"}
                    </td>
                    <td><span className={`visit-status status-${visit.status.toLowerCase()}`}>{statusLabel(visit.status)}</span></td>
                    <td><time dateTime={visit.created_at}>{new Date(visit.created_at).toLocaleString()}</time></td>
                    <td>
                      {visit.status !== "COMPLETED" && (
                        <button
                          className="link-button"
                          type="button"
                          onClick={() => advanceVisit(visit)}
                          disabled={savingVisitId === visit.id || (visit.status === "WAITING" && !visit.doctor_id)}
                        >
                          {savingVisitId === visit.id ? "Updating..." : visit.status === "WAITING" ? "Start visit" : "Complete"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!visits.length && <tr><td colSpan={6}>No visits match this status.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
