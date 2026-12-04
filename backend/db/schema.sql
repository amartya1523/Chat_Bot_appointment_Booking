-- ASG Eye Hospital Appointment Booking Schema

CREATE TABLE IF NOT EXISTS hospitals (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  city VARCHAR(80) NOT NULL,
  area VARCHAR(120) NOT NULL,
  address TEXT NOT NULL,
  timings VARCHAR(100) NOT NULL,
  consultation_fee INTEGER NOT NULL DEFAULT 500,
  phone VARCHAR(30) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS doctors (
  id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  specialty VARCHAR(120) NOT NULL,
  available_days TEXT[] NOT NULL,
  time_slot VARCHAR(80) NOT NULL,
  consultation_fee INTEGER NOT NULL DEFAULT 600,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  booking_code VARCHAR(24) UNIQUE NOT NULL,
  patient_name VARCHAR(120) NOT NULL,
  booking_for VARCHAR(20) NOT NULL DEFAULT 'self' CHECK (booking_for IN ('self', 'family')),
  phone VARCHAR(30) NOT NULL,
  dob DATE,
  gender VARCHAR(16) CHECK (gender IN ('Male', 'Female', 'Other')),
  hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL,
  doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
  appointment_date DATE NOT NULL,
  appointment_time VARCHAR(30) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('confirmed', 'pending', 'unconfirmed', 'cancelled')),
  service_type VARCHAR(100) NOT NULL DEFAULT 'General Eye Consultation',
  notes TEXT,
  source VARCHAR(20) NOT NULL DEFAULT 'chatbot' CHECK (source IN ('chatbot', 'manual')),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_sessions (
  id VARCHAR(64) PRIMARY KEY,
  patient_name VARCHAR(120),
  registered_phone VARCHAR(30),
  city_area VARCHAR(120),
  selected_hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL,
  selected_doctor_id INTEGER REFERENCES doctors(id) ON DELETE SET NULL,
  memory_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_messages (
  id SERIAL PRIMARY KEY,
  session_id VARCHAR(64) NOT NULL REFERENCES conversation_sessions(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant', 'tool')),
  content TEXT NOT NULL,
  tool_calls JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agent_transfers (
  id SERIAL PRIMARY KEY,
  session_id VARCHAR(64),
  patient_name VARCHAR(120),
  phone VARCHAR(30),
  hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'queued',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_hospital ON appointments(hospital_id);
CREATE INDEX IF NOT EXISTS idx_messages_session ON conversation_messages(session_id, created_at);
