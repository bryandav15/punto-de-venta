import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../db/configdb.conf.js";
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

export const register = async (req, res) => {
  const { email, password, name, lastname } = req.body;

  if (!email || !password || !name || !lastname) {
    return res.status(400).json({ message: "Todos los campos son requeridos" });
  }

  try {
    const [rows] = await pool.query("SELECT * FROM admin WHERE email = ?", [email]);
    if (rows.length > 0) {
      return res.status(400).json({ message: "El email ya está registrado" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      "INSERT INTO admin (email, password, name, lastname) VALUES (?, ?, ?, ?)",
      [email, hashedPassword, name, lastname]
    );

    res.status(201).json({ message: "Usuario registrado correctamente" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error en el servidor" });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  console.log(`[LOGIN] Intento de login: ${email}`);

  if (!email || !password) {
    console.log(`[LOGIN] Error: Campos incompletos`);
    return res.status(400).json({ message: "Email y contraseña requeridos" });
  }

  try {
    const [rows] = await pool.query("SELECT * FROM admin WHERE email = ?", [email]);
    if (rows.length === 0) {
      console.log(`[LOGIN] Error: Usuario no encontrado - ${email}`);
      return res.status(400).json({ message: "Usuario no encontrado" });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      console.log(`[LOGIN] Error: Contraseña incorrecta - ${email}`);
      return res.status(400).json({ message: "Contraseña incorrecta" });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, lastname: user.lastname },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    console.log(`[LOGIN] Login exitoso - ${email} (${user.name} ${user.lastname})`);

    res.json({
      message: "Login exitoso",
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        lastname: user.lastname,
        created_at: user.created_at,
        last_update: user.last_update
      }
    });
  } catch (err) {
    console.error(`[LOGIN] Error en el servidor:`, err);
    res.status(500).json({ message: "Error en el servidor" });
  }
};

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email requerido" });

  try {
    const [rows] = await pool.query("SELECT id, email FROM admin WHERE email = ?", [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    const user = rows[0];

    // Generar token JWT de 15 minutos
    const resetToken = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    // Enviar correo
    await transporter.sendMail({
      from: `"Soporte" <${process.env.EMAIL_USER}>`,
      to: user.email,
      subject: "Recuperación de contraseña",
      html: `<p>Haz clic <a href="${resetLink}">aquí</a> para restablecer tu contraseña. El enlace es válido por 15 minutos.</p>`
    });

    return res.json({ message: "Correo de recuperación enviado" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Error en el servidor" });
  }
};

export const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    return res.status(400).json({ message: "Token y nueva contraseña requeridos" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await pool.query("UPDATE admin SET password = ?, last_update = NOW() WHERE id = ?", [
      hashedPassword,
      decoded.id,
    ]);

    return res.json({ message: "Contraseña actualizada correctamente" });
  } catch (err) {
    console.error(err);
    return res.status(403).json({ message: "Token inválido o expirado" });
  }
};

export const createClient = async (req, res) => {
  try {
    const {
      name,
      lastname,
      phone_number,
      email,
      id_municipality,
      street,
      exterior_number,
      interior_number,
      reference
    } = req.body;

    if (!name || !lastname || !phone_number || !email || !id_municipality || !street || !exterior_number) {
      return res.status(400).json({ message: "Faltan campos obligatorios" });
    }

    const query = `
      INSERT INTO client
      (name, lastname, phone_number, email, id_municipality, street, exterior_number, interior_number, reference, created_at, last_update)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const values = [
      name,
      lastname,
      phone_number,
      email,
      id_municipality,
      street,
      exterior_number,
      interior_number || null,
      reference || null
    ];

    const [result] = await pool.query(query, values);

    res.status(201).json({
      message: "Cliente creado correctamente",
      client_id: result.insertId
    });
  } catch (error) {
    console.error("Error al crear cliente:", error);
    res.status(500).json({ message: "Error al crear el cliente" });
  }
};

export const getAllAdmins = async (req, res) => {
  try {
    console.log("[ADMIN] Obteniendo todos los administradores");

    const [rows] = await pool.query(`
      SELECT id, email, name, lastname, created_at, last_update
      FROM admin
      ORDER BY created_at ASC
    `);

    console.log(`[ADMIN] ${rows.length} administradores obtenidos correctamente`);

    res.json(rows);
  } catch (error) {
    console.error("[ADMIN] Error al obtener administradores:", error);
    res.status(500).json({ message: "Error al obtener administradores" });
  }
};

export const deleteAdmin = async (req, res) => {
  const { email } = req.params;

  console.log(`[ADMIN] Intentando eliminar administrador: ${email}`);

  // Proteger al administrador master
  if (email === "root@admin.com") {
    console.log(`[ADMIN] Intento de eliminar administrador master bloqueado`);
    return res.status(403).json({ message: "El administrador master no puede ser eliminado" });
  }

  try {
    const [result] = await pool.query("DELETE FROM admin WHERE email = ?", [email]);

    if (result.affectedRows === 0) {
      console.log(`[ADMIN] Administrador no encontrado: ${email}`);
      return res.status(404).json({ message: "Administrador no encontrado" });
    }

    console.log(`[ADMIN] Administrador eliminado correctamente: ${email}`);
    res.json({ message: "Administrador eliminado correctamente" });
  } catch (error) {
    console.error(`[ADMIN] Error al eliminar administrador:`, error);
    res.status(500).json({ message: "Error al eliminar administrador" });
  }
};

