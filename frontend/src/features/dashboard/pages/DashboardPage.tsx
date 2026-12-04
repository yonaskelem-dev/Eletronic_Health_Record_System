import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../lib/apiClient";
import { Patient } from "../../patients/types";

interface DoctorWorkload {
  id: string;
  name: string;
  specialization: string;
  patient_count: number;
}

interface DashboardSummary {
  patient_count: number;
  doctor_count: number;
  available_doctor_count: number;
  unassigned_patient_count: number;
  pending_visit_assignment_count: number;
  waiting_visit_count: number;
  in_progress_visit_count: number;
  recent_patients: Patient[];
  recent_visits: Visit[];
  doctor_workload: DoctorWorkload[];
}

interface Visit {
  id: string;
  patient_number: string;
  patient_name: string;
  doctor_name: string | null;
  status: "WAITING" | "WITH_DOCTOR" | "COMPLETED";
  created_at: string;
}

function visitStatusLabel(status: Visit["status"]) {
  return status === "WITH_DOCTOR" ? "With doctor" : status === "WAITING" ? "Waiting" : "Completed";
}

export function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setIsLoading(true);
    setError("");
    api<DashboardSummary>("/dashboard/")
      .then(setDashboard)
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load dashboard"))
      .finally(() => setIsLoading(false));
  }, [refreshKey]);

  const maximumWorkload = Math.max(1, ...(dashboard?.doctor_workload.map((doctor) => doctor.patient_count) ?? []));

  return (
    <section className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <h1>Dashboard</h1>
          <p className="dashboard-subtitle">Patient records, doctor availability, and today&apos;s visit queue.</p>
        </div>
        <div className="dashboard-actions">
          <Link className="secondary-button" to="/doctors/new">Add Doctor</Link>
          <Link className="primary-button" to="/patients/new">Add Patient</Link>
        </div>
      </div>

      {error && (
        <div className="dashboard-error" role="alert">
          <span>{error}</span>
          <button className="link-button" type="button" onClick={() => setRefreshKey((key) => key + 1)}>Retry</button>
        </div>
      )}

      {isLoading ? (
        <p className="dashboard-message">Loading dashboard...</p>
      ) : dashboard && (
        <>
          <div className="dashboard-stats">
            <article className="dashboard-stat-card">
              <span className="dashboard-stat-label">Total patients</span>
              <strong className="dashboard-stat-value">{dashboard.patient_count}</strong>
              <Link to="/patients">View patient records</Link>
            </article>
            <article className="dashboard-stat-card">
              <span className="dashboard-stat-label">Available doctors</span>
              <strong className="dashboard-stat-value">{dashboard.available_doctor_count}</strong>
              <span className="dashboard-stat-note">of {dashboard.doctor_count} registered</span>
              <Link to="/doctors">View doctor directory</Link>
            </article>
            <article className={`dashboard-stat-card${dashboard.pending_visit_assignment_count ? " dashboard-stat-warning" : ""}`}>
              <span className="dashboard-stat-label">Visits needing a doctor</span>
              <strong className="dashboard-stat-value">{dashboard.pending_visit_assignment_count}</strong>
              <Link to="/visits">Assign visits</Link>
            </article>
            <article className="dashboard-stat-card">
              <span className="dashboard-stat-label">Waiting visits</span>
              <strong className="dashboard-stat-value">{dashboard.waiting_visit_count}</strong>
              <span className="dashboard-stat-note">{dashboard.in_progress_visit_count} currently with a doctor</span>
              <Link to="/visits">Open visit queue</Link>
            </article>
          </div>

          {dashboard.unassigned_patient_count > 0 && (
            <div className="dashboard-alert" role="status">
              <div>
                <strong>{dashboard.unassigned_patient_count} patient record{dashboard.unassigned_patient_count === 1 ? "" : "s"} need a care-team doctor</strong>
                <p>These existing patient records have no long-term doctor assignment.</p>
              </div>
              <Link className="secondary-button" to="/patients">Review patients</Link>
            </div>
          )}

          <div className="dashboard-content-grid">
            <section className="dashboard-card">
              <div className="dashboard-card-heading">
                <div>
                  <h2>Recent visits</h2>
                  <p>Latest check-ins and their current status.</p>
                </div>
                <Link to="/visits">Open queue</Link>
              </div>
              {dashboard.recent_visits.length ? (
                <div className="table-wrapper dashboard-table-wrapper">
                  <table>
                    <thead>
                      <tr><th>Patient</th><th>Doctor</th><th>Status</th><th>Checked in</th></tr>
                    </thead>
                    <tbody>
                      {dashboard.recent_visits.map((visit) => (
                        <tr key={visit.id}>
                          <td><strong>{visit.patient_number}</strong><br />{visit.patient_name}</td>
                          <td>{visit.doctor_name ?? "Unassigned"}</td>
                          <td><span className={`visit-status status-${visit.status.toLowerCase()}`}>{visitStatusLabel(visit.status)}</span></td>
                          <td><time dateTime={visit.created_at}>{new Date(visit.created_at).toLocaleString()}</time></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="dashboard-empty">No visits yet. Register a visit to start the queue.</p>
              )}
            </section>

            <section className="dashboard-card">
              <div className="dashboard-card-heading">
                <div>
                  <h2>Care teams</h2>
                  <p>Patients followed by each doctor.</p>
                </div>
                <Link to="/doctors">View all</Link>
              </div>
              {dashboard.doctor_workload.length ? (
                <ul className="dashboard-workload-list">
                  {dashboard.doctor_workload.map((doctor) => (
                    <li key={doctor.id}>
                      <div className="dashboard-workload-heading">
                        <div>
                          <strong>{doctor.name}</strong>
                          <span>{doctor.specialization}</span>
                        </div>
                        <span>{doctor.patient_count} patient{doctor.patient_count === 1 ? "" : "s"}</span>
                      </div>
                      <progress
                        className="dashboard-workload-progress"
                        value={doctor.patient_count}
                        max={maximumWorkload}
                        aria-label={`${doctor.name}: ${doctor.patient_count} patients`}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dashboard-empty">No doctors in the directory yet.</p>
              )}
            </section>
          </div>

          <section className="dashboard-card dashboard-recent-patients">
            <div className="dashboard-card-heading">
              <div>
                <h2>Recently added patients</h2>
                <p>Latest patient records in the system.</p>
              </div>
              <Link to="/patients">View all</Link>
            </div>
            {dashboard.recent_patients.length ? (
              <div className="table-wrapper dashboard-table-wrapper">
                <table>
                  <thead><tr><th>Patient ID</th><th>Name</th><th>Care team</th><th>Date added</th></tr></thead>
                  <tbody>
                    {dashboard.recent_patients.map((patient) => (
                      <tr key={patient.id}>
                        <td>{patient.patient_number}</td>
                        <td>{patient.name}</td>
                        <td>{patient.doctor_names.length ? patient.doctor_names.join(", ") : "No doctor assigned"}</td>
                        <td><time dateTime={patient.created_at}>{new Date(patient.created_at).toLocaleDateString()}</time></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="dashboard-empty">No patient records yet. Add a patient to get started.</p>
            )}
          </section>
        </>
      )}
    </section>
  );
}
