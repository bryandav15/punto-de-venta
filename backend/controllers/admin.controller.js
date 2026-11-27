import { pool } from "../db/configdb.conf.js";
import bcrypt from 'bcrypt';
import { sendWelcomeEmail, sendPasswordResetEmail } from '../services/email.service.js';

export const getAdmins = async (req, res) => {
  try {
    console.log("[ADMIN] Obteniendo todos los administradores");

    const [rows] = await pool.query(
      `SELECT email, name, lastname, created_at, last_update
       FROM admin
       ORDER BY created_at ASC`
    );

    console.log(`[ADMIN] ${rows.length} administradores obtenidos correctamente`);

    return res.json(rows);
  } catch (err) {
    console.error("[ADMIN] Error al obtener administradores:", err);
    return res.status(500).json({ message: "Error al obtener administradores" });
  }
};

export const getCurrentAdmin = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "No autorizado" });
    }

    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT id, email, name, lastname, created_at, last_update
       FROM admin WHERE id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = rows[0];

    res.json({
      ...user
    });
  } catch (error) {
    console.error("ERROR AL OBTENER PERFIL:", error);
    res.status(500).json({ message: "Error al obtener perfil" });
  }
};

export const deleteAdmin = async (req, res) => {
  const { id } = req.params; // Este 'id' es el email según la ruta

  console.log(`[ADMIN] Intentando eliminar administrador: ${id}`);

  // Proteger al administrador master
  if (id === "root@admin.com") {
    console.log(`[ADMIN] Intento de eliminar administrador master bloqueado`);
    return res.status(403).json({ message: "El administrador master no puede ser eliminado" });
  }

  try {
    const [result] = await pool.query(
      "DELETE FROM admin WHERE email = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      console.log(`[ADMIN] Administrador no encontrado: ${id}`);
      return res.status(404).json({ message: "Administrador no encontrado" });
    }

    console.log(`[ADMIN] Administrador eliminado correctamente: ${id}`);
    return res.json({ message: "Administrador eliminado correctamente" });
  } catch (err) {
    console.error(`[ADMIN] Error al eliminar administrador:`, err);
    return res.status(500).json({ message: "Error al eliminar administrador" });
  }
};

/**
 * Crear nuevo administrador y enviar email de bienvenida
 */
export const createAdmin = async (req, res) => {
  const { name, lastname, email, phone, password } = req.body;

  console.log(`[ADMIN] Creando nuevo administrador: ${email}`);

  try {
    // Verificar si el email ya existe
    const [existing] = await pool.query(
      "SELECT email FROM admin WHERE email = ?",
      [email]
    );

    if (existing.length > 0) {
      console.log(`[ADMIN] Email ya registrado: ${email}`);
      return res.status(400).json({ message: "El correo electrónico ya está registrado" });
    }

    // Hashear la contraseña
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insertar nuevo administrador
    const [result] = await pool.query(
      `INSERT INTO admin (name, lastname, email, phone, password, created_at, last_update)
       VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
      [name, lastname, email, phone, hashedPassword]
    );

    console.log(`[ADMIN] Administrador creado con ID: ${result.insertId}`);

    // Enviar email de bienvenida (con contraseña sin hashear para que el usuario la vea)
    try {
      await sendWelcomeEmail({ email, name, lastname, password });
      console.log(`[EMAIL] Email de bienvenida enviado a: ${email}`);
    } catch (emailError) {
      console.error(`[EMAIL] No se pudo enviar el email de bienvenida:`, emailError.message);
      // No fallar la creación del admin si el email falla
    }

    return res.status(201).json({
      message: "Administrador creado correctamente. Se ha enviado un email con las credenciales.",
      id: result.insertId,
      email
    });

  } catch (err) {
    console.error(`[ADMIN] Error al crear administrador:`, err);
    return res.status(500).json({ message: "Error al crear administrador" });
  }
};

/**
 * Solicitar recuperación de contraseña (generar código y enviar email)
 */
export const requestPasswordReset = async (req, res) => {
  const { email } = req.body;

  console.log(`[ADMIN] Solicitud de recuperación de contraseña: ${email}`);

  try {
    // Verificar si el administrador existe
    const [admin] = await pool.query(
      "SELECT email, name FROM admin WHERE email = ?",
      [email]
    );

    if (admin.length === 0) {
      console.log(`[ADMIN] Email no encontrado: ${email}`);
      // Por seguridad, no revelar si el email existe o no
      return res.json({ message: "Si el correo existe, recibirás un código de recuperación" });
    }

    // Generar código de 6 dígitos
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Guardar código en la base de datos con expiración de 15 minutos
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutos

    await pool.query(
      `UPDATE admin
       SET reset_code = ?,
           reset_code_expires = ?,
           last_update = NOW()
       WHERE email = ?`,
      [resetCode, expiresAt, email]
    );

    console.log(`[ADMIN] Código de recuperación generado para: ${email}`);

    // Enviar email con el código
    try {
      await sendPasswordResetEmail(email, resetCode);
      console.log(`[EMAIL] Email de recuperación enviado a: ${email}`);
    } catch (emailError) {
      console.error(`[EMAIL] Error al enviar email de recuperación:`, emailError);
      return res.status(500).json({ message: "Error al enviar el email de recuperación" });
    }

    return res.json({
      message: "Si el correo existe, recibirás un código de recuperación",
      success: true
    });

  } catch (err) {
    console.error(`[ADMIN] Error en recuperación de contraseña:`, err);
    return res.status(500).json({ message: "Error al procesar la solicitud" });
  }
};

/**
 * Verificar código y cambiar contraseña
 */
export const resetPassword = async (req, res) => {
  const { email, code, newPassword } = req.body;

  console.log(`[ADMIN] Intento de cambio de contraseña: ${email}`);

  try {
    // Verificar código y que no haya expirado
    const [admin] = await pool.query(
      `SELECT email, reset_code, reset_code_expires
       FROM admin
       WHERE email = ? AND reset_code = ?`,
      [email, code]
    );

    if (admin.length === 0) {
      console.log(`[ADMIN] Código inválido para: ${email}`);
      return res.status(400).json({ message: "Código de verificación inválido" });
    }

    // Verificar si el código ha expirado
    const now = new Date();
    const expiresAt = new Date(admin[0].reset_code_expires);

    if (now > expiresAt) {
      console.log(`[ADMIN] Código expirado para: ${email}`);
      return res.status(400).json({ message: "El código de verificación ha expirado" });
    }

    // Hashear la nueva contraseña
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Actualizar contraseña y limpiar código de recuperación
    await pool.query(
      `UPDATE admin
       SET password = ?,
           reset_code = NULL,
           reset_code_expires = NULL,
           last_update = NOW()
       WHERE email = ?`,
      [hashedPassword, email]
    );

    console.log(`[ADMIN] Contraseña actualizada correctamente para: ${email}`);

    return res.json({
      message: "Contraseña actualizada correctamente",
      success: true
    });

  } catch (err) {
    console.error(`[ADMIN] Error al cambiar contraseña:`, err);
    return res.status(500).json({ message: "Error al cambiar la contraseña" });
  }
};