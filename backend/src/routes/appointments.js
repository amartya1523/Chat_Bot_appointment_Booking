import { Router } from 'express';
import { query } from '../db/index.js';

const router = Router();

router.get('/hospitals', async (_req, res) => {
  try {
    const { rows } = await query('SELECT * FROM hospitals ORDER BY id ASC');
    res.json({ hospitals: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/doctors', async (req, res) => {
  try {
    const { hospitalId } = req.query;
    let sql = `
      SELECT d.*, h.name AS hospital_name
      FROM doctors d
      JOIN hospitals h ON h.id = d.hospital_id
      WHERE d.is_active = TRUE
    `;
    const params = [];
    if (hospitalId) {
      params.push(Number(hospitalId));
      sql += ` AND d.hospital_id = $${params.length}`;
    }
    sql += ' ORDER BY d.id ASC';
    const { rows } = await query(sql, params);
    res.json({ doctors: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/appointments', async (req, res) => {
  try {
    const { status, hospitalId, search, date, bookingFor } = req.query;

    const conditions = [];
    const params = [];

    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }
    if (hospitalId && hospitalId !== 'all') {
      params.push(Number(hospitalId));
      conditions.push(`a.hospital_id = $${params.length}`);
    }
    if (bookingFor && bookingFor !== 'all') {
      params.push(bookingFor);
      conditions.push(`a.booking_for = $${params.length}`);
    }
    if (date) {
      params.push(date);
      conditions.push(`a.appointment_date = $${params.length}`);
    }
    if (search && String(search).trim() !== '') {
      params.push(`%${String(search).trim()}%`);
      const idx = params.length;
      conditions.push(
        `(a.patient_name ILIKE $${idx} OR a.phone ILIKE $${idx} OR a.booking_code ILIKE $${idx} OR a.service_type ILIKE $${idx} OR d.name ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const listSql = `
      SELECT a.*, h.name AS hospital_name, h.city AS hospital_city,
             d.name AS doctor_name, d.specialty AS doctor_specialty
      FROM appointments a
      LEFT JOIN hospitals h ON h.id = a.hospital_id
      LEFT JOIN doctors d ON d.id = a.doctor_id
      ${whereClause}
      ORDER BY a.created_at DESC, a.id DESC
    `;

    const countsSql = `
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
        COUNT(*) FILTER (WHERE status = 'unconfirmed')::int AS unconfirmed,
        COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
      FROM appointments
    `;

    const [listRes, countsRes] = await Promise.all([query(listSql, params), query(countsSql)]);

    res.json({
      appointments: listRes.rows,
      counts: countsRes.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/appointments', async (req, res) => {
  try {
    const {
      patient_name,
      booking_for = 'self',
      phone,
      dob = null,
      gender = null,
      hospital_id,
      doctor_id = null,
      appointment_date,
      appointment_time,
      status = 'pending',
      service_type = 'General Eye Consultation',
      notes = '',
    } = req.body;

    if (!patient_name || !phone || !hospital_id || !appointment_date || !appointment_time) {
      return res.status(400).json({
        error: 'patient_name, phone, hospital_id, appointment_date, and appointment_time are required.',
      });
    }

    const validStatus = ['confirmed', 'pending', 'unconfirmed', 'cancelled'].includes(status)
      ? status
      : 'pending';
    const validBookingFor = booking_for === 'family' ? 'family' : 'self';
    const validGender = ['Male', 'Female', 'Other'].includes(gender) ? gender : null;
    const bookingCode = `ASG-${Math.floor(1000 + Math.random() * 9000)}`;

    const insertRes = await query(
      `INSERT INTO appointments
        (booking_code, patient_name, booking_for, phone, dob, gender, hospital_id, doctor_id, appointment_date, appointment_time, status, service_type, notes, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'manual')
       RETURNING id`,
      [
        bookingCode,
        String(patient_name).trim(),
        validBookingFor,
        String(phone).trim(),
        dob || null,
        validGender,
        Number(hospital_id),
        doctor_id ? Number(doctor_id) : null,
        appointment_date,
        String(appointment_time).trim(),
        validStatus,
        String(service_type).trim(),
        notes ? String(notes).trim() : null,
      ]
    );

    const fullRes = await query(
      `SELECT a.*, h.name AS hospital_name, d.name AS doctor_name, d.specialty AS doctor_specialty
       FROM appointments a
       LEFT JOIN hospitals h ON h.id = a.hospital_id
       LEFT JOIN doctors d ON d.id = a.doctor_id
       WHERE a.id = $1`,
      [insertRes.rows[0].id]
    );

    res.status(201).json({ appointment: fullRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/appointments/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, appointment_date, appointment_time, notes } = req.body;

    const updates = [];
    const params = [];

    if (status) {
      if (!['confirmed', 'pending', 'unconfirmed', 'cancelled'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status value.' });
      }
      params.push(status);
      updates.push(`status = $${params.length}`);
    }
    if (appointment_date) {
      params.push(appointment_date);
      updates.push(`appointment_date = $${params.length}`);
    }
    if (appointment_time) {
      params.push(appointment_time);
      updates.push(`appointment_time = $${params.length}`);
    }
    if (notes !== undefined) {
      params.push(notes);
      updates.push(`notes = $${params.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields provided to update.' });
    }

    updates.push('updated_at = NOW()');
    params.push(id);

    const { rows } = await query(
      `UPDATE appointments SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`,
      params
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    res.json({ appointment: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/appointments/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { rowCount } = await query('DELETE FROM appointments WHERE id = $1', [id]);
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
