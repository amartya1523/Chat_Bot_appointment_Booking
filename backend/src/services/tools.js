import { query } from '../db/index.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const TOOLS_SCHEMA = [
  {
    type: 'function',
    function: {
      name: 'find_doctors_and_clinics',
      description:
        'Find available doctors and clinics/hospitals in a given city or area, optionally filtered by medical specialty (e.g. General Physician, Cardiologist, Dermatologist, Orthopedic, Pediatrician, Ophthalmologist, ENT, Dentist, Gynecologist). Always call this whenever the user mentions a city, area, or specialty.',
      parameters: {
        type: 'object',
        properties: {
          city_or_area: {
            type: 'string',
            description: 'City or neighborhood mentioned by the user (e.g., Bhopal, MP Nagar, New Delhi, Mumbai, Bengaluru, Indore, Jaipur).',
          },
          specialty: {
            type: ['string', 'null'],
            description: 'Optional medical specialty filter (e.g., Cardiologist, Dermatologist, General Physician, Orthopedic, Pediatrician).',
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
        'Check a specific doctor schedule and availability. If unavailable on the requested date, returns next available date and an alternative doctor in the same specialty.',
      parameters: {
        type: 'object',
        properties: {
          doctor_name: {
            type: 'string',
            description: 'Doctor name or partial name (e.g., Alok Dubey, Nidhi Saxena, Rajesh Sharma).',
          },
          preferred_date: {
            type: ['string', 'null'],
            description: 'Optional preferred date (YYYY-MM-DD) or weekday.',
          },
          hospital_id: {
            type: ['integer', 'null'],
            description: 'Optional clinic/hospital ID.',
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
      description: 'Get consultation fee for a clinic, city, or doctor.',
      parameters: {
        type: 'object',
        properties: {
          hospital_id: { type: ['integer', 'null'] },
          city_or_area: { type: ['string', 'null'] },
          doctor_name: { type: ['string', 'null'] },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_appointment',
      description:
        'Save a doctor appointment in PostgreSQL. Use status="confirmed" after the patient confirms the booking summary, or status="pending"/"unconfirmed" if requested as a tentative hold.',
      parameters: {
        type: 'object',
        properties: {
          patient_name: { type: 'string' },
          booking_for: { type: ['string', 'null'], enum: ['self', 'family', null] },
          phone: { type: 'string' },
          dob: { type: ['string', 'null'], description: 'YYYY-MM-DD if provided.' },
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
      description: 'Log a coordinator callback request when no matching city or doctor slot is available.',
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
      description: 'Look up existing appointments by patient name, phone number, or booking code.',
      parameters: {
        type: 'object',
        properties: {
          search: { type: 'string' },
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
      return { date: formatDateISO(candidate), day: dayName };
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
    case 'find_doctors_and_clinics': {
      const term = String(args.city_or_area || '').trim();
      const specialty = args.specialty ? String(args.specialty).trim() : '';
      const tokens = term
        .toLowerCase()
        .split(/[\s,.-]+/)
        .filter((t) => t.length >= 2 && !['city', 'area', 'near', 'road', 'sector', 'in'].includes(t));

      const searchPattern = `%${term}%`;
      let { rows: hospitals } = await query(
        `SELECT * FROM hospitals
         WHERE city ILIKE $1 OR area ILIKE $1 OR name ILIKE $1 OR address ILIKE $1
         ORDER BY (city ILIKE $1) DESC, id ASC
         LIMIT 5`,
        [searchPattern]
      );

      if (hospitals.length === 0 && tokens.length > 0) {
        const tokenPatterns = tokens.map((t) => `%${t}%`);
        const tokenRes = await query(
          `SELECT * FROM hospitals
           WHERE city ILIKE ANY($1) OR area ILIKE ANY($1) OR name ILIKE ANY($1) OR address ILIKE ANY($1)
           ORDER BY (city ILIKE ANY($1)) DESC, id ASC
           LIMIT 5`,
          [tokenPatterns]
        );
        hospitals = tokenRes.rows;
      }

      if (hospitals.length === 0) {
        const citiesRes = await query('SELECT DISTINCT city FROM hospitals ORDER BY city ASC');
        await mergeSessionMemory(sessionId, {
          city_area: term,
          hospital_id: null,
          hospital_name: null,
          doctor_id: null,
          doctor_name: null,
        });
        return {
          result: {
            found: false,
            requested_city_or_area: term,
            available_cities: citiesRes.rows.map((r) => r.city),
            message: `No clinics or doctors matched "${term}". Never substitute another city. Share the available cities (${citiesRes.rows.map((r) => r.city).join(', ')}) or offer a coordinator callback.`,
          },
        };
      }

      const hospitalIds = hospitals.map((h) => h.id);
      const docParams = [hospitalIds];
      let docSql = `
        SELECT d.id, d.name, d.specialty, d.available_days, d.time_slot, d.consultation_fee,
               d.hospital_id, h.name AS clinic_name, h.city, h.address, h.timings
        FROM doctors d
        JOIN hospitals h ON h.id = d.hospital_id
        WHERE d.is_active = TRUE AND d.hospital_id = ANY($1)
      `;
      if (specialty) {
        docParams.push(`%${specialty}%`);
        docSql += ` AND d.specialty ILIKE $${docParams.length}`;
      }
      docSql += ' ORDER BY d.id ASC';

      let docsRes = await query(docSql, docParams);
      let specialtyMatched = true;

      if (docsRes.rows.length === 0 && specialty) {
        specialtyMatched = false;
        docsRes = await query(
          `SELECT d.id, d.name, d.specialty, d.available_days, d.time_slot, d.consultation_fee,
                  d.hospital_id, h.name AS clinic_name, h.city, h.address, h.timings
           FROM doctors d
           JOIN hospitals h ON h.id = d.hospital_id
           WHERE d.is_active = TRUE AND d.hospital_id = ANY($1)
           ORDER BY d.id ASC`,
          [hospitalIds]
        );
      }

      const primaryHospital = hospitals[0];
      const primaryDoctor = docsRes.rows[0] || null;

      await mergeSessionMemory(sessionId, {
        city_area: primaryHospital.city,
        hospital_id: primaryHospital.id,
        hospital_name: primaryHospital.name,
        doctor_id: primaryDoctor?.id || null,
        doctor_name: primaryDoctor?.name || null,
      });

      return {
        result: {
          found: true,
          city: primaryHospital.city,
          specialty_requested: specialty || null,
          specialty_matched: specialtyMatched,
          clinics: hospitals.map((h) => ({
            id: h.id,
            name: h.name,
            city: h.city,
            address: h.address,
            timings: h.timings,
            consultation_fee: h.consultation_fee,
          })),
          doctors: docsRes.rows,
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
        return {
          result: {
            found: false,
            message: `No doctor matching "${args.doctor_name}" was found.`,
            suggest_agent_transfer: true,
          },
        };
      }

      const doctor = rows[0];
      await mergeSessionMemory(sessionId, {
        city_area: doctor.hospital_city,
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
          if (parsed) preferredWeekday = WEEKDAYS[parsed.getDay()];
        }

        if (preferredWeekday && !doctor.available_days.includes(preferredWeekday)) {
          isAvailableOnPreferred = false;
          const baseDate = parseDateSafe(args.preferred_date) || new Date();
          nextAvailable = findNextAvailableDate(doctor.available_days, baseDate);

          const altRes = await query(
            `SELECT d.*, h.name AS hospital_name, h.city AS hospital_city
             FROM doctors d
             JOIN hospitals h ON h.id = d.hospital_id
             WHERE d.is_active = TRUE
               AND d.specialty = $1
               AND d.id <> $2
             ORDER BY (d.hospital_id = $3) DESC, (h.city = $4) DESC, d.id ASC
             LIMIT 3`,
            [doctor.specialty, doctor.id, doctor.hospital_id, doctor.hospital_city]
          );

          if (altRes.rows.length > 0) {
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

      const fee = doctor?.consultation_fee || hospital?.consultation_fee || 500;
      return {
        result: {
          estimated_consultation_fee_inr: fee,
          formatted_fee: `Rs. ${fee}`,
          clinic_name: hospital?.name || null,
          doctor_name: doctor?.name || null,
          note: 'Covers the initial consultation; any lab tests or procedures are billed separately if advised by the doctor.',
        },
      };
    }

    case 'book_appointment': {
      const bookingCode = `DOC-${Math.floor(1000 + Math.random() * 9000)}`;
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
      if (!hospitalId) hospitalId = 1;

      if (!doctorId) {
        const dRes = await query(
          'SELECT id FROM doctors WHERE hospital_id = $1 AND is_active = TRUE ORDER BY id ASC LIMIT 1',
          [hospitalId]
        );
        doctorId = dRes.rows[0]?.id || null;
      }

      let appointmentId = null;
      if (sessionId) {
        const sessRes = await query('SELECT memory_json FROM conversation_sessions WHERE id = $1', [sessionId]);
        const lastCode = sessRes.rows[0]?.memory_json?.last_booking_code;
        if (lastCode && statusNorm === 'confirmed') {
          const existingRes = await query(
            `SELECT id FROM appointments WHERE booking_code = $1 AND status IN ('pending', 'unconfirmed')`,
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
                String(args.service_type || 'Doctor Consultation').trim(),
                args.notes ? String(args.notes).trim() : 'Confirmed via AI Assistant',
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
            String(args.service_type || 'Doctor Consultation').trim(),
            args.notes ? String(args.notes).trim() : 'Booked via AI Assistant',
          ]
        );
        appointmentId = insertRes.rows[0].id;
      }

      const fullRes = await query(
        `SELECT a.*, h.name AS hospital_name, h.city AS hospital_city, h.address AS hospital_address, d.name AS doctor_name, d.specialty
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
          String(args.reason || 'Doctor slot coordination'),
        ]
      );
      return {
        result: {
          transferred: true,
          ticket_id: `TR-${rows[0].id}`,
          message: 'A care coordinator has been notified to assist with your booking.',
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
