import React, { useState } from 'react';
import { Clock, Hospital, IndianRupee, MapPin, Phone, Search, Stethoscope } from 'lucide-react';

export default function BranchesView({ hospitals, doctors, onBookAtBranch }) {
  const [cityQuery, setCityQuery] = useState('');

  const filteredHospitals = hospitals.filter((h) => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      h.city.toLowerCase().includes(q) ||
      h.name.toLowerCase().includes(q) ||
      h.area.toLowerCase().includes(q) ||
      h.address.toLowerCase().includes(q)
    );
  });

  return (
    <section className="branches-page">
      <div className="branches-hero card-surface">
        <div>
          <h2>ASG Eye Hospital Network &amp; Specialists</h2>
          <p>
            Explore our {hospitals.length} active centers across India, consultation fees, and specialist rosters.
          </p>
        </div>

        <div className="branch-search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Filter by city or area (e.g. Bhopal, Delhi, Indore)..."
            value={cityQuery}
            onChange={(e) => setCityQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="branches-grid">
        {filteredHospitals.map((hospital) => {
          const branchDoctors = doctors.filter((d) => d.hospital_id === hospital.id);
          return (
            <article key={hospital.id} className="branch-card card-surface">
              <div className="branch-card-top">
                <div className="branch-city-pill">
                  <Hospital size={13} />
                  <span>{hospital.city}</span>
                </div>
                <span className="fee-pill">
                  <IndianRupee size={12} />
                  {hospital.consultation_fee} Consult
                </span>
              </div>

              <h3>{hospital.name}</h3>

              <div className="branch-meta">
                <div>
                  <MapPin size={14} />
                  <span>{hospital.address}</span>
                </div>
                <div>
                  <Clock size={14} />
                  <span>{hospital.timings}</span>
                </div>
                <div>
                  <Phone size={14} />
                  <span>{hospital.phone}</span>
                </div>
              </div>

              <div className="branch-doctors">
                <div className="branch-doctors-title">
                  <Stethoscope size={13} />
                  <span>Available Specialists ({branchDoctors.length})</span>
                </div>
                {branchDoctors.length === 0 ? (
                  <p className="no-docs">Roster updating soon</p>
                ) : (
                  <ul>
                    {branchDoctors.map((doc) => (
                      <li key={doc.id}>
                        <strong>{doc.name}</strong>
                        <span>
                          {doc.specialty} • {doc.available_days.join(', ')} ({doc.time_slot})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                type="button"
                className="btn-primary branch-book-btn"
                onClick={() => onBookAtBranch(hospital.id)}
              >
                Book at {hospital.city} Branch
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
