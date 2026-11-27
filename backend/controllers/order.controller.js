import { pool } from "../db/configdb.conf.js";
import { sendNewOrderNotification, sendOrderConfirmationToClient, sendOrderReadyNotification } from "../services/whatsapp.service.js";
import dotenv from "dotenv";
dotenv.config();

export const getOrder = async (req, res) => {
    try {
        console.log("[ORDERS] Obteniendo todas las órdenes");
        const [rows] = await pool.query(`
      SELECT
        o.id AS order_id,
        o.id_client,
        o.order_date,
        o.payment_type,
        o.total,
        o.card_last_digit,
        o.is_ready_to_prepare,
        o.is_sent_to_client,
        o.paid_with_card,
        o.created_at AS order_created_at,
        o.last_update AS order_last_update,
        od.id AS detail_id,
        od.id_product,
        od.quantity,
        od.created_at AS detail_created_at,
        od.last_update AS detail_last_update
      FROM \`order\` o
      JOIN order_detail od ON o.id = od.id_order
      ORDER BY o.id DESC, od.id ASC
    `);

        // 🔄 Agrupar los resultados por orden
        const orders = [];
        const map = {};

        for (const row of rows) {
            if (!map[row.order_id]) {
                map[row.order_id] = {
                    id: row.order_id,
                    id_client: row.id_client,
                    order_date: row.order_date,
                    payment_type: row.payment_type,
                    total: row.total,
                    card_last_digit: row.card_last_digit,
                    is_ready_to_prepare: !!row.is_ready_to_prepare,
                    is_sent_to_client: !!row.is_sent_to_client,
                    paid_with_card: !!row.paid_with_card,
                    created_at: row.order_created_at,
                    last_update: row.order_last_update,
                    details: []
                };
                orders.push(map[row.order_id]);
            }

            // Agregar detalle
            map[row.order_id].details.push({
                id_detail: row.detail_id,
                id_product: row.id_product,
                quantity: row.quantity,
                created_at: row.detail_created_at,
                last_update: row.detail_last_update
            });
        }

        console.log(`[ORDERS] ${orders.length} órdenes obtenidas correctamente`);
        res.json(orders);
    } catch (error) {
        console.error("[ORDERS] ERROR FETCHING ORDERS:", error);
        res.status(500).json({ error: "Error al obtener las órdenes" });
    }
};


export const createOrder = async (req, res) => {
    const {
        id_client,
        order_date,
        payment_type,
        total,
        card_last_digit,
        customer_phone,
        customer_name,
        is_ready_to_prepare = false,
        is_sent_to_client = false,
        paid_with_card = false,
        order_details, // Array [{ id_product, quantity }]
        delivery_address
    } = req.body;

    console.log("[ORDERS] Creando nueva orden", { id_client, payment_type, total, items: order_details?.length, customer_phone });

    if (!id_client || !order_date || !payment_type || !total || !Array.isArray(order_details)) {
        console.log("[ORDERS] Datos inválidos:", { id_client, order_date, payment_type, total, order_details: Array.isArray(order_details) });
        return res.status(400).json({ message: "Faltan campos obligatorios o detalles de orden inválidos" });
    }

    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {

        const [orderResult] = await connection.query(
            `INSERT INTO \`order\`
        (id_client, customer_phone, customer_name, order_date, payment_type, total, card_last_digit, is_ready_to_prepare, is_sent_to_client, paid_with_card, created_at, last_update)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            [id_client, customer_phone, customer_name, order_date, payment_type, total, card_last_digit, is_ready_to_prepare, is_sent_to_client, paid_with_card]
        );

        const orderId = orderResult.insertId;
        console.log(`[ORDERS] Orden creada con ID: ${orderId}`);

        // Obtener detalles de productos para WhatsApp
        const productsForWhatsApp = [];

        // Insertar detalles en "order_detail"
        for (const detail of order_details) {
            const { id_product, quantity } = detail;
            await connection.query(
                `INSERT INTO order_detail (id_order, id_product, quantity, created_at, last_update)
         VALUES (?, ?, ?, NOW(), NOW())`,
                [orderId, id_product, quantity]
            );

            // Obtener nombre del producto para el mensaje de WhatsApp
            const [productRows] = await connection.query(
                `SELECT name FROM product WHERE id = ?`,
                [id_product]
            );

            if (productRows.length > 0) {
                productsForWhatsApp.push({
                    name: productRows[0].name,
                    quantity: quantity
                });
            }
        }

        console.log(`[ORDERS] ${order_details.length} productos agregados a la orden ${orderId}`);

        await connection.commit();
        connection.release();

        // Enviar notificaciones de WhatsApp (async, no bloquea la respuesta)
        if (customer_phone) {
            sendNewOrderNotification({
                orderId,
                customerPhone: customer_phone,
                customerName: customer_name,
                total,
                paymentType: payment_type,
                items: productsForWhatsApp,
                address: delivery_address
            }).catch(err => {
                console.error(`[ORDERS] Error al enviar notificación WhatsApp al admin:`, err);
            });

            sendOrderConfirmationToClient({
                orderId,
                customerPhone: customer_phone,
                total,
                paymentType: payment_type
            }).catch(err => {
                console.error(`[ORDERS] Error al enviar confirmación WhatsApp al cliente:`, err);
            });
        } else {
            console.log(`[ORDERS] No se enviará WhatsApp - sin teléfono del cliente`);
        }

        res.status(201).json({ message: "Orden creada correctamente", id_order: orderId });

    } catch (error) {
        await connection.rollback();
        connection.release();
        console.error("[ORDERS] Error al crear la orden:", error);
        res.status(500).json({ message: "Error al crear la orden" });
    }
};

export const modifyOrder = async (req, res) => {
    const { id } = req.params; // ID de la orden
    const { order_details } = req.body || {};

    if (!id) {
        return res.status(400).json({ message: "Falta el ID de la orden" });
    }

    if (!Array.isArray(order_details) || order_details.length === 0) {
        return res.status(400).json({ message: "Debe enviar un array con order_details" });
    }

    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
        // Obtener los detalles actuales de la orden
        const [currentDetails] = await connection.query(
            "SELECT id_product, quantity FROM order_detail WHERE id_order = ?",
            [id]
        );

        // Crear mapas para comparar fácilmente
        const currentMap = new Map(currentDetails.map(d => [d.id_product, d.quantity]));
        const newMap = new Map(order_details.map(d => [d.id_product, d.quantity]));

        // Identificar productos a insertar, actualizar y eliminar
        const toInsert = [];
        const toUpdate = [];
        const toDelete = [];

        for (const [id_product, quantity] of newMap.entries()) {
            if (!currentMap.has(id_product)) {
                // No existía antes → insertar nuevo
                toInsert.push([id, id_product, quantity, new Date(), new Date()]);
            } else if (currentMap.get(id_product) !== quantity) {
                // Existía pero cambió la cantidad → actualizar
                toUpdate.push({ id_product, quantity });
            }
        }

        for (const id_product of currentMap.keys()) {
            if (!newMap.has(id_product)) {
                // Ya no está en el nuevo array → eliminarlo
                toDelete.push(id_product);
            }
        }

        // Ejecutar eliminaciones
        if (toDelete.length > 0) {
            await connection.query(
                "DELETE FROM order_detail WHERE id_order = ? AND id_product IN (?)",
                [id, toDelete]
            );
        }

        // Ejecutar actualizaciones
        for (const { id_product, quantity } of toUpdate) {
            await connection.query(
                "UPDATE order_detail SET quantity = ?, last_update = NOW() WHERE id_order = ? AND id_product = ?",
                [quantity, id, id_product]
            );
        }

        // Ejecutar inserciones
        if (toInsert.length > 0) {
            await connection.query(
                "INSERT INTO order_detail (id_order, id_product, quantity, created_at, last_update) VALUES ?",
                [toInsert]
            );
        }

        await connection.commit();
        connection.release();

        res.json({
            message: "Detalles de la orden modificados correctamente",
            resumen: {
                insertados: toInsert.length,
                actualizados: toUpdate.length,
                eliminados: toDelete.length
            }
        });

    } catch (error) {
        await connection.rollback();
        connection.release();
        console.error("Error al modificar los detalles de la orden:", error);
        res.status(500).json({ message: "Error al modificar los detalles de la orden" });
    }
};

export const modifyOrderItem = async (req, res) => {

};

export const markReadyOrder = async (req, res) => {
    const { id } = req.params;
    const { is_ready_to_prepare } = req.body;

    if (!id) return res.status(400).json({ message: "ID order not found" });
    if (is_ready_to_prepare === undefined)
        return res.status(400).json({ message: "is_ready_to_prepare not found" });

    const connection = await pool.getConnection();
    try {
        // Obtener información de la orden antes de actualizar
        const [orderRows] = await connection.query(
            `SELECT customer_phone, payment_type FROM \`order\` WHERE id = ?`,
            [id]
        );

        const [result] = await connection.query(
            `UPDATE \`order\`
       SET is_ready_to_prepare = ?, last_update = NOW()
       WHERE id = ?`,
            [is_ready_to_prepare, id]
        );

        connection.release();

        if (result.affectedRows === 0)
            return res.status(404).json({ message: "Order not found" });

        // Si se marca como lista y tiene teléfono, enviar WhatsApp
        if (is_ready_to_prepare && orderRows.length > 0 && orderRows[0].customer_phone) {
            sendOrderReadyNotification({
                orderId: id,
                customerPhone: orderRows[0].customer_phone,
                paymentType: orderRows[0].payment_type
            }).catch(err => {
                console.error(`[ORDERS] Error al enviar WhatsApp de orden lista:`, err);
            });
        }

        res.json({ message: "'is_ready_to_prepare' updated" });
    } catch (error) {
        connection.release();
        console.error("Error al updating is_ready_to_prepare:", error);
        res.status(500).json({ message: "Error updating is_ready_to_prepare" });
    }
};

export const markSentOrder = async (req, res) => {
    const { id } = req.params;
    const { is_sent_to_client } = req.body;

    if (!id) return res.status(400).json({ message: "Falta el ID de la orden" });
    if (is_sent_to_client === undefined)
        return res.status(400).json({ message: "Falta el valor de is_sent_to_client" });

    const connection = await pool.getConnection();
    try {
        const [result] = await connection.query(
            `UPDATE \`order\`
       SET is_sent_to_client = ?, last_update = NOW()
       WHERE id = ?`,
            [is_sent_to_client, id]
        );

        connection.release();

        if (result.affectedRows === 0)
            return res.status(404).json({ message: "Orden no encontrada" });

        res.json({ message: "Estado 'is_sent_to_client' actualizado correctamente" });
    } catch (error) {
        connection.release();
        console.error("Error al actualizar is_sent_to_client:", error);
        res.status(500).json({ message: "Error al actualizar is_sent_to_client" });
    }
};

export const updateClientAddress = async (req, res) => {
  const { id } = req.params;
  const {
    id_municipality,
    street,
    exterior_number,
    interior_number,
    reference
  } = req.body;

  if (!id) {
    return res.status(400).json({ message: "Falta el ID del cliente" });
  }

  // Construir campos dinámicamente
  const fields = [];
  const values = [];

  if (id_municipality !== undefined) { fields.push("id_municipality = ?"); values.push(id_municipality); }
  if (street !== undefined) { fields.push("street = ?"); values.push(street); }
  if (exterior_number !== undefined) { fields.push("exterior_number = ?"); values.push(exterior_number); }
  if (interior_number !== undefined) { fields.push("interior_number = ?"); values.push(interior_number); }
  if (reference !== undefined) { fields.push("reference = ?"); values.push(reference); }

  if (fields.length === 0) {
    return res.status(400).json({ message: "No se enviaron campos para actualizar" });
  }

  try {
    const query = `
      UPDATE client 
      SET ${fields.join(", ")}, last_update = NOW()
      WHERE id = ?
    `;
    values.push(id);

    const [result] = await pool.query(query, values);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Cliente no encontrado" });
    }

    res.json({ message: "Dirección del cliente actualizada correctamente" });
  } catch (error) {
    console.error("Error al actualizar dirección del cliente:", error);
    res.status(500).json({ message: "Error al actualizar dirección del cliente" });
  }
};

