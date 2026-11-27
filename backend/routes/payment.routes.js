/**
 * Rutas de Pagos con MercadoPago
 */

import { Router } from 'express';
import { createPreference, webhook, verifyPaymentStatus, confirmOrder } from '../controllers/payment.controller.js';

const router = Router();

// POST /payment/create-preference - Crea una preferencia de pago
router.post('/create-preference', createPreference);

// POST /payment/webhook - Recibe notificaciones de MercadoPago
router.post('/webhook', webhook);

// GET /payment/verify/:paymentId - Verifica el estado de un pago
router.get('/verify/:paymentId', verifyPaymentStatus);

// POST /payment/confirm-order - Crea orden después de pago exitoso
router.post('/confirm-order', confirmOrder);

export default router;
