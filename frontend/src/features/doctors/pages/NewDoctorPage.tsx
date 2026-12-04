import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../../lib/apiClient";
import { Doctor } from "../types";

export function NewDoctorPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    doctor_id: "", name: "", address: "", phone: "", specialization: "", is_available: true,
  });

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await api<Doctor>("/doctors/", { method: "POST", body: JSON.stringify(form) });
      navigate("/doctors");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save doctor");
    }
  }

  return (
    <section>
      <h1>Add Doctor</h1>
      <form className="record-form" onSubmit={submit}>
        <label>Doctor ID<input value={form.doctor_id} onChange={(e) => update("doctor_id", e.target.value)} required /></label>
        <label>Name<input value={form.name} onChange={(e) => update("name", e.target.value)} required /></label>
        <label>Address<input value={form.address} onChange={(e) => update("address", e.target.value)} required /></label>
        <label>Phone<input value={form.phone} onChange={(e) => update("phone", e.target.value)} required /></label>
        <label>Specialization<input value={form.specialization} onChange={(e) => update("specialization", e.target.value)} required /></label>
        <label className="availability-field">
          <input
            type="checkbox"
            checked={form.is_available}
            onChange={(event) => setForm((current) => ({ ...current, is_available: event.target.checked }))}
          />
          Available for visits
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="primary-button" type="submit">Save</button>
      </form>
    </section>
  );
}
