-- Seed Multi-Specialty Clinics, Doctors, and Sample Appointments

INSERT INTO hospitals (id, name, city, area, address, timings, consultation_fee, phone) VALUES
  (1, 'City Care Multi-Specialty Clinic - MP Nagar', 'Bhopal', 'MP Nagar, Arera Colony, Habibganj, Kolar Road, New Market', 'Plot 14, Zone-II, MP Nagar, Bhopal, MP 462011', '9:00 AM - 8:00 PM (Mon - Sat)', 500, '+91-755-402-7700'),
  (2, 'Bansal Health & Specialty Center - Shahpura', 'Bhopal', 'Shahpura, Gulmohar, Bawadiya Kalan, Chuna Bhatti', 'C-Sector, Shahpura, Bhopal, MP 462016', '9:30 AM - 7:30 PM (Mon - Sat)', 600, '+91-755-408-6100'),
  (3, 'Metro MedClinic - South Extension', 'New Delhi', 'South Extension, Hauz Khas, Saket, Lajpat Nagar, Delhi', 'E-14, South Extension Part II, New Delhi 110049', '9:00 AM - 7:30 PM (Mon - Sat)', 700, '+91-11-4050-1100'),
  (4, 'Apollo Care Clinic - Indiranagar', 'Bengaluru', 'Indiranagar, Koramangala, Whitefield, HSR Layout, Bangalore', '100 Feet Road, Indiranagar, Bengaluru 560038', '9:00 AM - 8:00 PM (Mon - Sat)', 750, '+91-80-4120-2200'),
  (5, 'Lotus Health Center - Andheri West', 'Mumbai', 'Andheri, Bandra, Juhu, Goregaon, Dadar', 'Veera Desai Road, Andheri West, Mumbai 400053', '9:30 AM - 7:30 PM (Mon - Sat)', 800, '+91-22-4890-3300'),
  (6, 'Medanta Care Point - Vijay Nagar', 'Indore', 'Vijay Nagar, Palasia, Bhawarkua, Rajwada', 'AB Road, Scheme No. 54, Vijay Nagar, Indore 452010', '9:00 AM - 7:30 PM (Mon - Sat)', 500, '+91-731-404-8800'),
  (7, 'Pink City Medical Hub - Malviya Nagar', 'Jaipur', 'Malviya Nagar, Vaishali Nagar, C-Scheme, Raja Park', 'JLN Marg, Malviya Nagar, Jaipur 302017', '8:30 AM - 7:00 PM (Mon - Sat)', 550, '+91-141-400-4400'),
  (8, 'Deccan Specialty Clinic - Banjara Hills', 'Hyderabad', 'Banjara Hills, Jubilee Hills, Madhapur, Gachibowli', 'Road No. 12, Banjara Hills, Hyderabad 500034', '9:00 AM - 7:30 PM (Mon - Sat)', 650, '+91-40-4110-6600'),
  (9, 'Sahyadri Health Clinic - Shivajinagar', 'Pune', 'Shivajinagar, Kothrud, Baner, Viman Nagar', 'JM Road, Shivajinagar, Pune 411005', '9:00 AM - 7:30 PM (Mon - Sat)', 650, '+91-20-4100-2200'),
  (10, 'Gomti Care Hospital - Gomti Nagar', 'Lucknow', 'Gomti Nagar, Hazratganj, Alambagh, Indira Nagar', 'Vibhuti Khand, Gomti Nagar, Lucknow 226010', '9:00 AM - 7:00 PM (Mon - Sat)', 500, '+91-522-408-9900')
ON CONFLICT (id) DO NOTHING;

SELECT setval('hospitals_id_seq', COALESCE((SELECT MAX(id) FROM hospitals), 1));

INSERT INTO doctors (id, hospital_id, name, specialty, available_days, time_slot, consultation_fee) VALUES
  -- Bhopal Doctors (MP Nagar & Shahpura)
  (1, 1, 'Dr. Alok Dubey', 'General Physician', ARRAY['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], '10:00 AM - 2:00 PM', 500),
  (2, 1, 'Dr. Nidhi Saxena', 'Dermatologist', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '11:00 AM - 4:00 PM', 600),
  (3, 1, 'Dr. Vivek Shrivastava', 'Orthopedic', ARRAY['Tue', 'Thu', 'Sat'], '4:00 PM - 7:30 PM', 650),
  (4, 2, 'Dr. Anjali Mishra', 'Pediatrician', ARRAY['Mon', 'Wed', 'Fri'], '10:00 AM - 2:00 PM', 550),
  (5, 2, 'Dr. Rajeev Tiwari', 'Cardiologist', ARRAY['Tue', 'Thu', 'Sat'], '11:00 AM - 3:00 PM', 800),
  -- New Delhi
  (6, 3, 'Dr. Rajesh Sharma', 'General Physician', ARRAY['Mon', 'Wed', 'Fri'], '10:00 AM - 2:00 PM', 700),
  (7, 3, 'Dr. Priya Nair', 'Ophthalmologist', ARRAY['Tue', 'Thu', 'Sat'], '11:00 AM - 4:00 PM', 750),
  (8, 3, 'Dr. Vikram Mehta', 'Cardiologist', ARRAY['Tue', 'Thu', 'Sat'], '10:00 AM - 1:30 PM', 900),
  -- Bengaluru
  (9, 4, 'Dr. Ananya Rao', 'Dermatologist', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '9:30 AM - 1:30 PM', 750),
  (10, 4, 'Dr. Karthik Iyer', 'ENT Specialist', ARRAY['Tue', 'Thu'], '2:00 PM - 6:00 PM', 750),
  -- Mumbai
  (11, 5, 'Dr. Sneha Kulkarni', 'Gynecologist', ARRAY['Mon', 'Tue', 'Thu', 'Fri'], '10:00 AM - 3:00 PM', 800),
  (12, 5, 'Dr. Rohan Deshmukh', 'Orthopedic', ARRAY['Wed', 'Sat'], '11:00 AM - 4:00 PM', 850),
  -- Indore
  (13, 6, 'Dr. Pankaj Joshi', 'General Physician', ARRAY['Mon', 'Tue', 'Thu', 'Fri', 'Sat'], '10:00 AM - 2:30 PM', 500),
  -- Jaipur
  (14, 7, 'Dr. Arvind Singhvi', 'Orthopedic', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '9:00 AM - 2:00 PM', 550),
  -- Hyderabad
  (15, 8, 'Dr. Kavita Reddy', 'Pediatrician', ARRAY['Mon', 'Tue', 'Fri'], '9:30 AM - 1:30 PM', 650),
  -- Pune
  (16, 9, 'Dr. Aditya Gokhale', 'Dentist', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '10:00 AM - 3:00 PM', 600),
  -- Lucknow
  (17, 10, 'Dr. Shalini Awasthi', 'General Physician', ARRAY['Mon', 'Wed', 'Fri'], '10:00 AM - 3:00 PM', 500)
ON CONFLICT (id) DO NOTHING;

SELECT setval('doctors_id_seq', COALESCE((SELECT MAX(id) FROM doctors), 1));

INSERT INTO appointments (booking_code, patient_name, booking_for, phone, dob, gender, hospital_id, doctor_id, appointment_date, appointment_time, status, service_type, notes, source) VALUES
  ('DOC-1001', 'Aarav Patel', 'self', '+91-9810112233', '1988-04-15', 'Male', 1, 1, CURRENT_DATE + INTERVAL '1 day', '10:30 AM', 'confirmed', 'General Consultation', 'Confirmed via AI Assistant', 'chatbot'),
  ('DOC-1002', 'Neha Kapoor', 'family', '+91-9820445566', '1962-09-21', 'Female', 2, 5, CURRENT_DATE + INTERVAL '2 days', '11:30 AM', 'pending', 'Cardiology Check-up', 'Awaiting ECG reports', 'manual'),
  ('DOC-1003', 'Rahul Verma', 'self', '+91-9900112244', '1995-01-10', 'Male', 4, 9, CURRENT_DATE + INTERVAL '3 days', '12:00 PM', 'unconfirmed', 'Dermatology Consultation', 'Slot confirmation pending', 'chatbot'),
  ('DOC-1004', 'Sunita Devi', 'family', '+91-9414009988', '1958-11-05', 'Female', 7, 14, CURRENT_DATE + INTERVAL '1 day', '09:30 AM', 'confirmed', 'Orthopedic Consultation', 'Carry previous X-rays', 'manual'),
  ('DOC-1005', 'Deepak Tiwari', 'self', '+91-9830117788', '1979-07-19', 'Male', 1, 2, CURRENT_DATE + INTERVAL '4 days', '01:00 PM', 'pending', 'Skin Allergy Review', 'Follow-up visit', 'chatbot')
ON CONFLICT (booking_code) DO NOTHING;
