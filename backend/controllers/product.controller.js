// controllers/productController.js
import { pool } from "../db/configdb.conf.js";
import axios from "axios";
import FormData from "form-data";
import fs from "fs";
import path from "path";

function sanitizeFilename(name, originalname) {
  const ext = path.extname(originalname).toLowerCase() || '.jpg';
  const base = name
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/, '');
  return base + ext;
}
export const createProduct = async (req, res) => {
  try {
    const { id_category, name, description, price, is_available } = req.body;
    const file = req.file; // si usas multer para subir archivos

    if (!id_category || isNaN(id_category)) {
      return res.status(400).json({ error: "Invalid id_category" });
    }
    if (!name || !price) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    if (!file) {
      return res.status(400).json({ error: "Image file is required" });
    }

    // 📌 Subir la imagen al microservicio PHP
    const formData = new FormData();
    formData.append("file", fs.createReadStream(file.path), {
      filename: sanitizeFilename(name, file.originalname),
      contentType: file.mimetype,
    });
    formData.append("dir", "l");
    formData.append("secret", "vivasoftitlan");
    formData.append("override", "false");

    const response = await axios.post("https://storage.softitlan.com/upload.php", formData, {
      headers: formData.getHeaders(),
    });

    if (!response.data || !response.data.data) {
      return res.status(500).json({ error: "Error uploading image" });
    }

    const imageUrl = response.data.data; // URL que devuelve PHP

    // 📌 Guardar producto en DB con la URL de la imagen
    await pool.query(
      `INSERT INTO product
         (id_category, name, description, price, image, is_available)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id_category, name, description, price, imageUrl, is_available ?? 1]
    );

    res.status(201).json({ message: "Product created successfully", image: imageUrl });
  } catch (error) {
    console.error("ERROR CREATING PRODUCT:", error.response?.data || error);
    res.status(500).json({ error: "Error creating product" });
  }
};


export const getProducts = async (req, res) => {
  try {
    console.log(`[PRODUCTS] Obteniendo todos los productos`);
    const [rows] = await pool.query(`
      SELECT
        p.id, p.name, p.description, p.price, p.image, p.is_available,
        c.name AS category
      FROM product p
      JOIN category c ON p.id_category = c.id
      ORDER BY c.name = 'Promociones' DESC, p.id DESC
    `);
    console.log(`[PRODUCTS] ${rows.length} productos obtenidos correctamente`);
    res.json(rows);
  } catch (error) {
    console.error("[PRODUCTS] ERROR FETCHING PRODUCTS:", error);
    res.status(500).json({ error: "Error fetching products" });
  }
};


export const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT 
         p.id, p.name, p.description, p.price, p.image, p.is_available,
         c.name AS category
       FROM product p
       JOIN category c ON p.id_category = c.id
       WHERE p.id = ?`,
      [id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Product not found" });
    res.json(rows[0]);
  } catch (error) {
    console.error("ERROR FETCHING PRODUCT:", error);
    res.status(500).json({ error: "Error fetching product" });
  }
};

// 📌 Update a product
export const updateProduct = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: "Product ID is required" });

    console.log(`[PRODUCTS] Actualizando producto ID: ${id}`, req.body);

    const file = req.file;
    let imageUrl = req.body.image;

    if (file) {
      const formData = new FormData();
      formData.append("file", fs.createReadStream(file.path), {
        filename: sanitizeFilename(req.body.name || file.originalname, file.originalname),
        contentType: file.mimetype,
      });
      formData.append("dir", "l");
      formData.append("secret", "vivasoftitlan");
      formData.append("override", "true");

      const response = await axios.post("https://storage.softitlan.com/upload.php", formData, {
        headers: formData.getHeaders(),
      });

      if (!response.data?.data) {
        return res.status(500).json({ error: "Error uploading image" });
      }

      imageUrl = response.data.data;
    }


    const fields = [];
    const values = [];

    if (req.body.id_category !== undefined) {
      fields.push("id_category = ?");
      values.push(req.body.id_category);
    }
    if (req.body.name !== undefined) {
      fields.push("name = ?");
      values.push(req.body.name);
    }
    if (req.body.description !== undefined) {
      fields.push("description = ?");
      values.push(req.body.description);
    }
    if (req.body.price !== undefined) {
      fields.push("price = ?");
      values.push(req.body.price);
    }
    if (imageUrl !== undefined) {
      fields.push("image = ?");
      values.push(imageUrl);
    }
    if (req.body.is_available !== undefined) {
      fields.push("is_available = ?");
      values.push(req.body.is_available);
    }

    if (fields.length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    values.push(id);

    await pool.query(
      `UPDATE product SET ${fields.join(", ")} WHERE id = ?`,
      values
    );

    console.log(`[PRODUCTS] Producto ID ${id} actualizado correctamente`);

    res.json({ message: "Product updated successfully", image: imageUrl });
  } catch (error) {
    console.error("[PRODUCTS] ERROR UPDATING PRODUCT:", error.response?.data || error);
    res.status(500).json({ error: "Error updating product" });
  }
};




export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    // Obtener la URL de la imagen del producto
    const [rows] = await pool.query("SELECT image FROM product WHERE id = ?", [id]);
    if (rows.length === 0) return res.status(404).json({ error: "Product not found" });

    const imageUrl = rows[0].image;
    if (imageUrl) {
      try {
        const baseUrl = "https://storage.softitlan.com/puntoventamago/"; // según tu ejemplo
        const imageId = imageUrl.replace(baseUrl, "");

        const postData = new URLSearchParams();
        postData.append("imageId", imageId);
        postData.append("dirDeleted", "l");
        postData.append("secret", "vivasoftitlan"); 

        const response = await axios.post(
          "https://storage.softitlan.com/delete.php",
          postData.toString(),
          { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        );

        if (response.data?.success !== true) {
          console.warn("No se pudo borrar la imagen:", response.data);
        } else {
          console.log(`Imagen ${imageId} eliminada del microservicio`);
        }
      } catch (err) {
        console.warn("Error al borrar la imagen en el microservicio:", err.response?.data || err.message);
      }
    }

    // Desreferenciar el producto en órdenes históricas (preserva el historial)
    await pool.query("UPDATE order_detail SET id_product = NULL WHERE id_product = ?", [id]);

    // Eliminar producto
    await pool.query("DELETE FROM product WHERE id = ?", [id]);

    res.json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error("ERROR DELETING PRODUCT:", error);
    res.status(500).json({ error: "Error deleting product" });
  }
};



export const getAvailableProducts = async (req, res) => {
  try {
    const { id_category } = req.query;
    console.log(`[PRODUCTS] Obteniendo productos disponibles${id_category ? ` - Categoría: ${id_category}` : ''}`);

    let sql = `
      SELECT
        p.id, p.name, p.description, p.price, p.image, p.is_available,
        c.name AS category
      FROM product p
      JOIN category c ON p.id_category = c.id
      WHERE p.is_available = 1
      ORDER BY c.name = 'Promociones' DESC, p.id DESC
    `;
    const params = [];

    if (id_category) {
      sql += " AND p.id_category = ?";
      params.push(id_category);
    }

    const [rows] = await pool.query(sql, params);
    console.log(`[PRODUCTS] ${rows.length} productos disponibles obtenidos correctamente`);
    res.json(rows);
  } catch (error) {
    console.error("[PRODUCTS] ERROR FETCHING AVAILABLE PRODUCTS:", error);
    res.status(500).json({ error: "Error fetching available products" });
  }
};
