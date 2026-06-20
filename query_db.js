const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
});

console.log('Connected to database at:', dbPath);
console.log('\n--- DATABASE TABLES SUMMARY ---');

db.all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", (err, tables) => {
  if (err) {
    console.error('Error reading tables:', err.message);
    db.close();
    return;
  }
  
  if (tables.length === 0) {
    console.log('No tables found.');
    db.close();
    return;
  }

  let completed = 0;
  tables.forEach(t => {
    db.get(`SELECT COUNT(*) as count FROM ${t.name}`, (err, row) => {
      if (err) {
        console.log(`- ${t.name}: Error reading count`);
      } else {
        console.log(`- ${t.name}: ${row.count} rows`);
      }
      
      completed++;
      if (completed === tables.length) {
        console.log('\n--- SAMPLE USER RECORDS ---');
        db.all("SELECT id, name, email, is_premium, created_at FROM users LIMIT 5", (err, users) => {
          if (err) {
            console.log('Error reading users:', err.message);
          } else if (users.length === 0) {
            console.log('No users registered yet.');
          } else {
            console.table(users);
          }
          
          console.log('\n--- SAMPLE REFLECTIONS ---');
          db.all("SELECT id, surah, ayah, text, created_at FROM reflections LIMIT 5", (err, notes) => {
            if (err) {
              console.log('Error reading reflections:', err.message);
            } else if (notes.length === 0) {
              console.log('No reflections saved yet.');
            } else {
              console.table(notes);
            }
            db.close();
          });
        });
      }
    });
  });
});
