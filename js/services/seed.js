// Seed data for the demo environment. Everything here is SAMPLE data (flagged demo:true).
import { hashPassword } from '../utils/crypto.js';

const H = 3600e3, D = 86400e3;
export async function buildSeed() {
  const now = Date.now();
  const ago = (h) => now - h * H;
  const dayAt = (d, hh = 9, mm = 0) => { const x = new Date(now + d * D); x.setHours(hh, mm, 0, 0); return x.getTime(); };
  const midnight = (d) => dayAt(d, 0, 0);
  const pw = async (id) => hashPassword('demo123', id);
  const demo = { demo: true };

  const U = (id, o) => ({ id, status: 'active', verified: true, createdAt: ago(24 * 60), prefs: { notif: {}, privacy: { showPhone: false, anonDefault: false } }, ...demo, ...o });
  const users = [
    U('u-admin', { role: 'admin', name: 'Pn. Rohana Ismail', email: 'admin@pis.demo', designation: 'Student Affairs Officer (Demo)', phone: '+60 7-000 0100', pass: await pw('u-admin') }),
    U('u-student', { role: 'student', name: 'Aiman Hakim', studentId: '09DDM25F1001', email: 'student@pis.demo', course: 'Diploma in Digital Media', semester: 3, phone: '+60 12-000 1001', pass: await pw('u-student') }),
    U('u-student2', { role: 'student', name: 'Nurul Aisyah', studentId: '09DIT25F1022', email: 'aisyah@pis.demo', course: 'Diploma in Information Technology', semester: 3, phone: '+60 12-000 1022', pass: await pw('u-student2') }),
    U('u-student3', { role: 'student', name: 'Daniel Lee', studentId: '09DBS25F1033', email: 'daniel@pis.demo', course: 'Diploma in Business Studies', semester: 2, phone: '+60 12-000 1033', pass: await pw('u-student3') }),
    U('u-student4', { role: 'student', name: 'Farah Nabilah', studentId: '09DDM25F1044', email: 'farah@pis.demo', course: 'Diploma in Digital Media', semester: 3, phone: '+60 12-000 1044', pass: await pw('u-student4') }),
    U('u-seller1', { role: 'seller', name: 'Mira Salleh', email: 'seller@pis.demo', phone: '+60 13-000 2001', verification: 'verified', store: { name: "Mira's Bakes", description: 'Homemade brownies, tarts and cupcakes baked fresh every morning by a PIS student.', category: 'food', contact: '+60 13-000 2001', pickup: 'Hostel Block A lobby', open: true }, pass: await pw('u-seller1') }),
    U('u-seller2', { role: 'seller', name: 'Hazim Rahman', email: 'tech@pis.demo', phone: '+60 13-000 2002', verification: 'verified', store: { name: 'Tech Corner PIS', description: 'Affordable gadgets and stationery for polytechnic life.', category: 'electronics', contact: '+60 13-000 2002', pickup: 'Library foyer', open: true }, pass: await pw('u-seller2') }),
    U('u-seller3', { role: 'seller', name: 'Siti Batrisyia', email: 'batik@pis.demo', phone: '+60 13-000 2003', verification: 'pending', verifiedAt: null, submittedAt: ago(5), store: { name: 'Batik Senja', description: 'Hand-drawn batik scarves and accessories.', category: 'fashion', contact: '+60 13-000 2003', pickup: 'Student Centre', open: true }, pass: await pw('u-seller3') }),
    U('u-seller4', { role: 'seller', name: 'Amirul Hafiz', email: 'kopi@pis.demo', phone: '+60 13-000 2004', verification: 'verified', store: { name: 'Kopi Kawan', description: 'Student-run coffee cart: lattes, cold brew and roti bakar.', category: 'drinks', contact: '+60 13-000 2004', pickup: 'Cafeteria entrance', open: true }, pass: await pw('u-seller4') })
  ];

  const P = (id, sellerId, name, price, stock, category, emoji, color, desc, extra = {}) => ({ id, sellerId, name, price, stock, category, emoji, color, desc, imageIds: [], available: true, status: 'approved', sold: 0, createdAt: ago(24 * 20), reported: [], ...demo, ...extra });
  const products = [
    P('p-brownie', 'u-seller1', 'Fudgy Brownie Box (6 pcs)', 12, 24, 'food', '🍫', '#F3E0D2', 'Rich, fudgy chocolate brownies baked fresh daily. Box of 6.', { promo: { type: 'promo', price: 10, endsAt: null }, sold: 41 }),
    P('p-tart', 'u-seller1', 'Cheese Tart (4 pcs)', 8.5, 18, 'food', '🥧', '#FDEBC8', 'Buttery crust with creamy baked cheese filling.', { sold: 33 }),
    P('p-cupcake', 'u-seller1', 'Cupcake Set (4 pcs)', 15, 3, 'food', '🧁', '#FBD5E5', 'Vanilla and red velvet cupcakes with cream-cheese frosting.', { sold: 19 }),
    P('p-hub', 'u-seller2', 'USB-C 5-in-1 Hub', 45, 12, 'electronics', '🔌', '#DCEBFF', 'HDMI, 2×USB-A, SD reader and USB-C charging passthrough.', { sold: 14 }),
    P('p-stand', 'u-seller2', 'Foldable Phone Stand', 9.9, 40, 'electronics', '📱', '#E3E8FF', 'Aluminium stand, adjustable angle — perfect for online classes.', { sold: 27 }),
    P('p-earbuds', 'u-seller2', 'Wireless Earbuds Lite', 29, 4, 'electronics', '🎧', '#E8E1FF', 'Bluetooth 5.3 earbuds with charging case.', { sold: 22, reported: [{ by: 'u-student3', reason: 'Description may be misleading (battery claim)', at: ago(30) }] }),
    P('p-pencil', 'u-seller2', 'Mechanical Pencil Set', 7, 60, 'stationery', '✏️', '#FFF3C4', '0.5mm pencils with refills, ideal for technical drawing.', { sold: 31 }),
    P('p-notebook', 'u-seller2', 'A5 Dotted Notebook (2-pack)', 11, 35, 'stationery', '📓', '#D9F2E6', 'Thick paper dotted notebooks for sketching and notes.', { sold: 16 }),
    P('p-fan', 'u-seller2', 'Mini Desk Fan (USB)', 18, 15, 'electronics', '🌀', '#D6F0FA', 'Quiet USB fan for hostel desks.', { status: 'pending', sold: 0, createdAt: ago(8) }),
    P('p-latte', 'u-seller4', 'Iced Latte', 6.5, 50, 'drinks', '☕', '#EADBCB', 'Double-shot espresso with milk over ice.', { promo: { type: 'flash', price: 4.9, endsAt: now + 6 * H }, sold: 88 }),
    P('p-coldbrew', 'u-seller4', 'Cold Brew Bottle 250ml', 9, 20, 'drinks', '🧋', '#E5D6C8', 'Slow-steeped for 18 hours. Smooth and strong.', { sold: 37 }),
    P('p-roti', 'u-seller4', 'Roti Bakar Kaya', 4, 30, 'food', '🍞', '#FCE7B2', 'Toasted bread with kaya and butter.', { sold: 64 }),
    P('p-scarf', 'u-seller3', 'Hand-drawn Batik Scarf', 38, 8, 'fashion', '🧣', '#F9D8E0', 'Original batik pattern on soft cotton voile.', { status: 'pending', createdAt: ago(5) }),
    P('p-tote', 'u-seller1', 'Canvas Tote Bag (PIS print)', 16, 0, 'fashion', '👜', '#E4EEDD', 'Sturdy canvas tote with campus-inspired print. Restock soon.', { sold: 12 }),
    P('p-design', 'u-seller2', 'Poster Design Service', 25, 10, 'services', '🎨', '#E9DDFB', 'Custom A3 poster design for your club or event.', { sold: 6 }),
    P('p-keychain', 'u-seller1', 'Handmade Resin Keychain', 6, 25, 'crafts', '🔑', '#D8F0F7', 'Colourful handmade resin keychains.', { sold: 9 })
  ];

  const T = (status, h, by, note) => ({ status, at: ago(h), by, note });
  const C = (n, o) => ({ id: `ADU-2026-${String(n).padStart(4, '0')}`, anonymous: false, priority: 'medium', imageId: null, supporters: [], adminPriority: null, ...demo, ...o });
  const complaints = [
    C(1, { title: 'Broken door lock in Block B toilet', description: 'The cubicle door lock on level 2 cannot be locked. Has been like this for three days.', category: 'toilet', location: 'Block B, Level 2', ownerId: 'u-student', priority: 'medium', status: 'progress', createdAt: ago(72), updatedAt: ago(10), supporters: ['u-student2', 'u-student3', 'u-student4'], timeline: [T('received', 72, 'System', 'Complaint received'), T('review', 60, 'Pn. Rohana Ismail', 'Assigned to maintenance'), T('progress', 10, 'Pn. Rohana Ismail', 'Technician scheduled for tomorrow morning')] }),
    C(2, { title: 'Treadmill #2 not working', description: 'The treadmill shows an error code and stops after 30 seconds.', category: 'gym', location: 'Gymnasium', ownerId: 'u-student2', priority: 'medium', status: 'review', createdAt: ago(30), updatedAt: ago(22), supporters: ['u-student'], timeline: [T('received', 30, 'System', 'Complaint received'), T('review', 22, 'Pn. Rohana Ismail', 'Vendor has been contacted')] }),
    C(3, { title: 'Futsal court floor has cracks', description: 'Several cracks near the left goal area are dangerous when playing.', category: 'court', location: 'Futsal Court', ownerId: 'u-student3', priority: 'high', status: 'received', createdAt: ago(6), updatedAt: ago(6), supporters: ['u-student', 'u-student2'], timeline: [T('received', 6, 'System', 'Complaint received')] }),
    C(4, { title: 'Wi-Fi very slow in library level 1', description: 'Connection drops every few minutes, cannot submit assignments.', category: 'wifi', location: 'Library, Level 1', ownerId: 'u-student4', priority: 'high', status: 'resolved', createdAt: ago(24 * 8), updatedAt: ago(24 * 5), supporters: ['u-student', 'u-student2', 'u-student3'], timeline: [T('received', 24 * 8, 'System', 'Complaint received'), T('review', 24 * 7.5, 'Pn. Rohana Ismail', 'Forwarded to IT Unit'), T('progress', 24 * 6, 'IT Unit', 'Access point replaced'), T('resolved', 24 * 5, 'Pn. Rohana Ismail', 'Speed tested and stable')] }),
    C(5, { title: 'Aircond leaking in Classroom 3.2', description: 'Water drips onto the front row of seats during lectures.', category: 'classroom', location: 'Block C, Room 3.2', ownerId: 'u-student', priority: 'medium', status: 'resolved', createdAt: ago(24 * 12), updatedAt: ago(24 * 9), supporters: ['u-student4'], timeline: [T('received', 24 * 12, 'System', 'Complaint received'), T('progress', 24 * 10, 'Pn. Rohana Ismail', 'Drain pipe cleared'), T('resolved', 24 * 9, 'Pn. Rohana Ismail', 'No more leaks observed')] }),
    C(6, { title: 'Corridor lights off near hostel Block A', description: 'Corridor is very dark at night — safety concern.', category: 'electricity', location: 'Hostel Block A corridor', ownerId: 'u-student2', anonymous: true, priority: 'urgent', status: 'progress', createdAt: ago(20), updatedAt: ago(4), supporters: ['u-student', 'u-student3', 'u-student4'], timeline: [T('received', 20, 'System', 'Complaint received'), T('review', 14, 'Pn. Rohana Ismail', 'Marked urgent due to safety'), T('progress', 4, 'Maintenance', 'Bulbs and ballast being replaced')] }),
    C(7, { title: 'Rubbish not collected at cafeteria', description: 'Bins overflowing since the weekend.', category: 'cleanliness', location: 'Cafeteria', ownerId: 'u-student3', priority: 'medium', status: 'rejected', createdAt: ago(24 * 6), updatedAt: ago(24 * 5.5), supporters: [], timeline: [T('received', 24 * 6, 'System', 'Complaint received'), T('rejected', 24 * 5.5, 'Pn. Rohana Ismail', 'Duplicate of an existing report handled by the cafeteria operator')] }),
    C(8, { title: 'Water cooler empty at library', description: 'The water dispenser on level 2 has no cups and no cold water.', category: 'library', location: 'Library, Level 2', ownerId: 'u-student4', priority: 'low', status: 'received', createdAt: ago(3), updatedAt: ago(3), supporters: [], timeline: [T('received', 3, 'System', 'Complaint received')] })
  ];
  const comments = [
    { id: 'cm-1', complaintId: 'ADU-2026-0001', userId: 'u-student2', text: 'Same problem on the ground floor too!', at: ago(50), ...demo },
    { id: 'cm-2', complaintId: 'ADU-2026-0003', userId: 'u-student', text: 'Almost twisted my ankle yesterday.', at: ago(4), ...demo }
  ];

  const O = (n, o) => ({ id: `ORD-2026-${String(n).padStart(4, '0')}`, groupId: `GRP-${n}`, discount: 0, delivery: 0, voucherCode: null, method: 'pickup', address: '', payment: 'cod', refund: { status: 'none' }, ...demo, ...o });
  const line = (pid, qty) => { const p = products.find((x) => x.id === pid); const price = p.promo?.price ?? p.price; return { productId: pid, name: p.name, price, qty, emoji: p.emoji }; };
  const mk = (items) => items.reduce((s, i) => s + i.price * i.qty, 0);
  const o1i = [line('p-brownie', 2), line('p-tart', 1)];
  const o2i = [line('p-latte', 2)]; const o3i = [line('p-hub', 1)]; const o4i = [line('p-stand', 2), line('p-pencil', 1)]; const o5i = [line('p-roti', 3), line('p-coldbrew', 1)];
  const orders = [
    O(1, { studentId: 'u-student', sellerId: 'u-seller1', items: o1i, subtotal: mk(o1i), total: mk(o1i), method: 'pickup', status: 'completed', createdAt: ago(24 * 6), updatedAt: ago(24 * 5.5), timeline: [{ status: 'pending', at: ago(24 * 6) }, { status: 'confirmed', at: ago(24 * 5.9) }, { status: 'preparing', at: ago(24 * 5.8) }, { status: 'ready', at: ago(24 * 5.6) }, { status: 'completed', at: ago(24 * 5.5) }] }),
    O(2, { studentId: 'u-student', sellerId: 'u-seller4', items: o2i, subtotal: mk(o2i), total: mk(o2i), method: 'pickup', payment: 'ewallet', status: 'preparing', createdAt: ago(2), updatedAt: ago(1), timeline: [{ status: 'pending', at: ago(2) }, { status: 'confirmed', at: ago(1.5) }, { status: 'preparing', at: ago(1) }] }),
    O(3, { studentId: 'u-student', sellerId: 'u-seller2', items: o3i, subtotal: mk(o3i), delivery: 3, total: mk(o3i) + 3, method: 'delivery', address: 'Hostel Block D, Room 214', payment: 'fpx', status: 'pending', createdAt: ago(0.5), updatedAt: ago(0.5), timeline: [{ status: 'pending', at: ago(0.5) }] }),
    O(4, { studentId: 'u-student2', sellerId: 'u-seller2', items: o4i, subtotal: mk(o4i), delivery: 0, total: mk(o4i), method: 'pickup', status: 'completed', createdAt: ago(24 * 9), updatedAt: ago(24 * 8), timeline: [{ status: 'pending', at: ago(24 * 9) }, { status: 'completed', at: ago(24 * 8) }] }),
    O(5, { studentId: 'u-student4', sellerId: 'u-seller4', items: o5i, subtotal: mk(o5i), total: mk(o5i), method: 'pickup', status: 'completed', createdAt: ago(24 * 3), updatedAt: ago(24 * 2.9), timeline: [{ status: 'pending', at: ago(24 * 3) }, { status: 'completed', at: ago(24 * 2.9) }] })
  ];

  const R = (id, pid, uid, rating, comment, h) => ({ id, productId: pid, orderId: null, userId: uid, sellerId: products.find((p) => p.id === pid).sellerId, rating, comment, at: ago(h), ...demo });
  const reviews = [
    R('rv-1', 'p-brownie', 'u-student2', 5, 'Super fudgy! Will order again.', 24 * 7), R('rv-2', 'p-brownie', 'u-student3', 4, 'Great taste, a little sweet for me.', 24 * 5),
    R('rv-3', 'p-tart', 'u-student4', 5, 'Best cheese tart on campus.', 24 * 4), R('rv-4', 'p-latte', 'u-student', 5, 'Perfect before 8am class.', 24 * 3),
    R('rv-5', 'p-latte', 'u-student3', 4, 'Strong and cold. Good value.', 24 * 2), R('rv-6', 'p-hub', 'u-student4', 5, 'Works great with my laptop.', 24 * 6),
    R('rv-7', 'p-stand', 'u-student2', 4, 'Sturdy for the price.', 24 * 8), R('rv-8', 'p-earbuds', 'u-student', 3, 'Okay sound, battery is average.', 24 * 5),
    R('rv-9', 'p-coldbrew', 'u-student4', 5, 'Smooth, no bitterness.', 24 * 2), R('rv-10', 'p-pencil', 'u-student2', 5, 'Very smooth lead.', 24 * 8)
  ];

  const N = (id, userId, type, titleKey, bodyKey, params, link, h, read = false, priority = 'normal') => ({ id, userId, type, titleKey, bodyKey, params, link, priority, read, at: ago(h), ...demo });
  const notifications = [
    N('n-1', 'u-student', 'complaint', 'n.cmp.t', 'n.cmp.progress', { id: 'ADU-2026-0001', title: 'Broken door lock in Block B toilet' }, '/student/aduan/view/ADU-2026-0001', 10),
    N('n-2', 'u-student', 'announcement', 'n.ann.t', 'n.ann.b', { title: 'Mid-semester exam timetable released' }, '/student/campus/announcements/an-1', 30),
    N('n-3', 'u-student', 'order', 'n.ord.t', 'n.ord.preparing', { id: 'ORD-2026-0002' }, '/student/market/orders/ORD-2026-0002', 1),
    N('n-4', 'u-student', 'system', 'n.sys.welcome.t', 'n.sys.welcome.b', {}, '/student/home', 24 * 30, true),
    N('n-5', 'u-admin', 'complaint', 'n.cmp.new.t', 'n.cmp.new.b', { id: 'ADU-2026-0008', title: 'Water cooler empty at library' }, '/admin/complaints/ADU-2026-0008', 3, false),
    N('n-6', 'u-admin', 'seller', 'n.sel.new.t', 'n.sel.new.b', { store: 'Batik Senja' }, '/admin/sellers', 5, false, 'high'),
    N('n-7', 'u-admin', 'seller', 'n.rep.t', 'n.rep.b', { name: 'Wireless Earbuds Lite' }, '/admin/moderation', 30, false),
    N('n-8', 'u-seller1', 'order', 'n.ord.new.t', 'n.ord.new.b', { id: 'ORD-2026-0001', name: 'Aiman Hakim', total: 'RM 32.00' }, '/seller/orders', 24 * 6, true),
    N('n-9', 'u-seller1', 'system', 'n.sys.welcome.t', 'n.sys.welcome.b', {}, '/seller/dashboard', 24 * 30, true),
    N('n-10', 'u-seller2', 'order', 'n.ord.new.t', 'n.ord.new.b', { id: 'ORD-2026-0003', name: 'Aiman Hakim', total: 'RM 48.00' }, '/seller/orders', 0.5, false)
  ];

  const A = (id, title, body, category, priority, d, o = {}) => ({ id, title, body, category, priority, at: dayAt(d, 9, 0), author: 'Student Affairs Office', ...demo, ...o });
  const announcements = [
    A('an-1', 'Mid-semester exam timetable released', 'The mid-semester examination timetable for all programmes is now available under Campus → Exams. Please check your venue and report any clash to your lecturer before the deadline.', 'exam', 'important', -1),
    A('an-2', 'Library extended hours during exam weeks', 'The library will remain open until 11:00 PM from Monday to Thursday during exam weeks. Student ID is required after 6:00 PM.', 'facilities', 'normal', -2),
    A('an-3', 'Hostel water supply interruption (Block C)', 'Water supply to Hostel Block C will be interrupted on Saturday 9:00 AM – 1:00 PM for pipe maintenance. Please store water in advance.', 'emergency', 'urgent', 0, { at: ago(5) }),
    A('an-4', 'Registration open: Career Fair 2027', 'Final-semester students are invited to register for the PIS Career Fair. Bring your résumé and portfolio.', 'event', 'normal', -3),
    A('an-5', 'Student ID card renewal counter', 'Lost or damaged student ID cards can be renewed at the Student Affairs counter, Monday to Friday, 9:00 AM – 4:00 PM.', 'student', 'normal', -5),
    A('an-6', 'Assignment submission portal maintenance', 'The e-learning portal will be unavailable on Sunday midnight for scheduled maintenance.', 'academic', 'important', -4),
    A('an-7', 'Futsal court booking rules updated', 'Bookings must now be made 24 hours in advance via the Sports Unit. Walk-in play is allowed only when the court is free.', 'facilities', 'normal', -7),
    A('an-8', 'Scholarship briefing for Semester 3 students', 'A briefing on available scholarships and sponsorships will be held at the Auditorium. Attendance is encouraged.', 'student', 'important', -9)
  ];
  const E = (id, title, desc, category, d, hh, dur, venue, capacity) => ({ id, title, desc, category, start: dayAt(d, hh, 0), end: dayAt(d, hh + dur, 0), venue, capacity, ...demo });
  const events = [
    E('ev-1', 'PIS Career Fair 2027', 'Meet industry recruiters, drop your résumé and join mini workshops on interview skills.', 'career', 4, 9, 7, 'Dewan Besar', 300),
    E('ev-2', 'Inter-Class Futsal Tournament', 'Form a team of 7 and compete for the Rector’s Cup.', 'sports', 7, 15, 4, 'Futsal Court', 120),
    E('ev-3', 'Digital Media Portfolio Night', 'Final-semester students present their motion and design portfolios.', 'academic', 10, 20, 2, 'Auditorium', 150),
    E('ev-4', 'Community Gotong-Royong', 'Campus clean-up and tree planting. Refreshments provided.', 'community', 2, 8, 3, 'Main Field', 200),
    E('ev-5', 'Kuliah Maghrib Series', 'Weekly talk at the campus surau. All are welcome.', 'religious', 1, 19, 1, 'Surau PIS', 100),
    E('ev-6', 'Entrepreneurship Club Pitch Day', 'Student businesses pitch to a panel of mentors. Sellers on PIS Market are encouraged to join.', 'club', 14, 14, 3, 'Seminar Room 2', 60)
  ];
  const eventRegs = [{ id: 'u-student:ev-2', userId: 'u-student', eventId: 'ev-2', at: ago(10), ...demo }];

  const TT = (id, course, sem, day, start, end, subject, code, lecturer, venue) => ({ id, scope: 'course', course, semester: sem, day, start, end, subject, code, lecturer, venue, ...demo });
  const DM = 'Diploma in Digital Media', IT = 'Diploma in Information Technology';
  const timetables = [
    TT('tt-1', DM, 3, 1, '08:00', '10:00', 'Motion Design Language', 'DMD3101', 'Pn. Aishah Karim', 'Studio 2'),
    TT('tt-2', DM, 3, 1, '10:30', '12:30', 'Brand Communication', 'DMD3102', 'En. Faizal Noor', 'Room C2.4'),
    TT('tt-3', DM, 3, 2, '09:00', '11:00', 'Communication Illustration', 'DMD3103', 'Cik Hanis Yusof', 'Design Lab'),
    TT('tt-4', DM, 3, 2, '14:00', '16:00', 'Culture & Identity in Communication', 'DMD3104', 'Dr. Rahim Osman', 'Room C3.1'),
    TT('tt-5', DM, 3, 3, '08:00', '11:00', 'Video Production Practical', 'DMD3105', 'En. Zulkifli Ahmad', 'Media Studio'),
    TT('tt-6', DM, 3, 4, '10:00', '12:00', 'User Interface Design', 'DMD3106', 'Pn. Aishah Karim', 'Computer Lab 2'),
    TT('tt-7', DM, 3, 4, '14:00', '16:00', 'Entrepreneurship', 'DMD3107', 'En. Faizal Noor', 'Room C2.2'),
    TT('tt-8', DM, 3, 5, '08:30', '10:30', 'Studio Critique', 'DMD3108', 'Cik Hanis Yusof', 'Studio 1'),
    TT('tt-9', IT, 3, 1, '09:00', '11:00', 'Database Systems', 'DIT3101', 'En. Nazri Daud', 'Computer Lab 1'),
    TT('tt-10', IT, 3, 2, '10:00', '12:00', 'Web Application Development', 'DIT3102', 'Pn. Salmah Jamil', 'Computer Lab 3'),
    TT('tt-11', IT, 3, 3, '14:00', '16:00', 'Networking Essentials', 'DIT3103', 'En. Kamal Idris', 'Network Lab'),
    TT('tt-12', IT, 3, 5, '09:00', '11:00', 'Software Engineering', 'DIT3104', 'Dr. Lina Hashim', 'Room B1.3')
  ];

  const X = (id, course, sem, code, subject, d, hh, dur, venue) => ({ id, course, semester: sem, code, subject, start: dayAt(d, hh, 0), durationMin: dur, venue, ...demo });
  const exams = [
    X('ex-1', DM, 3, 'DMD3101', 'Motion Design Language', 26, 9, 120, 'Exam Hall 1'), X('ex-2', DM, 3, 'DMD3102', 'Brand Communication', 28, 14, 120, 'Exam Hall 1'),
    X('ex-3', DM, 3, 'DMD3104', 'Culture & Identity in Communication', 31, 9, 90, 'Room C3.1'), X('ex-4', DM, 3, 'DMD3107', 'Entrepreneurship', 33, 14, 120, 'Exam Hall 2'),
    X('ex-5', IT, 3, 'DIT3101', 'Database Systems', 27, 9, 120, 'Computer Lab 1'), X('ex-6', IT, 3, 'DIT3102', 'Web Application Development', 30, 14, 150, 'Computer Lab 3')
  ];

  const CAL = (id, title, d, type, desc, endD) => ({ id, title, date: midnight(d), endDate: endD != null ? midnight(endD) : null, type, desc, ...demo });
  const calendar = [
    CAL('cal-1', 'Semester 1 begins', -60, 'semester', 'Start of academic session (sample date).'),
    CAL('cal-2', 'Add/Drop course deadline', -45, 'deadline', 'Last day to add or drop courses.'),
    CAL('cal-3', 'Mid-semester break', 12, 'holiday', 'One-week mid-semester break.', 18),
    CAL('cal-4', 'Assignment 2 submission', 5, 'deadline', 'Final submission deadline for coursework 2.'),
    CAL('cal-5', 'Final examination period', 26, 'academic', 'Final examinations for all programmes.', 36),
    CAL('cal-6', 'Industrial talk week', 8, 'academic', 'Guest speakers from industry.', 10),
    CAL('cal-7', 'Fee payment deadline', 20, 'deadline', 'Last day for semester fee payment.'),
    CAL('cal-8', 'Semester 1 ends', 40, 'semester', 'End of academic session (sample date).'),
    CAL('cal-9', 'Public holiday (sample)', 3, 'holiday', 'Campus closed.')
  ];

  const F = (id, name, category, location, hours, status, desc) => ({ id, name, category, location, hours, status, desc, ...demo });
  const facilities = [
    F('fc-1', 'Library', 'academic', 'Block A, Level 1–3', '8:00 AM – 9:00 PM', 'open', 'Books, journals, study carrels and discussion rooms.'),
    F('fc-2', 'Gymnasium', 'sports', 'Sports Complex', '7:00 AM – 10:00 PM', 'open', 'Cardio and weights equipment. Bring your student ID.'),
    F('fc-3', 'Futsal Court', 'sports', 'Sports Complex', '4:00 PM – 10:00 PM', 'maintenance', 'Floor repairs ongoing; check announcements for reopening.'),
    F('fc-4', 'Badminton Court', 'sports', 'Sports Complex', '4:00 PM – 10:00 PM', 'open', 'Four courts, book via the Sports Unit.'),
    F('fc-5', 'Computer Lab 1', 'academic', 'Block B, Level 2', '8:00 AM – 5:00 PM', 'open', '40 workstations with Adobe and development software.'),
    F('fc-6', 'Cafeteria', 'food', 'Student Centre', '7:00 AM – 8:00 PM', 'open', 'Breakfast, lunch and dinner, plus student food stalls.'),
    F('fc-7', 'Surau', 'support', 'Student Centre, Level 1', 'Open daily', 'open', 'Prayer hall with wudhu area.'),
    F('fc-8', 'Health Clinic', 'support', 'Admin Block', '8:30 AM – 4:30 PM', 'open', 'Basic consultation for registered students.'),
    F('fc-9', 'Hostel Laundry Room', 'residential', 'Hostel Block A, Ground', '24 hours', 'closed', 'Washers temporarily offline until a technician visit.'),
    F('fc-10', 'Student Lounge', 'support', 'Student Centre, Level 2', '9:00 AM – 10:00 PM', 'open', 'Comfortable seating, board games and charging points.')
  ];
  const CT = (id, group, name, phone, email, office, hours) => ({ id, group, name, phone, email, office, hours, ...demo });
  const contacts = [
    CT('ct-1', 'admin', 'Registrar Office', '+60 7-000 0101', 'registrar@pis.demo', 'Admin Block, Ground', 'Mon–Fri 8:30 AM – 4:30 PM'),
    CT('ct-2', 'admin', 'Student Affairs (HEP)', '+60 7-000 0102', 'hep@pis.demo', 'Student Centre, Level 1', 'Mon–Fri 8:30 AM – 4:30 PM'),
    CT('ct-3', 'admin', 'Finance Counter', '+60 7-000 0103', 'finance@pis.demo', 'Admin Block, Level 1', 'Mon–Fri 9:00 AM – 3:30 PM'),
    CT('ct-4', 'academic', 'Digital Media Department', '+60 7-000 0201', 'media@pis.demo', 'Block C, Level 3', 'Mon–Fri 8:30 AM – 5:00 PM'),
    CT('ct-5', 'academic', 'Information Technology Department', '+60 7-000 0202', 'it-dept@pis.demo', 'Block B, Level 2', 'Mon–Fri 8:30 AM – 5:00 PM'),
    CT('ct-6', 'support', 'IT Helpdesk', '+60 7-000 0301', 'helpdesk@pis.demo', 'Block B, Level 1', 'Mon–Fri 8:30 AM – 5:00 PM'),
    CT('ct-7', 'support', 'Library Counter', '+60 7-000 0302', 'library@pis.demo', 'Block A, Level 1', 'Mon–Sat 8:00 AM – 9:00 PM'),
    CT('ct-8', 'emergency', 'Campus Security (24h)', '+60 7-000 0999', 'security@pis.demo', 'Main Gate', '24 hours'),
    CT('ct-9', 'emergency', 'Health Clinic', '+60 7-000 0998', 'clinic@pis.demo', 'Admin Block', 'Mon–Fri 8:30 AM – 4:30 PM')
  ];
  const NW = (id, title, summary, body, category, d) => ({ id, title, summary, body, category, at: dayAt(d, 10, 0), author: 'PIS Media Unit', ...demo });
  const news = [
    NW('nw-1', 'PIS students win national design competition', 'A team from the Digital Media department took first place at a national motion design contest.', 'The team of three students impressed judges with a short animated film exploring community heritage. The department congratulated the team and said the project will be showcased during Portfolio Night.', 'achievement', -2),
    NW('nw-2', 'New study spaces open in the library', 'Two new discussion rooms and quiet pods are now available on level 2.', 'The new spaces can be reserved at the library counter for up to two hours. Whiteboards and power outlets are provided.', 'campus', -4),
    NW('nw-3', 'Sports Unit announces tournament calendar', 'Inter-class futsal, badminton and sepak takraw tournaments are scheduled for this semester.', 'Class representatives should register their teams with the Sports Unit before the deadline. Fixtures will be published on the Events page.', 'sports', -5),
    NW('nw-4', 'Industry talk: careers in digital content', 'Practitioners from agencies and studios share what they look for in graduates.', 'The talk covers portfolio building, internships and freelance work. Students from all programmes are welcome.', 'industry', -8),
    NW('nw-5', 'Reminder: campus ID must be worn', 'All students are reminded to wear their ID cards on campus grounds.', 'Security officers will conduct spot checks at the main gate and facilities entrances.', 'notice', -1),
    NW('nw-6', 'Student marketplace pilot: PIS Market', 'Student entrepreneurs can now apply to open a verified store.', 'Interested sellers can register through PIS Connect and await verification by the Student Affairs team.', 'campus', 0)
  ];
  const V = (id, code, sellerId, type, value, minSpend, maxUses, used, d, label) => ({ id, code, sellerId, type, value, minSpend, maxUses, used, expiresAt: dayAt(d, 23, 59), active: true, label, ...demo });
  const vouchers = [
    V('v-1', 'PIS10', null, 'percent', 10, 20, 200, 12, 30, 'Platform: 10% off orders over RM 20'),
    V('v-2', 'WELCOME', null, 'fixed', 3, 15, 500, 40, 60, 'Platform: RM 3 off orders over RM 15'),
    V('v-3', 'MIRA5', 'u-seller1', 'fixed', 5, 25, 50, 6, 20, "Mira's Bakes: RM 5 off orders over RM 25"),
    V('v-4', 'KOPI2', 'u-seller4', 'fixed', 2, 10, 100, 18, 14, 'Kopi Kawan: RM 2 off orders over RM 10')
  ];
  const favourites = [{ id: 'u-student:p-cupcake', userId: 'u-student', productId: 'p-cupcake', ...demo }];
  const reads = [{ id: 'u-student:an-2', userId: 'u-student', refId: 'an-2', ...demo }, { id: 'u-student:an-5', userId: 'u-student', refId: 'an-5', ...demo }];
  const bookmarks = [{ id: 'u-student:announcement:an-1', userId: 'u-student', type: 'announcement', refId: 'an-1', ...demo }];
  const logs = [
    { id: 'lg-1', at: ago(24 * 5), userId: 'u-admin', userName: 'Pn. Rohana Ismail', role: 'admin', action: 'complaint.status', targetType: 'complaint', targetId: 'ADU-2026-0004', details: 'Status → resolved', audit: true, ...demo },
    { id: 'lg-2', at: ago(24 * 6), userId: 'u-admin', userName: 'Pn. Rohana Ismail', role: 'admin', action: 'seller.verify', targetType: 'user', targetId: 'u-seller4', details: 'Seller verified: Kopi Kawan', audit: true, ...demo },
    { id: 'lg-3', at: ago(10), userId: 'u-admin', userName: 'Pn. Rohana Ismail', role: 'admin', action: 'complaint.status', targetType: 'complaint', targetId: 'ADU-2026-0001', details: 'Status → progress', audit: true, ...demo },
    { id: 'lg-4', at: ago(2), userId: 'u-student', userName: 'Aiman Hakim', role: 'student', action: 'auth.login', targetType: 'user', targetId: 'u-student', details: 'Signed in', audit: false, ...demo }
  ];
  return { users, products, complaints, comments, orders, notifications, reviews, announcements, events, eventRegs, timetables, exams, calendar, facilities, contacts, news, vouchers, favourites, reads, bookmarks, logs };
}
