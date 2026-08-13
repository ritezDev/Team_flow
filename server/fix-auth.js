const mysql = require('mysql2/promise');

async function fixAuth() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'ritez@1249',
  });
  await conn.query("ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY 'ritez@1249'");
  await conn.query('FLUSH PRIVILEGES');
  console.log('Auth plugin fixed to mysql_native_password');
  await conn.end();
}

fixAuth().catch(e => { console.error(e.message); process.exit(1); });
