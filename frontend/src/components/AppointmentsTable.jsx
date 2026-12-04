import React from 'react';
import {
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Clock4,
  Filter,
  Hospital,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
  AlertCircle,
} from 'lucide-react';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const clean = String(dateStr).slice(0, 10);
  const dt = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return clean;
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function initials(name) {
  return String(name || 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export default function AppointmentsTable({
  appointments,
  counts,
  hospitals,
  filters,
  onFilterChange,
  onResetFilters,
  onOpenAddModal,
  onOpenChatbot,
  onStatusChange,
  onDelete,
  onRefresh,
  loading,
}) {
  return (
    <section className="appointments-page">
      {/* KPI Strip */}
      <div className="kpi-grid">
        <button
          type="button"
          className={`kpi-card card-surface ${filters.status === 'all' ? 'active' : ''}`}
          onClick={() => onFilterChange('status', 'all')}
        >
          <div className="kpi-icon kpi-icon-total">
            <CalendarCheck2 size={18} />
          </div>
          <div>
            <span className="kpi-label">Total Bookings</span>
            <strong className="kpi-value">{counts?.total ?? 0}</strong>
          </div>
        </button>

        <button
          type="button"
          className={`kpi-card card-surface kpi-confirmed ${filters.status === 'confirmed' ? 'active' : ''}`}
          onClick={() => onFilterChange('status', 'confirmed')}
        >
          <div className="kpi-icon kpi-icon-confirmed">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span className="kpi-label">Confirmed</span>
            <strong className="kpi-value">{counts?.confirmed ?? 0}</strong>
          </div>
        </button>

        <button
          type="button"
          className={`kpi-card card-surface kpi-pending ${filters.status === 'pending' ? 'active' : ''}`}
          onClick={() => onFilterChange('status', 'pending')}
        >
          <div className="kpi-icon kpi-icon-pending">
            <Clock4 size={18} />
          </div>
          <div>
            <span className="kpi-label">Pending</span>
            <strong className="kpi-value">{counts?.pending ?? 0}</strong>
          </div>
        </button>

        <button
          type="button"
          className={`kpi-card card-surface kpi-unconfirmed ${filters.status === 'unconfirmed' ? 'active' : ''}`}
          onClick={() => onFilterChange('status', 'unconfirmed')}
        >
          <div className="kpi-icon kpi-icon-unconfirmed">
            <AlertCircle size={18} />
          </div>
          <div>
            <span className="kpi-label">Unconfirmed</span>
            <strong className="kpi-value">{counts?.unconfirmed ?? 0}</strong>
          </div>
        </button>
      </div>

      {/* Main Registry Card */}
      <div className="registry-card card-surface">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Appointments Registry</h2>
            <p className="panel-subtitle">
              Track latest bookings, filter by status or branch, and manage patient confirmations
            </p>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={onRefresh}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="btn-outline-teal icon-text-btn"
              onClick={onOpenChatbot}
            >
              <MessageSquare size={15} />
              <span>Book with AI</span>
            </button>
            <button type="button" className="btn-primary icon-text-btn" onClick={onOpenAddModal}>
              <Plus size={16} />
              <span>Add Appointment</span>
            </button>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="filters-toolbar">
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              placeholder="Search patient name, mobile, doctor, service, or ASG code..."
              value={filters.search}
              onChange={(e) => onFilterChange('search', e.target.value)}
            />
          </div>

          <div className="filter-controls">
            <div className="select-wrap">
              <Filter size={14} />
              <select
                aria-label="Filter by status"
                value={filters.status}
                onChange={(e) => onFilterChange('status', e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending</option>
                <option value="unconfirmed">Unconfirmed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div className="select-wrap">
              <Hospital size={14} />
              <select
                aria-label="Filter by hospital branch"
                value={filters.hospitalId}
                onChange={(e) => onFilterChange('hospitalId', e.target.value)}
              >
                <option value="all">All Branches</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.city} — {h.name.replace('ASG Eye Hospital - ', '')}
                  </option>
                ))}
              </select>
            </div>

            <div className="select-wrap">
              <User size={14} />
              <select
                aria-label="Filter by booking for"
                value={filters.bookingFor}
                onChange={(e) => onFilterChange('bookingFor', e.target.value)}
              >
                <option value="all">Self &amp; Family</option>
                <option value="self">Self Only</option>
                <option value="family">Family Only</option>
              </select>
            </div>

            <input
              type="date"
              aria-label="Filter by appointment date"
              className="date-filter"
              value={filters.date}
              onChange={(e) => onFilterChange('date', e.target.value)}
            />

            {(filters.search ||
              filters.status !== 'all' ||
              filters.hospitalId !== 'all' ||
              filters.bookingFor !== 'all' ||
              filters.date) && (
              <button type="button" className="btn-link" onClick={onResetFilters}>
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="table-scroll">
          <table className="appointments-table">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Patient</th>
                <th>Hospital &amp; Specialist</th>
                <th>Appointment Slot</th>
                <th>Service &amp; Notes</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-state">
                    No appointments match your current filters. Clear filters or create a new appointment.
                  </td>
                </tr>
              ) : (
                appointments.map((appt) => (
                  <tr key={appt.id}>
                    <td>
                      <div className="booking-code">{appt.booking_code}</div>
                      <span className={`source-tag source-${appt.source || 'chatbot'}`}>
                        {appt.source === 'manual' ? 'Desk Entry' : 'AI Assistant'}
                      </span>
                    </td>

                    <td>
                      <div className="patient-cell">
                        <div className="patient-avatar">{initials(appt.patient_name)}</div>
                        <div>
                          <div className="patient-name">{appt.patient_name}</div>
                          <div className="meta-line">
                            <Phone size={12} />
                            <span>{appt.phone}</span>
                          </div>
                          <div className="meta-sub">
                            <span>{appt.booking_for === 'family' ? 'Family' : 'Self'}</span>
                            {appt.gender && <span> • {appt.gender}</span>}
                            {appt.dob && <span> • DOB: {formatDate(appt.dob)}</span>}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="hospital-name">{appt.hospital_name || 'ASG Eye Hospital'}</div>
                      <div className="meta-sub">{appt.doctor_name || 'Specialist TBD'}</div>
                    </td>

                    <td>
                      <div className="slot-chip">
                        <Calendar size={12} />
                        <span>{formatDate(appt.appointment_date)}</span>
                      </div>
                      <div className="meta-line slot-time">
                        <Clock size={12} />
                        <span>{appt.appointment_time}</span>
                      </div>
                    </td>

                    <td>
                      <div className="service-pill">{appt.service_type}</div>
                      {appt.notes && <div className="notes-sub">{appt.notes}</div>}
                    </td>

                    <td>
                      <select
                        aria-label={`Status for ${appt.patient_name}`}
                        className={`status-select status-${appt.status}`}
                        value={appt.status}
                        onChange={(e) => onStatusChange(appt.id, e.target.value)}
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="pending">Pending</option>
                        <option value="unconfirmed">Unconfirmed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Delete appointment"
                        onClick={() => onDelete(appt.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
