const mysql = require('mysql2/promise');

async function createDatabase() {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: 'ritez@1249',
      port: 3306
    });

    await connection.query('CREATE DATABASE IF NOT EXISTS teamflow;');
    console.log('Database "teamflow" checked/created successfully.');
    
    await connection.end();
  } catch (err) {
    console.error('Error creating database:', err.message);
    process.exit(1);
  }
}

createDatabase();
