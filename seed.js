require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { User, Item } = require('./server');

const sampleItems = [
  ['Navy water bottle','Accessories','A dark blue insulated bottle with a small mountain sticker on the side.','Library','2026-11-27','found'],
  ['Wireless earbuds case','Electronics','White charging case, no earbuds inside. Found near the second-floor study tables.','Main Building','2026-11-28','found'],
  ['Calculus textbook','Books','Stewart Calculus, eighth edition. Name written inside the front cover.','Cafeteria','2026-11-29','lost'],
  ['Silver keyring with two keys','Keys','Two silver keys on a green fabric loop.','Sports Complex','2026-11-26','found'],
  ['Black student ID holder','Documents','Clear sleeve with a black lanyard. Please verify the ID details when claiming.','Auditorium','2026-11-25','found'],
  ['Olive green hoodie','Clothing','Medium hoodie with a small embroidered logo on the chest.','Hostel','2026-11-29','lost'],
  ['Graph paper notebook','Books','A5 spiral notebook with a red cover, filled with chemistry notes.','Library','2026-11-30','lost'],
  ['Wireless mouse','Electronics','Grey wireless mouse in a soft blue pouch.','Main Building','2026-11-24','found'],
  ['Silver hoop earring','Accessories','Single small silver hoop earring, found by the north entrance.','Cafeteria','2026-11-28','found'],
  ['Black umbrella','Other','Compact umbrella with a wooden handle.','Sports Complex','2026-11-30','lost'],
  ['Canvas tote bag','Accessories','Natural canvas tote with a green book illustration.','Auditorium','2026-11-23','found'],
  ['Blue USB drive','Electronics','Small 32GB USB drive with a blue cap.','Hostel','2026-11-27','lost']
];

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI before seeding.');
  await mongoose.connect(process.env.MONGODB_URI);
  let demo = await User.findOne({ email: 'student@campus.edu' });
  if (!demo) demo = await User.create({ name: 'Campus Student', email: 'student@campus.edu', passwordHash: await bcrypt.hash('Student123!', 12) });
  const count = await Item.countDocuments();
  if (count === 0) {
    await Item.insertMany(sampleItems.map(([name, category, description, location, date, type]) => ({ name, category, description, location, date: new Date(`${date}T12:00:00Z`), type, owner: demo._id })));
    console.log(`Inserted ${sampleItems.length} sample listings.`);
  } else console.log(`Database already has ${count} listings; sample data was not inserted again.`);
  console.log('Demo user: student@campus.edu / Student123!');
  console.log(`Admin user is created at server start from ADMIN_EMAIL (currently ${process.env.ADMIN_EMAIL || 'admin@campus.edu'}) and ADMIN_PASSWORD.`);
  await mongoose.disconnect();
}
seed().catch(error => { console.error(error.message); process.exit(1); });
