import bcrypt from 'bcrypt';

const password = 'admin';
const saltRounds = 10;

bcrypt.hash(password, saltRounds, (err, hash) => {
  if (err) {
    console.error('Error:', err);
  } else {
    console.log('Password:', password);
    console.log('Hash:', hash);
    console.log('\n=== SQL para crear administrador master ===\n');
    console.log(`
-- Eliminar si existe
DELETE FROM admin WHERE email = 'root@admin.com';

-- Insertar administrador master
INSERT INTO admin (email, password, name, lastname, created_at, last_update)
VALUES ('root@admin.com', '${hash}', 'Root', 'Master', NOW(), NOW());

-- Verificar
SELECT id, email, name, lastname, created_at FROM admin WHERE email = 'root@admin.com';
    `);
  }
});
