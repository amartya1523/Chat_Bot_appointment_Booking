import React, { useEffect, useState } from 'react';
import { X, CalendarPlus } from 'lucide-react';
import { createAppointment } from '../api.js';

const SERVICE_OPTIONS = [
  'General Consultation',
  'Cardiology Check-up',
  'Dermatology Consultation',
  'Orthopedic Consultation',
  'Pediatric Check-up',
  'ENT Consultation',
  'Dental Care',
  'Ophthalmology Check-up',
];

export default function AddAppointmentModal({
  isOpen,
  onClose,
  hospitals,
  doctors,
  onCreated,
  defaultHospitalId = '',
}) {
  const [form, setForm] = useState({
    patient_name: '',
    booking_for: 'self',
    phone: '',
    dob: '',
    gender: 'Male',
    hospital_id: '',
    doctor_id: '',
    appointment_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    appointment_time: '10:30 AM',
    status: 'pending',
    service_type: 'General Consultation',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || hospitals.length === 0) return;
    const chosenHospId = defaultHospitalId ? String(defaultHospitalId) : String(hospitals[0].id);
    const firstDoc = doctors.find((d) => String(d.hospital_id) === chosenHospId);
    setForm((prev) => ({
      ...prev,
      hospital_id: chosenHospId,
      doctor_id: firstDoc ? String(firstDoc.id) : '',
    }));
  }, [isOpen, hospitals, doctors, defaultHospitalId]);

  if (!isOpen) return null;

  const branchDoctors = doctors.filter(
    (d) => !form.hospital_id || String(d.hospital_id) === String(form.hospital_id)
  );

  const handleHospitalChange = (hospitalId) => {
    const firstDoc = doctors.find((d) => String(d.hospital_id) === String(hospitalId));
    setForm((prev) => ({
      ...prev,
      hospital_id: hospitalId,
      doctor_id: firstDoc ? String(firstDoc.id) : '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await createAppointment({
        ...form,
        hospital_id: Number(form.hospital_id),
        doctor_id: form.doctor_id ? Number(form.doctor_id) : null,
      });
      onCreated();
      onClose();
      setForm((prev) => ({
        ...prev,
        patient_name: '',
        phone: '',
        dob: '',
        notes: '',
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add Appointment">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-wrap">
            <CalendarPlus size={20} className="accent-icon" />
            <h2>Add New Appointment</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <div className="form-error">{error}</div>}

          <div className="form-grid">
            <label className="field">
              <span>Patient Name *</span>
              <input
                type="text"
                required
                placeholder="e.g. Rohan Sharma"
                value={form.patient_name}
                onChange={(e) => setForm({ ...form, patient_name: e.target.value })}
              />
            </label>

            <label className="field">
              <span>Booking For</span>
              <select
                value={form.booking_for}
                onChange={(e) => setForm({ ...form, booking_for: e.target.value })}
              >
                <option value="self">Self</option>
                <option value="family">Family Member</option>
              </select>
            </label>

            <label className="field">
              <span>Mobile Number *</span>
              <input
                type="tel"
                required
                placeholder="+91-98XXXXXXXX"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>

            <label className="field">
              <span>Date of Birth</span>
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
              />
            </label>

            <label className="field">
              <span>Gender</span>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label className="field">
              <span>Booking Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending</option>
                <option value="unconfirmed">Unconfirmed</option>
              </select>
            </label>

            <label className="field full-span">
              <span>Clinic / Hospital *</span>
              <select
                required
                value={form.hospital_id}
                onChange={(e) => handleHospitalChange(e.target.value)}
              >
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.city})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Doctor</span>
              <select
                value={form.doctor_id}
                onChange={(e) => setForm({ ...form, doctor_id: e.target.value })}
              >
                <option value="">Any Available Doctor</option>
                {branchDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialty})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Service / Enquiry</span>
              <select
                value={form.service_type}
                onChange={(e) => setForm({ ...form, service_type: e.target.value })}
              >
                {SERVICE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Appointment Date *</span>
              <input
                type="date"
                required
                value={form.appointment_date}
                onChange={(e) => setForm({ ...form, appointment_date: e.target.value })}
              />
            </label>

            <label className="field">
              <span>Preferred Time *</span>
              <input
                type="text"
                required
                placeholder="e.g. 11:00 AM"
                value={form.appointment_time}
                onChange={(e) => setForm({ ...form, appointment_time: e.target.value })}
              />
            </label>

            <label className="field full-span">
              <span>Notes</span>
              <input
                type="text"
                placeholder="Carry valid photo ID & previous medical records"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Appointment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
