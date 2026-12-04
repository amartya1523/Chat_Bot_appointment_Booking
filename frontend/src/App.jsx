import React, { useCallback, useEffect, useState } from 'react';
import { Bot, Eye, Hospital, Table2 } from 'lucide-react';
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
import BranchesView from './components/BranchesView.jsx';

const INITIAL_FILTERS = {
  search: '',
  status: 'all',
  hospitalId: 'all',
  bookingFor: 'all',
  date: '',
};

function readInitialView() {
  const hash = window.location.hash.replace('#/', '').trim();
  if (hash === 'assistant' || hash === 'branches' || hash === 'appointments') {
    return hash;
  }
  return 'appointments';
}

export default function App() {
  const [activeView, setActiveView] = useState(readInitialView);
  const [appointments, setAppointments] = useState([]);
  const [counts, setCounts] = useState({ total: 0, confirmed: 0, pending: 0, unconfirmed: 0 });
  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [defaultBranchId, setDefaultBranchId] = useState('');

  const switchView = (view) => {
    setActiveView(view);
    window.location.hash = `#/${view}`;
  };

  useEffect(() => {
    const onHashChange = () => setActiveView(readInitialView());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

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

  const handleBookAtBranch = (hospitalId) => {
    setDefaultBranchId(String(hospitalId));
    setModalOpen(true);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <div className="brand-logo">
            <Eye size={22} />
          </div>
          <div>
            <h1>ASG Eye Hospital</h1>
            <p>Appointment Registry &amp; AI Voice Care Portal</p>
          </div>
        </div>

        <nav className="primary-nav" aria-label="Primary sections">
          <button
            type="button"
            className={`nav-pill ${activeView === 'appointments' ? 'active' : ''}`}
            onClick={() => switchView('appointments')}
          >
            <Table2 size={16} />
            <span>Appointments</span>
          </button>

          <button
            type="button"
            className={`nav-pill ${activeView === 'assistant' ? 'active' : ''}`}
            onClick={() => switchView('assistant')}
          >
            <Bot size={16} />
            <span>AI Voice Assistant</span>
          </button>

          <button
            type="button"
            className={`nav-pill ${activeView === 'branches' ? 'active' : ''}`}
            onClick={() => switchView('branches')}
          >
            <Hospital size={16} />
            <span>Hospitals &amp; Doctors</span>
          </button>
        </nav>
      </header>

      {error && (
        <div className="global-alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      <main className="page-container">
        {activeView === 'appointments' && (
          <AppointmentsTable
            appointments={appointments}
            counts={counts}
            hospitals={hospitals}
            filters={filters}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            onOpenAddModal={() => {
              setDefaultBranchId('');
              setModalOpen(true);
            }}
            onOpenChatbot={() => switchView('assistant')}
            onStatusChange={handleStatusChange}
            onDelete={handleDelete}
            onRefresh={loadAppointments}
            loading={loading}
          />
        )}

        {activeView === 'assistant' && (
          <ChatbotPanel onAppointmentsUpdated={loadAppointments} />
        )}

        {activeView === 'branches' && (
          <BranchesView
            hospitals={hospitals}
            doctors={doctors}
            onBookAtBranch={handleBookAtBranch}
          />
        )}
      </main>

      <AddAppointmentModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        hospitals={hospitals}
        doctors={doctors}
        defaultHospitalId={defaultBranchId}
        onCreated={() => {
          loadAppointments();
          switchView('appointments');
        }}
      />
    </div>
  );
}
