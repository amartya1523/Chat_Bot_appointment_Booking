# ASG Eye Hospital — AI Appointment Booking Chatbot & Portal

A full-stack appointment booking portal and conversational AI voice/text assistant for **ASG Eye Hospital**, built with separate `frontend/` and `backend/` folders using **React, Node.js, Express, PostgreSQL, Groq LLM (tool calling + Whisper STT), and ElevenLabs TTS**.

## Project Structure

```text
├── backend/                  # Node.js + Express + PostgreSQL API
│   ├── db/
│   │   ├── schema.sql        # Tables: hospitals, doctors, appointments, sessions, messages, agent_transfers
│   │   └── seed.sql          # ASG branches, doctors roster, and sample appointments
│   ├── src/
│   │   ├── db/               # PostgreSQL pool & auto-initialization
│   │   ├── routes/           # /api/appointments, /api/hospitals, /api/doctors, /api/chat, /api/speech
│   │   └── services/         # Groq LLM orchestration, conversation memory, and tool calling
│   └── .env.example
└── frontend/                 # React + Vite SPA
    └── src/
        ├── components/
        │   ├── AppointmentsTable.jsx     # Live appointment table, KPI cards, and multi-filters
        │   ├── AddAppointmentModal.jsx   # Manual appointment entry form
        │   └── ChatbotPanel.jsx          # Voice (STT/TTS) + text AI assistant with memory & tool badges
        └── api.js
```

## Features

- **ASG Eye Hospital Clinical Conversation Flows**:
  - Nearest hospital branch lookup by city/area with address, timings, and SMS facility details trigger
  - Doctor availability roster check (with next available date + same-department alternative doctor or coordinator transfer)
  - Consultation fee & charges enquiry
  - LASIK, Cataract, Retina, and Glaucoma service FAQs
  - Multi-turn appointment booking flow (Self/Family, phone number, Patient Name, DOB, Gender, confirmation summary, photo ID & 60–90 min dilation guidance, and branded wrap-up)
- **LLM Tool Calling & Persistent Memory**: Powered by Groq (`openai/gpt-oss-120b`) with conversation history and structured slot memory saved in PostgreSQL.
- **Speech-to-Text & Text-to-Speech**:
  - **TTS**: ElevenLabs API (`POST /api/speech/tts`) with automatic browser `speechSynthesis` fallback.
  - **STT**: Browser Web Speech API (`SpeechRecognition`) with Groq Whisper (`POST /api/speech/stt`) fallback.
- **Single-Page Appointment Table & Filters**:
  - Real-time table showing booking code, source (`AI Bot` / `Manual`), patient details, hospital/doctor, schedule, and status (`Confirmed`, `Pending`, `Unconfirmed`, `Cancelled`).
  - Filter by search term, status, hospital branch, self/family, and appointment date.
  - Add new appointments manually or update status inline.

## Setup & Running Locally

### 1. PostgreSQL Database
Create the database and initialize the schema:
```bash
createdb asg_appointments
psql -d asg_appointments -f backend/db/schema.sql
psql -d asg_appointments -f backend/db/seed.sql
```

### 2. Backend (`backend/`)
```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, GROQ_API_KEY, and ELEVENLABS_API_KEY in backend/.env
npm install
npm run dev
```
Backend runs on `http://localhost:5001`.

### 3. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.
