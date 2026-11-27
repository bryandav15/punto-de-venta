import { pool } from "../db/configdb.conf.js";

export const getAllCategories = async (req, res) => {
  try {
    console.log(`[CATEGORY] Obteniendo todas las categorías`);
    const [rows] = await pool.query(`SELECT * FROM category ORDER BY id`);
    console.log(`[CATEGORY] ${rows.length} categorías obtenidas correctamente`);
    res.json(rows);
  } catch (error) {
    console.error("[CATEGORY] ERROR FETCHING CATEGORIES:", error);
    res.status(500).json({ error: "Error fetching categories" });
  }
};
