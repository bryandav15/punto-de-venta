/**
 * Servicio de MercadoPago para procesamiento de pagos con tarjeta
 *
 * Funciones:
 * - createPaymentPreference(): Crea una preferencia de pago en MercadoPago
 * - verifyPayment(): Verifica el estado de un pago
 * - processWebhookNotification(): Procesa notificaciones del webhook de MercadoPago
 */

import { MercadoPagoConfig, Preference, Payment } from 'mercadopago';
import dotenv from 'dotenv';

dotenv.config();

// Configuración de MercadoPago
const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();

console.log('[MERCADOPAGO SERVICE] Cargando configuración de MercadoPago...');

let client;
if (accessToken && !accessToken.includes('tu_access_token')) {
  try {
    client = new MercadoPagoConfig({
      accessToken: accessToken,
      options: {
        timeout: 5000
      }
    });
    console.log('[MERCADOPAGO SERVICE] Cliente de MercadoPago inicializado correctamente');
  } catch (error) {
    console.error('[MERCADOPAGO SERVICE] Error al inicializar cliente:', error.message);
  }
} else {
  console.warn('[MERCADOPAGO SERVICE] Access Token no configurado. Configura MERCADOPAGO_ACCESS_TOKEN en .env');
}

/**
 * Crea una preferencia de pago en MercadoPago
 * @param {Object} orderData - Datos de la orden
 * @param {number} orderData.orderId - ID temporal de la orden (o 0 si aún no se crea)
 * @param {string} orderData.customerName - Nombre del cliente
 * @param {string} orderData.customerPhone - Teléfono del cliente
 * @param {string} orderData.customerEmail - Email del cliente (opcional)
 * @param {number} orderData.total - Total a cobrar
 * @param {Array} orderData.items - Items de la orden
 * @param {string} orderData.paymentType - Tipo de pago (delivery_card, pickup_card)
 * @returns {Promise<Object>} Objeto con {success, preferenceId, initPoint, error}
 */
export const createPaymentPreference = async (orderData) => {
  if (!client) {
    console.error('[MERCADOPAGO] Servicio no configurado');
    return { success: false, error: 'Servicio de pago no configurado' };
  }

  try {
    const { orderId, customerName, customerPhone, customerEmail, total, items, paymentType } = orderData;

    console.log(`[MERCADOPAGO] Creando preferencia de pago para orden #${orderId}`);

    // Construir items para MercadoPago
    const mpItems = items.map(item => ({
      id: String(item.id),
      title: item.name || `Producto #${item.id}`,
      description: item.description || '',
      quantity: item.quantity,
      unit_price: Number(item.price),
      currency_id: 'MXN'
    }));

    // Datos del pagador
    const payer = {
      name: customerName,
      phone: {
        number: customerPhone
      }
    };

    if (customerEmail) {
      payer.email = customerEmail;
    }

    // URLs de retorno
    const baseUrl = process.env.BASE_URL || 'http://localhost:3000';
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5500';

    // Crear preferencia
    const preference = new Preference(client);
    const preferenceData = {
      items: mpItems,
      payer: payer,
      back_urls: {
        //success: `${frontendUrl}/html/punto_de_venta/payment_success.html`,
        //failure: `${frontendUrl}/html/punto_de_venta/payment_failure.html`,
        //pending: `${frontendUrl}/html/punto_de_venta/payment_pending.html`

	success: `${frontendUrl}/payment_success.html`,
	failure: `${frontendUrl}/payment_failure.html`,
	pending: `${frontendUrl}/payment_pending.html`

      },
      auto_return: 'approved',
      notification_url: `${baseUrl}/api/payment/webhook`,
      external_reference: JSON.stringify({
        orderId: orderId,
        paymentType: paymentType,
        customerPhone: customerPhone,
        customerName: customerName
      }),
      statement_descriptor: 'TAO FU RESTAURANT',
      payment_methods: {
        excluded_payment_types: [
          { id: 'ticket' },
          { id: 'atm' }
        ],
        installments: 1
      }
    };

    const response = await preference.create({ body: preferenceData });

    console.log(`[MERCADOPAGO] Preferencia creada exitosamente - ID: ${response.id}`);

    return {
      success: true,
      preferenceId: response.id,
      initPoint: response.init_point,
      sandboxInitPoint: response.sandbox_init_point
    };

  } catch (error) {
    console.error('[MERCADOPAGO] Error al crear preferencia:', error);
    return {
      success: false,
      error: error.message || 'Error al crear preferencia de pago'
    };
  }
};

/**
 * Verifica el estado de un pago en MercadoPago
 * @param {string} paymentId - ID del pago en MercadoPago
 * @returns {Promise<Object>} Información del pago
 */
export const verifyPayment = async (paymentId) => {
  if (!client) {
    console.error('[MERCADOPAGO] Servicio no configurado');
    return { success: false, error: 'Servicio de pago no configurado' };
  }

  try {
    console.log(`[MERCADOPAGO] Verificando pago ID: ${paymentId}`);

    const payment = new Payment(client);
    const paymentData = await payment.get({ id: paymentId });

    console.log(`[MERCADOPAGO] Pago verificado - Estado: ${paymentData.status}`);

    return {
      success: true,
      status: paymentData.status,
      statusDetail: paymentData.status_detail,
      transactionAmount: paymentData.transaction_amount,
      externalReference: paymentData.external_reference,
      paymentMethodId: paymentData.payment_method_id,
      paymentTypeId: paymentData.payment_type_id,
      cardLastFourDigits: paymentData.card?.last_four_digits,
      dateApproved: paymentData.date_approved
    };

  } catch (error) {
    console.error('[MERCADOPAGO] Error al verificar pago:', error);
    return {
      success: false,
      error: error.message || 'Error al verificar pago'
    };
  }
};

/**
 * Procesa una notificación del webhook de MercadoPago
 * @param {Object} notification - Datos de la notificación
 * @returns {Promise<Object>} Información procesada
 */
export const processWebhookNotification = async (notification) => {
  if (!client) {
    console.error('[MERCADOPAGO] Servicio no configurado');
    return { success: false, error: 'Servicio de pago no configurado' };
  }

  try {
    const { type, data } = notification;

    console.log(`[MERCADOPAGO] Procesando notificación tipo: ${type}`);

    // Solo procesamos notificaciones de pagos
    if (type === 'payment') {
      const paymentId = data.id;
      const paymentInfo = await verifyPayment(paymentId);

      if (paymentInfo.success) {
        return {
          success: true,
          action: 'payment_verified',
          paymentId: paymentId,
          status: paymentInfo.status,
          externalReference: paymentInfo.externalReference
        };
      } else {
        return {
          success: false,
          error: 'Error al verificar pago desde webhook'
        };
      }
    }

    return {
      success: true,
      action: 'ignored',
      message: `Tipo de notificación ${type} no procesado`
    };

  } catch (error) {
    console.error('[MERCADOPAGO] Error al procesar webhook:', error);
    return {
      success: false,
      error: error.message || 'Error al procesar notificación'
    };
  }
};

/**
 * Verifica si el servicio de MercadoPago está configurado correctamente
 * @returns {boolean}
 */
export const isMercadoPagoConfigured = () => {
  return !!client;
};
