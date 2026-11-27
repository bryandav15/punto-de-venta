import dotenv from 'dotenv';
dotenv.config();

const N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'https://n8n.vantus.site/webhook/whatsapp';
const ADMIN_PHONE = process.env.ADMIN_WHATSAPP_NUMBER || '2411905036';

console.log('[WHATSAPP SERVICE] Usando n8n + WAHA');

const sendMessage = async (numero, mensaje) => {
  try {
    const response = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero, mensaje })
    });
    const data = await response.json();
    console.log('[WHATSAPP] Mensaje enviado:', data);
    return { success: true };
  } catch (error) {
    console.error('[WHATSAPP] Error:', error.message);
    return { success: false, error: error.message };
  }
};

export const sendNewOrderNotification = async (orderData) => {
  const { orderId, customerPhone, customerName, total, paymentType, items, address } = orderData;

  const paymentTypeText = {
    'pickup_cash': 'Recoger en local - Efectivo',
    'pickup_card': 'Recoger en local - Tarjeta',
    'delivery_cash': 'Delivery - Efectivo',
    'delivery_card': 'Delivery - Tarjeta'
  }[paymentType] || paymentType;

  let mensaje = `*NUEVA ORDEN #${orderId}*\n\n`;
  mensaje += `*Tipo:* ${paymentTypeText}\n`;
  mensaje += `*Total:* $${total.toFixed(2)}\n`;
  if (customerName) mensaje += `*Cliente:* ${customerName}\n`;
  if (customerPhone) mensaje += `*Teléfono:* ${customerPhone}\n`;
  if (items?.length > 0) {
    mensaje += `\n*Productos:*\n`;
    items.forEach(item => { mensaje += `- ${item.name} x${item.quantity}\n`; });
  }
  if (address) mensaje += `\n*Dirección:* ${address}\n`;
  mensaje += `\n_Recibido desde el sistema de punto de venta_`;

  return sendMessage(ADMIN_PHONE, mensaje);
};

export const sendOrderConfirmationToClient = async (orderData) => {
  const { customerPhone, total, paymentType } = orderData;
  if (!customerPhone) return { success: false, error: 'Sin teléfono del cliente' };

  const paymentTypeText = {
    'pickup_cash': 'Recoger en local - Pago en efectivo',
    'pickup_card': 'Recoger en local - Pago con tarjeta',
    'delivery_cash': 'Delivery - Pago en efectivo',
    'delivery_card': 'Delivery - Pago con tarjeta'
  }[paymentType] || paymentType;

  const mensaje = `Hola! Tu pedido ha sido recibido.\n\n` +
    `*Total:* $${total.toFixed(2)}\n` +
    `*Entrega:* ${paymentTypeText}\n\n` +
    `Te notificaremos cuando esté listo.\n\n` +
    `_Tao Fu - Cocina Oriental_`;

  const numero = customerPhone.replace(/\D/g, '');
  return sendMessage(numero, mensaje);
};

export const sendOrderReadyNotification = async (orderData) => {
  const { orderId, customerPhone, paymentType } = orderData;
  if (!customerPhone) return { success: false, error: 'Sin teléfono del cliente' };

  const isPickup = paymentType?.includes('pickup');
  const mensaje = isPickup
    ? `Tu pedido #${orderId} está listo para recoger!\n\n_Tao Fu - Cocina Oriental_`
    : `Tu pedido #${orderId} está en camino!\n\n_Tao Fu - Cocina Oriental_`;

  const numero = customerPhone.replace(/\D/g, '');
  return sendMessage(numero, mensaje);
};

export const verifyWhatsAppService = async () => true;

