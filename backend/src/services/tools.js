import { query } from '../db/index.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SERVICE_FAQS = {
  lasik: {
    service: 'LASIK & Refractive Surgery',
    summary:
      'LASIK is a quick, bladeless laser vision correction procedure (typically 10-15 minutes for both eyes) that reduces or eliminates dependency on spectacles or contact lenses for myopia, hyperopia, and astigmatism.',
    eligibility:
      'Usually recommended for adults aged 18+ with stable eye power for at least 12 months and healthy corneal thickness, confirmed via a detailed corneal topography screening.',
    recovery: 'Most patients notice clear vision within 24-48 hours and resume routine activities within 2-3 days.',
    next_step: 'We recommend booking a pre-LASIK evaluation with our Refractive Specialist for personalized advice and suitability testing.',
  },
  cataract: {
    service: 'Cataract Surgery (Phaco / Micro-Incision / Femto Laser)',
    summary:
      'Cataract treatment involves safely replacing the eye’s cloudy natural lens with a clear artificial Intraocular Lens (IOL) — including Monofocal, Toric, or Multifocal/EDOF lenses.',
    eligibility:
      'Recommended when blurred vision, glare, or halos interfere with daily activities. The procedure is painless, stitch-less, and usually completed in 15-20 minutes as daycare.',
    recovery: 'Patients return home the same day and experience progressive visual clarity over a few days with prescribed eye drops.',
    next_step: 'We recommend booking a comprehensive Cataract consultation (allow 60-90 minutes including eye dilation) so the doctor can advise the best lens option.',
  },
  retina: {
    service: 'Retina & Diabetic Eye Care',
    summary:
      'Comprehensive evaluation and treatment for diabetic retinopathy, macular degeneration, retinal detachment, and floaters using OCT imaging and laser/injection therapies.',
    next_step: 'Please book an appointment with our Retina specialist and bring any previous diabetes or eye reports.',
  },
  glaucoma: {
    service: 'Glaucoma Screening & Management',
    summary:
      'Early detection and long-term intraocular pressure management through optic nerve OCT, visual field testing, medications, or minimally invasive procedures.',
    next_step: 'We recommend scheduling a dilated eye evaluation with our Glaucoma specialist.',
  },
};

export const TOOLS_SCHEMA = [
  {
    type: 'function',
    function: {
      name: 'find_nearest_hospital',
      description:
        'Find the nearest ASG Eye Hospital branch based on the user city or area, and return its name, address, timings, consultation fee, and available doctors.',
      parameters: {
        type: 'object',
        properties: {
          city_or_area: {
            type: 'string',
            description: 'City or neighborhood/area mentioned by the user (e.g., Delhi, South Extension, Indiranagar, Mumbai, Jaipur, Kolkata, Hyderabad).',
          },
        },
        required: ['city_or_area'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_doctor_availability',
      description:
        'Check a doctor availability roster at ASG Eye Hospital. If unavailable on the requested date, returns next available date and an alternative doctor from the same department.',
      parameters: {
        type: 'object',
        properties: {
          doctor_name: {
            type: 'string',
            description: 'Name or partial name of the doctor (e.g., Rajesh Sharma, Priya Nair).',
          },
          preferred_date: {
            type: ['string', 'null'],
            description: 'Optional preferred date in YYYY-MM-DD format or weekday name.',
          },
          hospital_id: {
            type: ['integer', 'null'],
            description: 'Optional hospital branch ID to narrow the search.',
          },
        },
        required: ['doctor_name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_consultation_fees',
      description: 'Get estimated consultation charges/fees for a hospital branch or doctor.',
      parameters: {
        type: 'object',
        properties: {
          hospital_id: {
            type: ['integer', 'null'],
            description: 'Optional hospital ID.',
          },
          city_or_area: {
            type: ['string', 'null'],
            description: 'Optional city or area name if hospital_id is unknown.',
          },
          doctor_name: {
            type: ['string', 'null'],
            description: 'Optional doctor name.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_service_faq',
      description: 'Get FAQ details for eye care services such as LASIK, Cataract, Retina, or Glaucoma.',
      parameters: {
        type: 'object',
        properties: {
          service_name: {
            type: 'string',
            description: 'Service name, e.g., lasik, cataract, retina, glaucoma.',
          },
        },
        required: ['service_name'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_facility_details_sms',
      description: 'Send nearest hospital address and timings to the patient mobile number.',
      parameters: {
        type: 'object',
        properties: {
          hospital_id: { type: 'integer' },
          phone: { type: 'string' },
        },
        required: ['hospital_id', 'phone'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_appointment',
      description:
        'Create an appointment in PostgreSQL. Only use status="confirmed" after the patient confirms the summary details; use status="pending" or "unconfirmed" for provisional holds.',
      parameters: {
        type: 'object',
        properties: {
          patient_name: { type: 'string' },
          booking_for: { type: ['string', 'null'], enum: ['self', 'family', null] },
          phone: { type: 'string' },
          dob: { type: ['string', 'null'], description: 'Date of birth in YYYY-MM-DD format if provided.' },
          gender: { type: ['string', 'null'], enum: ['Male', 'Female', 'Other', null] },
          hospital_id: { type: 'integer' },
          doctor_id: { type: ['integer', 'null'] },
          appointment_date: { type: 'string', description: 'YYYY-MM-DD format.' },
          appointment_time: { type: 'string', description: 'e.g. 10:30 AM' },
          status: { type: ['string', 'null'], enum: ['confirmed', 'pending', 'unconfirmed', null] },
          service_type: { type: ['string', 'null'] },
          notes: { type: ['string', 'null'] },
        },
        required: ['patient_name', 'phone', 'hospital_id', 'appointment_date', 'appointment_time'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'transfer_to_agent',
      description:
        'Transfer or escalate to a human hospital coordinator when no doctor availability matches or the user requests direct coordination.',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string' },
          patient_name: { type: ['string', 'null'] },
          phone: { type: ['string', 'null'] },
          hospital_id: { type: ['integer', 'null'] },
        },
        required: ['reason'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_patient_appointments',
      description: 'Look up existing appointments by phone number or patient name.',
      parameters: {
        type: 'object',
        properties: {
          search: { type: 'string', description: 'Patient name, phone, or booking code.' },
        },
        required: ['search'],
      },
    },
  },
];

function parseDateSafe(input) {
  if (!input) return null;
  const isoMatch = String(input).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const dt = new Date(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T00:00:00`);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(input);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function findNextAvailableDate(availableDays, fromDate = new Date()) {
  const start = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  for (let offset = 1; offset <= 21; offset += 1) {
    const candidate = new Date(start);
    candidate.setDate(start.getDate() + offset);
    const dayName = WEEKDAYS[candidate.getDay()];
    if (availableDays.includes(dayName)) {
      return {
        date: formatDateISO(candidate),
        day: dayName,
      };
    }
  }
  return null;
}

async function mergeSessionMemory(sessionId, patch) {
  if (!sessionId || !patch || Object.keys(patch).length === 0) return;
  await query(
    `UPDATE conversation_sessions
     SET memory_json = COALESCE(memory_json, '{}'::jsonb) || $2::jsonb,
         patient_name = COALESCE($3, patient_name),
         registered_phone = COALESCE($4, registered_phone),
         city_area = COALESCE($5, city_area),
         selected_hospital_id = COALESCE($6, selected_hospital_id),
         selected_doctor_id = COALESCE($7, selected_doctor_id),
         updated_at = NOW()
     WHERE id = $1`,
    [
      sessionId,
      JSON.stringify(patch),
      patch.patient_name || null,
      patch.phone || null,
      patch.city_area || null,
      patch.hospital_id || null,
      patch.doctor_id || null,
    ]
  );
}

export async function executeTool(name, args = {}, context = {}) {
  const { sessionId } = context;

  switch (name) {
    case 'find_nearest_hospital': {
      const term = String(args.city_or_area || '').trim();
      const tokens = term
        .toLowerCase()
        .split(/[\s,.-]+/)
        .filter((t) => t.length >= 2 && !['city', 'area', 'near', 'road', 'sector'].includes(t));

      const searchPattern = `%${term}%`;
      let { rows } = await query(
        `SELECT * FROM hospitals
         WHERE city ILIKE $1 OR area ILIKE $1 OR name ILIKE $1 OR address ILIKE $1
         ORDER BY (city ILIKE $1) DESC, id ASC
         LIMIT 3`,
        [searchPattern]
      );

      if (rows.length === 0 && tokens.length > 0) {
        const tokenPatterns = tokens.map((t) => `%${t}%`);
        const tokenRes = await query(
          `SELECT * FROM hospitals
           WHERE city ILIKE ANY($1) OR area ILIKE ANY($1) OR name ILIKE ANY($1) OR address ILIKE ANY($1)
           ORDER BY (city ILIKE ANY($1)) DESC, id ASC
           LIMIT 3`,
          [tokenPatterns]
        );
        rows = tokenRes.rows;
      }

      if (rows.length === 0) {
        const citiesRes = await query('SELECT DISTINCT city, name FROM hospitals ORDER BY city ASC');
        await mergeSessionMemory(sessionId, { city_area: term });
        return {
          result: {
            found: false,
            matched_area: false,
            requested_city_or_area: term,
            nearest_hospital: null,
            available_cities: citiesRes.rows.map((r) => r.city),
            message: `No ASG Eye Hospital branch matched "${term}" in our current directory. Do NOT substitute another city such as Delhi. Inform the user politely and share our listed cities (${citiesRes.rows.map((r) => r.city).join(', ')}) or offer to connect them with a patient care coordinator.`,
            suggest_agent_transfer: true,
          },
        };
      }

      const primary = rows[0];
      const doctorsRes = await query(
        'SELECT id, name, specialty, available_days, time_slot, consultation_fee FROM doctors WHERE hospital_id = $1 AND is_active = TRUE ORDER BY id ASC',
        [primary.id]
      );

      await mergeSessionMemory(sessionId, {
        city_area: term,
        hospital_id: primary.id,
        hospital_name: primary.name,
        hospital_address: primary.address,
        hospital_timings: primary.timings,
      });

      return {
        result: {
          found: true,
          matched_area: true,
          nearest_hospital: primary,
          available_doctors: doctorsRes.rows,
          other_branches: rows.slice(1),
        },
      };
    }

    case 'check_doctor_availability': {
      const rawName = String(args.doctor_name || '')
        .replace(/^dr\.?\s*/i, '')
        .trim();
      const params = [`%${rawName}%`];
      let sql = `
        SELECT d.*, h.name AS hospital_name, h.city AS hospital_city, h.address AS hospital_address
        FROM doctors d
        JOIN hospitals h ON h.id = d.hospital_id
        WHERE d.is_active = TRUE AND d.name ILIKE $1
      `;
      if (args.hospital_id) {
        params.push(Number(args.hospital_id));
        sql += ` AND d.hospital_id = $${params.length}`;
      }
      sql += ' ORDER BY d.id ASC LIMIT 3';

      const { rows } = await query(sql, params);

      if (rows.length === 0) {
        const allDocs = await query(
          `SELECT d.id, d.name, d.specialty, d.available_days, d.time_slot, h.id AS hospital_id, h.name AS hospital_name
           FROM doctors d JOIN hospitals h ON h.id = d.hospital_id WHERE d.is_active = TRUE ORDER BY d.id ASC`
        );
        return {
          result: {
            found: false,
            message: `No doctor matching "${args.doctor_name}" was found in the active roster.`,
            suggest_agent_transfer: true,
            available_doctors_sample: allDocs.rows.slice(0, 6),
          },
        };
      }

      const doctor = rows[0];
      await mergeSessionMemory(sessionId, {
        doctor_id: doctor.id,
        doctor_name: doctor.name,
        hospital_id: doctor.hospital_id,
        hospital_name: doctor.hospital_name,
      });

      let isAvailableOnPreferred = true;
      let preferredWeekday = null;
      let nextAvailable = findNextAvailableDate(doctor.available_days, new Date());
      let alternativeDoctor = null;

      if (args.preferred_date) {
        const prefLower = String(args.preferred_date).trim().toLowerCase();
        const weekdayMatch = WEEKDAYS.find((w) => prefLower.startsWith(w.toLowerCase()));
        if (weekdayMatch) {
          preferredWeekday = weekdayMatch;
        } else {
          const parsed = parseDateSafe(args.preferred_date);
          if (parsed) {
            preferredWeekday = WEEKDAYS[parsed.getDay()];
          }
        }

        if (preferredWeekday && !doctor.available_days.includes(preferredWeekday)) {
          isAvailableOnPreferred = false;
          const baseDate = parseDateSafe(args.preferred_date) || new Date();
          nextAvailable = findNextAvailableDate(doctor.available_days, baseDate);

          const altRes = await query(
            `SELECT d.*, h.name AS hospital_name
             FROM doctors d
             JOIN hospitals h ON h.id = d.hospital_id
             WHERE d.is_active = TRUE
               AND d.specialty = $1
               AND d.id <> $2
             ORDER BY (d.hospital_id = $3) DESC, d.id ASC
             LIMIT 3`,
            [doctor.specialty, doctor.id, doctor.hospital_id]
          );

          for (const alt of altRes.rows) {
            if (!preferredWeekday || alt.available_days.includes(preferredWeekday)) {
              const altNext = findNextAvailableDate(alt.available_days, new Date());
              alternativeDoctor = {
                ...alt,
                next_available_date: preferredWeekday && alt.available_days.includes(preferredWeekday)
                  ? args.preferred_date
                  : altNext?.date,
              };
              break;
            }
          }
          if (!alternativeDoctor && altRes.rows.length > 0) {
            const alt = altRes.rows[0];
            const altNext = findNextAvailableDate(alt.available_days, new Date());
            alternativeDoctor = {
              ...alt,
              next_available_date: altNext?.date,
            };
          }
        }
      }

      return {
        result: {
          found: true,
          doctor,
          requested_date: args.preferred_date || null,
          requested_weekday: preferredWeekday,
          is_available_on_requested_date: isAvailableOnPreferred,
          next_available: nextAvailable,
          alternative_doctor: alternativeDoctor,
        },
      };
    }

    case 'get_consultation_fees': {
      let hospital = null;
      if (args.hospital_id) {
        const res = await query('SELECT * FROM hospitals WHERE id = $1', [Number(args.hospital_id)]);
        hospital = res.rows[0] || null;
      } else if (args.city_or_area) {
        const res = await query(
          'SELECT * FROM hospitals WHERE city ILIKE $1 OR area ILIKE $1 OR name ILIKE $1 LIMIT 1',
          [`%${args.city_or_area}%`]
        );
        hospital = res.rows[0] || null;
      }

      let doctor = null;
      if (args.doctor_name) {
        const cleanDoc = String(args.doctor_name).replace(/^dr\.?\s*/i, '').trim();
        const res = await query('SELECT * FROM doctors WHERE name ILIKE $1 LIMIT 1', [`%${cleanDoc}%`]);
        doctor = res.rows[0] || null;
      }

      const fee = doctor?.consultation_fee || hospital?.consultation_fee || 600;
      return {
        result: {
          estimated_consultation_fee_inr: fee,
          formatted_fee: `Rs. ${fee}`,
          hospital_name: hospital?.name || 'ASG Eye Hospital',
          doctor_name: doctor?.name || null,
          policy_note:
            'This covers the initial consultation. Any diagnostics, investigations or procedures would be charged separately based on the treating doctor recommendation.',
        },
      };
    }

    case 'get_service_faq': {
      const key = String(args.service_name || '').toLowerCase();
      if (key.includes('lasik') || key.includes('refractive') || key.includes('specs')) {
        return { result: SERVICE_FAQS.lasik };
      }
      if (key.includes('cataract') || key.includes('lens') || key.includes('motiyabind')) {
        return { result: SERVICE_FAQS.cataract };
      }
      if (key.includes('retina') || key.includes('diabet')) {
        return { result: SERVICE_FAQS.retina };
      }
      if (key.includes('glaucoma') || key.includes('pressure')) {
        return { result: SERVICE_FAQS.glaucoma };
      }
      return {
        result: {
          service: 'ASG Eye Hospital Comprehensive Eye Care',
          available_specialties: Object.values(SERVICE_FAQS).map((f) => f.service),
          next_step: 'We offer Cataract, LASIK, Retina, Glaucoma, and General Ophthalmology. Would you like to book a consultation?',
        },
      };
    }

    case 'send_facility_details_sms': {
      const { rows } = await query('SELECT name, address, timings, phone FROM hospitals WHERE id = $1', [
        Number(args.hospital_id),
      ]);
      const hospital = rows[0];
      await mergeSessionMemory(sessionId, {
        phone: args.phone,
        sms_sent_to: args.phone,
      });
      return {
        result: {
          sent: true,
          phone: args.phone,
          hospital,
          message: hospital
            ? `Facility details for ${hospital.name} queued for SMS delivery to ${args.phone}.`
            : `Facility details queued for ${args.phone}.`,
        },
      };
    }

    case 'book_appointment': {
      const bookingCode = `ASG-${Math.floor(1000 + Math.random() * 9000)}`;
      const parsedDate = parseDateSafe(args.appointment_date) || new Date(Date.now() + 86400000);
      const apptDate = formatDateISO(parsedDate);
      const parsedDob = parseDateSafe(args.dob);
      const dobIso = parsedDob ? formatDateISO(parsedDob) : null;

      const genderNorm = ['Male', 'Female', 'Other'].includes(args.gender) ? args.gender : null;
      const bookingForNorm = args.booking_for === 'family' ? 'family' : 'self';
      const statusNorm = ['confirmed', 'pending', 'unconfirmed'].includes(args.status)
        ? args.status
        : 'confirmed';

      let hospitalId = args.hospital_id ? Number(args.hospital_id) : null;
      let doctorId = args.doctor_id ? Number(args.doctor_id) : null;

      if (!hospitalId && doctorId) {
        const dRes = await query('SELECT hospital_id FROM doctors WHERE id = $1', [doctorId]);
        hospitalId = dRes.rows[0]?.hospital_id || 1;
      }
      if (!hospitalId) {
        hospitalId = 1;
      }

      if (!doctorId) {
        const dRes = await query(
          'SELECT id FROM doctors WHERE hospital_id = $1 AND is_active = TRUE ORDER BY id ASC LIMIT 1',
          [hospitalId]
        );
        doctorId = dRes.rows[0]?.id || null;
      }

      // If this session already created a pending/unconfirmed booking for the same patient & date, update it instead of duplicating
      let appointmentId = null;
      if (sessionId) {
        const sessRes = await query('SELECT memory_json FROM conversation_sessions WHERE id = $1', [sessionId]);
        const lastCode = sessRes.rows[0]?.memory_json?.last_booking_code;
        if (lastCode && statusNorm === 'confirmed') {
          const existingRes = await query(
            `SELECT id FROM appointments
             WHERE booking_code = $1 AND status IN ('pending', 'unconfirmed')`,
            [lastCode]
          );
          if (existingRes.rows.length > 0) {
            appointmentId = existingRes.rows[0].id;
            await query(
              `UPDATE appointments
               SET patient_name = $1, booking_for = $2, phone = $3, dob = $4, gender = $5,
                   hospital_id = $6, doctor_id = $7, appointment_date = $8, appointment_time = $9,
                   status = $10, service_type = $11, notes = $12, updated_at = NOW()
               WHERE id = $13`,
              [
                String(args.patient_name).trim(),
                bookingForNorm,
                String(args.phone).trim(),
                dobIso,
                genderNorm,
                hospitalId,
                doctorId,
                apptDate,
                String(args.appointment_time || '10:30 AM').trim(),
                statusNorm,
                String(args.service_type || 'General Eye Consultation').trim(),
                args.notes ? String(args.notes).trim() : 'Confirmed via ASG AI Assistant',
                appointmentId,
              ]
            );
          }
        }
      }

      if (!appointmentId) {
        const insertRes = await query(
          `INSERT INTO appointments
            (booking_code, patient_name, booking_for, phone, dob, gender, hospital_id, doctor_id, appointment_date, appointment_time, status, service_type, notes, source)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'chatbot')
           RETURNING id`,
          [
            bookingCode,
            String(args.patient_name).trim(),
            bookingForNorm,
            String(args.phone).trim(),
            dobIso,
            genderNorm,
            hospitalId,
            doctorId,
            apptDate,
            String(args.appointment_time || '10:30 AM').trim(),
            statusNorm,
            String(args.service_type || 'General Eye Consultation').trim(),
            args.notes ? String(args.notes).trim() : 'Booked via ASG AI Assistant',
          ]
        );
        appointmentId = insertRes.rows[0].id;
      }

      const fullRes = await query(
        `SELECT a.*, h.name AS hospital_name, h.address AS hospital_address, d.name AS doctor_name, d.specialty
         FROM appointments a
         LEFT JOIN hospitals h ON h.id = a.hospital_id
         LEFT JOIN doctors d ON d.id = a.doctor_id
         WHERE a.id = $1`,
        [appointmentId]
      );

      const appt = fullRes.rows[0];
      await mergeSessionMemory(sessionId, {
        patient_name: appt.patient_name,
        phone: appt.phone,
        booking_for: appt.booking_for,
        dob: dobIso,
        gender: genderNorm,
        hospital_id: appt.hospital_id,
        hospital_name: appt.hospital_name,
        doctor_id: appt.doctor_id,
        doctor_name: appt.doctor_name,
        last_booking_code: appt.booking_code,
        last_booking_status: appt.status,
      });

      return {
        appointmentChanged: true,
        result: {
          booked: true,
          appointment: appt,
        },
      };
    }

    case 'transfer_to_agent': {
      const { rows } = await query(
        `INSERT INTO agent_transfers (session_id, patient_name, phone, hospital_id, reason)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          sessionId || null,
          args.patient_name || null,
          args.phone || null,
          args.hospital_id ? Number(args.hospital_id) : null,
          String(args.reason || 'Doctor availability coordination'),
        ]
      );
      return {
        result: {
          transferred: true,
          ticket_id: `TR-${rows[0].id}`,
          message: 'A patient care coordinator has been notified and will coordinate directly with the center.',
        },
      };
    }

    case 'list_patient_appointments': {
      const term = `%${String(args.search || '').trim()}%`;
      const { rows } = await query(
        `SELECT a.id, a.booking_code, a.patient_name, a.phone, a.appointment_date, a.appointment_time, a.status, a.service_type,
                h.name AS hospital_name, d.name AS doctor_name
         FROM appointments a
         LEFT JOIN hospitals h ON h.id = a.hospital_id
         LEFT JOIN doctors d ON d.id = a.doctor_id
         WHERE a.patient_name ILIKE $1 OR a.phone ILIKE $1 OR a.booking_code ILIKE $1
         ORDER BY a.created_at DESC
         LIMIT 5`,
        [term]
      );
      return {
        result: {
          count: rows.length,
          appointments: rows,
        },
      };
    }

    default:
      return { result: { error: `Unknown tool: ${name}` } };
  }
}
