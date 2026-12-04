-- Seed Hospitals, Doctors, and Sample Appointments for ASG Eye Hospital

INSERT INTO hospitals (id, name, city, area, address, timings, consultation_fee, phone) VALUES
  (1, 'ASG Eye Hospital - South Extension', 'New Delhi', 'South Extension, Hauz Khas, Saket, Lajpat Nagar', 'E-14, South Extension Part II, New Delhi 110049', '9:00 AM to 7:00 PM (Mon - Sat)', 600, '+91-11-4050-1100'),
  (2, 'ASG Eye Hospital - Indiranagar', 'Bengaluru', 'Indiranagar, Koramangala, Whitefield, HSR Layout', '100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038', '9:00 AM to 7:30 PM (Mon - Sat)', 650, '+91-80-4120-2200'),
  (3, 'ASG Eye Hospital - Andheri West', 'Mumbai', 'Andheri, Bandra, Juhu, Goregaon', 'Veera Desai Road, Andheri West, Mumbai 400053', '9:30 AM to 7:00 PM (Mon - Sat)', 700, '+91-22-4890-3300'),
  (4, 'ASG Eye Hospital - Malviya Nagar', 'Jaipur', 'Malviya Nagar, Vaishali Nagar, C-Scheme, Raja Park', 'JLN Marg, Near Apex Mall, Malviya Nagar, Jaipur 302017', '8:30 AM to 6:30 PM (Mon - Sat)', 500, '+91-141-400-4400'),
  (5, 'ASG Eye Hospital - Salt Lake', 'Kolkata', 'Salt Lake, New Town, Park Street, Ballygunge', 'Sector V, Bidhannagar, Salt Lake, Kolkata 700091', '9:00 AM to 6:30 PM (Mon - Sat)', 550, '+91-33-4060-5500'),
  (6, 'ASG Eye Hospital - Banjara Hills', 'Hyderabad', 'Banjara Hills, Jubilee Hills, Madhapur, Gachibowli', 'Road No. 12, Banjara Hills, Hyderabad 500034', '9:00 AM to 7:00 PM (Mon - Sat)', 600, '+91-40-4110-6600'),
  (7, 'ASG Eye Hospital - MP Nagar', 'Bhopal', 'MP Nagar, Arera Colony, Habibganj, Kolar Road, New Market', 'Plot 14, Zone-II, Maharana Pratap Nagar, Bhopal, Madhya Pradesh 462011', '9:00 AM to 7:00 PM (Mon - Sat)', 500, '+91-755-402-7700'),
  (8, 'ASG Eye Hospital - Vijay Nagar', 'Indore', 'Vijay Nagar, Palasia, Bhawarkua, Rajwada', 'AB Road, Scheme No. 54, Vijay Nagar, Indore, Madhya Pradesh 452010', '9:00 AM to 7:00 PM (Mon - Sat)', 500, '+91-731-404-8800'),
  (9, 'ASG Eye Hospital - Gomti Nagar', 'Lucknow', 'Gomti Nagar, Hazratganj, Alambagh, Indira Nagar', 'Vibhuti Khand, Gomti Nagar, Lucknow, Uttar Pradesh 226010', '9:00 AM to 7:00 PM (Mon - Sat)', 500, '+91-522-408-9900'),
  (10, 'ASG Eye Hospital - Boring Road', 'Patna', 'Boring Road, Kankarbagh, Bailey Road, Fraser Road', 'Boring Canal Road, Near Pantaloons, Patna, Bihar 800001', '9:00 AM to 6:30 PM (Mon - Sat)', 450, '+91-612-254-1100'),
  (11, 'ASG Eye Hospital - Shivajinagar', 'Pune', 'Shivajinagar, Kothrud, Baner, Viman Nagar, Koregaon Park', 'JM Road, Shivajinagar, Pune, Maharashtra 411005', '9:00 AM to 7:30 PM (Mon - Sat)', 650, '+91-20-4100-2200'),
  (12, 'ASG Eye Hospital - Satellite', 'Ahmedabad', 'Satellite, SG Highway, Navrangpura, Prahlad Nagar', '100 Feet Anand Nagar Road, Satellite, Ahmedabad, Gujarat 380015', '9:00 AM to 7:00 PM (Mon - Sat)', 550, '+91-79-4030-3300')
ON CONFLICT (id) DO NOTHING;

SELECT setval('hospitals_id_seq', COALESCE((SELECT MAX(id) FROM hospitals), 1));

INSERT INTO doctors (id, hospital_id, name, specialty, available_days, time_slot, consultation_fee) VALUES
  (1, 1, 'Dr. Rajesh Sharma', 'Cataract & Refractive', ARRAY['Mon', 'Wed', 'Fri'], '10:00 AM - 2:00 PM', 600),
  (2, 1, 'Dr. Priya Nair', 'LASIK & Cornea', ARRAY['Tue', 'Thu', 'Sat'], '11:00 AM - 4:00 PM', 700),
  (3, 1, 'Dr. Vikram Mehta', 'Cataract & Refractive', ARRAY['Tue', 'Thu', 'Sat'], '10:00 AM - 1:30 PM', 600),
  (4, 2, 'Dr. Ananya Rao', 'LASIK & Cornea', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '9:30 AM - 1:30 PM', 700),
  (5, 2, 'Dr. Karthik Iyer', 'Retina & Vitreous', ARRAY['Tue', 'Thu'], '2:00 PM - 6:00 PM', 750),
  (6, 3, 'Dr. Sneha Kulkarni', 'Cataract & Refractive', ARRAY['Mon', 'Tue', 'Thu', 'Fri'], '10:00 AM - 3:00 PM', 700),
  (7, 3, 'Dr. Rohan Deshmukh', 'Glaucoma', ARRAY['Wed', 'Sat'], '11:00 AM - 4:00 PM', 750),
  (8, 4, 'Dr. Arvind Singhvi', 'Cataract & Refractive', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '9:00 AM - 2:00 PM', 500),
  (9, 4, 'Dr. Meera Joshi', 'LASIK & Cornea', ARRAY['Tue', 'Thu'], '10:30 AM - 3:30 PM', 550),
  (10, 5, 'Dr. Subhajit Bose', 'Retina & Vitreous', ARRAY['Mon', 'Thu', 'Sat'], '10:00 AM - 2:00 PM', 600),
  (11, 6, 'Dr. Kavita Reddy', 'Cataract & Refractive', ARRAY['Mon', 'Tue', 'Fri'], '9:30 AM - 1:30 PM', 600),
  (12, 6, 'Dr. Siddharth Verma', 'LASIK & Cornea', ARRAY['Wed', 'Thu', 'Sat'], '2:00 PM - 6:00 PM', 650),
  (13, 7, 'Dr. Alok Dubey', 'Cataract & Refractive', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '9:30 AM - 2:00 PM', 500),
  (14, 7, 'Dr. Nidhi Saxena', 'LASIK & Cornea', ARRAY['Tue', 'Thu', 'Sat'], '11:00 AM - 4:30 PM', 550),
  (15, 8, 'Dr. Pankaj Tiwari', 'Cataract & Refractive', ARRAY['Mon', 'Tue', 'Thu', 'Fri'], '10:00 AM - 2:30 PM', 500),
  (16, 9, 'Dr. Shalini Awasthi', 'Retina & Vitreous', ARRAY['Mon', 'Wed', 'Fri'], '10:00 AM - 3:00 PM', 550),
  (17, 10, 'Dr. Rakesh Sinha', 'Cataract & Refractive', ARRAY['Tue', 'Thu', 'Sat'], '9:30 AM - 2:00 PM', 450),
  (18, 11, 'Dr. Aditya Gokhale', 'LASIK & Cornea', ARRAY['Mon', 'Wed', 'Fri', 'Sat'], '10:00 AM - 3:00 PM', 650),
  (19, 12, 'Dr. Hetvi Shah', 'Glaucoma', ARRAY['Tue', 'Thu', 'Sat'], '10:30 AM - 3:30 PM', 550)
ON CONFLICT (id) DO NOTHING;

SELECT setval('doctors_id_seq', COALESCE((SELECT MAX(id) FROM doctors), 1));

INSERT INTO appointments (booking_code, patient_name, booking_for, phone, dob, gender, hospital_id, doctor_id, appointment_date, appointment_time, status, service_type, notes, source) VALUES
  ('ASG-1001', 'Aarav Patel', 'self', '+91-9810112233', '1988-04-15', 'Male', 1, 1, CURRENT_DATE + INTERVAL '1 day', '10:30 AM', 'confirmed', 'Cataract Evaluation', 'Confirmed via AI Voice Desk', 'chatbot'),
  ('ASG-1002', 'Neha Kapoor', 'family', '+91-9820445566', '1962-09-21', 'Female', 3, 6, CURRENT_DATE + INTERVAL '2 days', '11:00 AM', 'pending', 'Cataract Surgery Consultation', 'Awaiting previous eye records upload', 'manual'),
  ('ASG-1003', 'Rahul Verma', 'self', '+91-9900112244', '1995-01-10', 'Male', 2, 4, CURRENT_DATE + INTERVAL '3 days', '12:00 PM', 'unconfirmed', 'LASIK Pre-Op Screening', 'Callback requested for slot confirmation', 'chatbot'),
  ('ASG-1004', 'Sunita Devi', 'family', '+91-9414009988', '1958-11-05', 'Female', 4, 8, CURRENT_DATE + INTERVAL '1 day', '09:30 AM', 'confirmed', 'General Eye Check-up', 'Carry photo ID and spectacles', 'manual'),
  ('ASG-1005', 'Deepak Chatterjee', 'self', '+91-9830117788', '1979-07-19', 'Male', 5, 10, CURRENT_DATE + INTERVAL '4 days', '10:30 AM', 'pending', 'Retina Consultation', 'Diabetic eye screening follow-up', 'chatbot')
ON CONFLICT (booking_code) DO NOTHING;
