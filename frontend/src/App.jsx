import React, { useCallback, useEffect, useState } from 'react';
import { Eye, MessageSquareText, Table2 } from 'lucide-react';
import {
  deleteAppointment,
  fetchAppointments,
  fetchDoctors,
  fetchHospitals,
  updateAppointment,
} from './api.js';
import AppointmentsTable from './components/AppointmentsTable.jsx';
import AddAppointmentModal from './components/AddAppointmentModal.jsx';
import ChatbotPanel from './components/ChatbotPanel.jsx';

const INITIAL_FILTERS = {
  search: '',
  status: 'all',
  hospitalId: 'all',
  bookingFor: 'all',
  date: '',
};

export default function App() {
  const [appointments, setAppointments] = useState([]);
  const [counts, setCounts] = useState({ total: 0, confirmed: 0, pending: 0, unconfirmed: 0 });
  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState('table');

  const loadMetadata = useCallback(async () => {
    try {
      const [hospRes, docRes] = await Promise.all([fetchHospitals(), fetchDoctors()]);
      setHospitals(hospRes.hospitals || []);
      setDoctors(docRes.doctors || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAppointments(filters);
      setAppointments(data.appointments || []);
      setCounts(data.counts || {});
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const handleStatusChange = async (id, status) => {
    try {
      await updateAppointment(id, { status });
      await loadAppointments();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteAppointment(id);
      await loadAppointments();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-logo">
            <Eye size={22} />
          </div>
          <div>
            <h1>ASG Eye Hospital — Appointment Portal</h1>
            <p>AI Voice &amp; Chat Desk • Live Appointment Registry &amp; Filter Dashboard</p>
          </div>
        </div>

        <div className="mobile-tabs">
          <button
            type="button"
            className={mobileTab === 'table' ? 'active' : ''}
            onClick={() => setMobileTab('table')}
          >
            <Table2 size={16} />
            <span>Appointments</span>
          </button>
          <button
            type="button"
            className={mobileTab === 'chat' ? 'active' : ''}
            onClick={() => setMobileTab('chat')}
          >
            <MessageSquareText size={16} />
            <span>AI Assistant</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="global-alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      <main className="main-grid">
        <div className={`col-table ${mobileTab === 'table' ? 'mobile-visible' : 'mobile-hidden'}`}>
          <AppointmentsTable
            appointments={appointments}
            counts={counts}
            hospitals={hospitals}
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            onOpenAddModal={() => setModalOpen(true)}
            onStatusChange={handleStatusChange}
            onDelete={handleDelete}
            onRefresh={loadAppointments}
            loading={loading}
          />
        </div>

        <div className={`col-chat ${mobileTab === 'chat' ? 'mobile-visible' : 'mobile-hidden'}`}>
          <ChatbotPanel onAppointmentsUpdated={loadAppointments} />
        </div>
      </main>

      <AddAppointmentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        hospitals={hospitals}
        doctors={doctors}
        onCreated={loadAppointments}
      />
    </div>
  );
}
