/**
 * Controlador de Pagos con MercadoPago
 *
 * Endpoints:
 * - POST /payment/create-preference - Crea una preferencia de pago
 * - POST /payment/webhook - Recibe notificaciones de MercadoPago
 * - GET /payment/verify/:paymentId - Verifica el estado de un pago
 */

import { createPaymentPreference, verifyPayment, processWebhookNotification, isMercadoPagoConfigured } from '../services/mercadopago.service.js';
import { pool } from '../db/configdb.conf.js';
import { sendNewOrderNotification, sendOrderConfirmationToClient } from '../services/whatsapp.service.js';

/**
 * Crea una preferencia de pago en MercadoPago
 * POST /payment/create-preference
 *
 * Body:
 * {
 *   customerName: string,
 *   customerPhone: string,
 *   customerEmail: string (opcional),
 *   total: number,
 *   items: [{ id, name, description, quantity, price }],
 *   paymentType: string ('delivery_card' | 'pickup_card'),
 *   orderDetails: [{ id_product, quantity }] - Para crear orden después
 * }
 */
export const createPreference = async (req, res) => {
  try {
    if (!isMercadoPagoConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Servicio de pago no configurado. Configura MERCADOPAGO_ACCESS_TOKEN en .env'
      });
    }

    const {
      customerName,
      customerPhone,
      customerEmail,
      total,
      items,
      paymentType,
      orderDetails
    } = req.body;

    // Validaciones
    if (!customerName || !customerPhone || !total || !items || !paymentType) {
      return res.status(400).json({
        success: false,
        message: 'Faltan datos requeridos: customerName, customerPhone, total, items, paymentType'
      });
    }

    console.log('[PAYMENT] Creando preferencia de pago', {
      customerName,
      customerPhone,
      total,
      itemsCount: items.length,
      paymentType
    });

    // Crear preferencia en MercadoPago
    const preferenceData = {
      orderId: 0, // Se creará la orden después del pago exitoso
      customerName,
      customerPhone,
      customerEmail,
      total,
      items,
      paymentType
    };

    const result = await createPaymentPreference(preferenceData);

    if (result.success) {
      // Guardar preferenceId temporalmente en sesión o cache para crear la orden después
      // Por ahora, el frontend deberá guardar los orderDetails para enviarlos después del pago

      console.log('[PAYMENT] Preferencia creada exitosamente:', result.preferenceId);

      return res.status(200).json({
        success: true,
        preferenceId: result.preferenceId,
        initPoint: result.initPoint,
        sandboxInitPoint: result.sandboxInitPoint
      });
    } else {
      console.error('[PAYMENT] Error al crear preferencia:', result.error);
      return res.status(500).json({
        success: false,
        message: result.error
      });
    }

  } catch (error) {
    console.error('[PAYMENT] Error en createPreference:', error);
    return res.status(500).json({
      success: false,
      message: 'Error interno al crear preferencia de pago'
    });
  }
};

/**
 * Webhook para recibir notificaciones de MercadoPago
 * POST /payment/webhook
 *
 * MercadoPago envía notificaciones automáticamente cuando cambia el estado de un pago
 */
export const webhook = async (req, res) => {
  try {
    console.log('[PAYMENT WEBHOOK] Notificación recibida:', req.body);

    const notification = req.body;

    // Procesar notificación
    const result = await processWebhookNotification(notification);

    if (result.success && result.action === 'payment_verified') {
      // Si el pago fue aprobado, crear la orden en la base de datos
      if (result.status === 'approved') {
        console.log('[PAYMENT WEBHOOK] Pago aprobado, procesando orden...');

        // Parsear external_reference para obtener datos de la orden
        let externalRef;
        try {
          externalRef = JSON.parse(result.externalReference);
        } catch (e) {
          console.error('[PAYMENT WEBHOOK] Error al parsear external_reference:', e);
          return res.status(200).send('OK'); // Responder OK de todos modos
        }

        const { orderId, paymentType, customerPhone, customerName } = externalRef;

        console.log('[PAYMENT WEBHOOK] Datos de orden:', {
          orderId,
          paymentType,
          customerPhone,
          customerName
        });

        // TODO: Aquí deberíamos crear la orden en la base de datos
        // Sin embargo, necesitamos los order_details que no están en external_reference
        // Posible solución:
        // 1. Guardar una "pre-orden" con los items antes de ir a pagar
        // 2. Confirmar la pre-orden aquí cuando el pago es exitoso
        // Por ahora solo logueamos

        console.log('[PAYMENT WEBHOOK] ⚠️ Orden no creada automáticamente. Requiere implementar pre-orden');
      }
    }

    // Siempre responder 200 OK a MercadoPago
    return res.status(200).send('OK');

  } catch (error) {
    console.error('[PAYMENT WEBHOOK] Error:', error);
    // Igualmente responder OK para que MercadoPago no reintente
    return res.status(200).send('OK');
  }
};

/**
 * Verifica el estado de un pago
 * GET /payment/verify/:paymentId
 *
 * Params:
 * - paymentId: ID del pago en MercadoPago
 */
export const verifyPaymentStatus = async (req, res) => {
  try {
    const { paymentId } = req.params;

    if (!paymentId) {
      return res.status(400).json({
        success: false,
        message: 'paymentId es requerido'
      });
    }

    console.log(`[PAYMENT] Verificando estado del pago: ${paymentId}`);

    const result = await verifyPayment(paymentId);

    if (result.success) {
      return res.status(200).json({
        success: true,
        payment: {
          status: result.status,
          statusDetail: result.statusDetail,
          amount: result.transactionAmount,
          cardLastFourDigits: result.cardLastFourDigits,
          dateApproved: result.dateApproved
        }
      });
    } else {
      return res.status(500).json({
        success: false,
        message: result.error
      });
    }

  } catch (error) {
    console.error('[PAYMENT] Error en verifyPaymentStatus:', error);
    return res.status(500).json({
      success: false,
      message: 'Error interno al verificar pago'
    });
  }
};

/**
 * Crea una orden después de un pago exitoso
 * POST /payment/confirm-order
 *
 * Body:
 * {
 *   paymentId: string - ID del pago en MercadoPago
 *   customerName: string
 *   customerPhone: string
 *   paymentType: string
 *   total: number
 *   orderDetails: [{ id_product, quantity }]
 * }
 */
export const confirmOrder = async (req, res) => {
  try {
    const {
      paymentId,
      customerName,
      customerPhone,
      paymentType,
      total,
      orderDetails
    } = req.body;

    // Validaciones
    if (!paymentId || !customerName || !customerPhone || !paymentType || !total || !orderDetails) {
      return res.status(400).json({
        success: false,
        message: 'Faltan datos requeridos'
      });
    }

    console.log(`[PAYMENT] Confirmando orden para pago: ${paymentId}`);

    // Verificar que el pago esté aprobado con MercadoPago
    const paymentVerification = await verifyPayment(paymentId);

    if (!paymentVerification.success) {
      return res.status(500).json({
        success: false,
        message: 'Error al verificar pago'
      });
    }

    if (paymentVerification.status !== 'approved') {
      return res.status(400).json({
        success: false,
        message: `El pago no está aprobado. Estado actual: ${paymentVerification.status}`
      });
    }

    const cardLastDigits = paymentVerification.cardLastFourDigits || '0000';

    // Crear orden en la base de datos
    const orderDate = new Date().toISOString().slice(0, 19).replace('T', ' ');

    const [orderResult] = await pool.query(
      `INSERT INTO \`order\`
      (id_client, customer_phone, customer_name, order_date, payment_type, total, card_last_digit, is_ready_to_prepare, is_sent_to_client, paid_with_card, mercadopago_payment_id, last_update)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [1, customerPhone, customerName, orderDate, paymentType, total, cardLastDigits, false, false, true, paymentId]);

    const orderId = orderResult.insertId;
    console.log(`[PAYMENT] Orden creada con ID: ${orderId}`);

    // Insertar detalles de la orden
    for (const detail of orderDetails) {
      await pool.query(
        `INSERT INTO order_detail (id_order, id_product, quantity) VALUES (?, ?, ?)`,
        [orderId, detail.id_product, detail.quantity]
      );
    }

    console.log(`[PAYMENT] ${orderDetails.length} productos agregados a la orden ${orderId}`);

    // Obtener información de los productos para WhatsApp
    const productIds = orderDetails.map(d => d.id_product);
    const [products] = await pool.query(
      `SELECT id, name FROM product WHERE id IN (${productIds.join(',')})`,
      []
    );

    const productsMap = {};
    products.forEach(p => {
      productsMap[p.id] = p.name;
    });

    const productsForWhatsApp = orderDetails.map(detail => ({
      name: productsMap[detail.id_product] || `Producto #${detail.id_product}`,
      quantity: detail.quantity
    }));

    // Enviar notificaciones de WhatsApp
    if (customerPhone) {
      sendNewOrderNotification({
        orderId,
        customerPhone,
        customerName,
        total,
        paymentType,
        items: productsForWhatsApp
      }).catch(err => console.error(`[PAYMENT] Error al enviar WhatsApp admin:`, err));

      sendOrderConfirmationToClient({
        orderId,
        customerPhone,
        total,
        paymentType
      }).catch(err => console.error(`[PAYMENT] Error al enviar WhatsApp cliente:`, err));
    }

    return res.status(200).json({
      success: true,
      orderId,
      message: 'Orden creada exitosamente'
    });

  } catch (error) {
    console.error('[PAYMENT] Error en confirmOrder:', error);
    return res.status(500).json({
      success: false,
      message: 'Error interno al confirmar orden'
    });
  }
};
