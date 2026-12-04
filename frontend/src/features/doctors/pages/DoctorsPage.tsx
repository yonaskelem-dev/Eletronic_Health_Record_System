import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../lib/apiClient";
import { Doctor } from "../types";

export function DoctorsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [updatingDoctorId, setUpdatingDoctorId] = useState<string | null>(null);

  useEffect(() => {
    api<{ items: Doctor[] }>(`/doctors/?search=${encodeURIComponent(search)}`)
      .then((data) => setDoctors(data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Unable to load doctors"));
  }, [search]);

  async function toggleAvailability(doctor: Doctor) {
    setError("");
    setUpdatingDoctorId(doctor.id);
    try {
      const updated = await api<Doctor>(`/doctors/${doctor.id}/availability`, {
        method: "PATCH",
        body: JSON.stringify({ is_available: !doctor.is_available }),
      });
      setDoctors((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update doctor availability");
    } finally {
      setUpdatingDoctorId(null);
    }
  }

  return (
    <section>
      <div className="page-header">
        <h1>Doctors</h1>
        <Link className="primary-button" to="/doctors/new">Add Doctor</Link>
      </div>
      <input
        className="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search doctors..."
        aria-label="Search doctors"
      />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="table-wrapper">
        <table>
          <thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>Specialization</th><th>Availability</th><th>Address</th></tr></thead>
          <tbody>
            {doctors.map((doctor) => (
              <tr key={doctor.id}>
                <td>{doctor.doctor_id}</td><td>{doctor.name}</td><td>{doctor.phone}</td>
                <td>{doctor.specialization}</td>
                <td>
                  <span className={`availability-badge${doctor.is_available ? " is-available" : " is-unavailable"}`}>
                    {doctor.is_available ? "Available" : "Unavailable"}
                  </span>
                  <button
                    className="link-button"
                    type="button"
                    onClick={() => toggleAvailability(doctor)}
                    disabled={updatingDoctorId === doctor.id}
                  >
                    {updatingDoctorId === doctor.id ? "Updating..." : doctor.is_available ? "Mark unavailable" : "Mark available"}
                  </button>
                </td>
                <td>{doctor.address}</td>
              </tr>
            ))}
            {!doctors.length && <tr><td colSpan={6}>No doctor records found.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
