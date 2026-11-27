/**
 * Script de prueba para verificar la configuración de WhatsApp/Twilio
 *
 * Uso:
 *   node test_whatsapp.js
 */

import dotenv from 'dotenv';
import { sendNewOrderNotification, sendOrderConfirmationToClient, verifyWhatsAppService } from './services/whatsapp.service.js';

dotenv.config();

async function testWhatsAppIntegration() {
  console.log('\n=== TEST DE INTEGRACIÓN WHATSAPP ===\n');

  // 1. Verificar variables de entorno
  console.log('1. Verificando variables de entorno...');
  const requiredVars = [
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_WHATSAPP_NUMBER',
    'ADMIN_WHATSAPP_NUMBER'
  ];

  let allConfigured = true;
  requiredVars.forEach(varName => {
    const value = process.env[varName];
    if (!value || value.includes('tu_') || value.includes('aqui')) {
      console.log(`   ❌ ${varName}: NO CONFIGURADO`);
      allConfigured = false;
    } else {
      console.log(`   ✅ ${varName}: Configurado`);
    }
  });

  if (!allConfigured) {
    console.log('\n⚠️  Algunas variables no están configuradas.');
    console.log('   Edita el archivo node/.env con tus credenciales de Twilio.\n');
    console.log('   Consulta INSTRUCCIONES_WHATSAPP_TWILIO.md para más información.\n');
    return;
  }

  console.log('   ✅ Todas las variables están configuradas\n');

  // 2. Verificar servicio de Twilio
  console.log('2. Verificando conexión con Twilio...');
  const isServiceOk = await verifyWhatsAppService();

  if (!isServiceOk) {
    console.log('   ❌ No se pudo conectar con Twilio');
    console.log('   Verifica que tus credenciales sean correctas.\n');
    return;
  }

  console.log('   ✅ Conexión con Twilio exitosa\n');

  // 3. Enviar mensaje de prueba al administrador
  console.log('3. Enviando mensaje de prueba al administrador...');
  console.log(`   Enviando a: ${process.env.ADMIN_WHATSAPP_NUMBER}`);

  const testOrderData = {
    orderId: 999,
    customerPhone: '5512345678',
    customerName: 'Cliente de Prueba',
    total: 250.00,
    paymentType: 'delivery_card',
    items: [
      { name: 'Rollo Primavera', quantity: 2 },
      { name: 'Arroz Frito', quantity: 1 }
    ]
  };

  try {
    const result = await sendNewOrderNotification(testOrderData);

    if (result.success) {
      console.log(`   ✅ Mensaje enviado correctamente!`);
      console.log(`   SID: ${result.messageSid}\n`);
      console.log('   Revisa tu WhatsApp para ver el mensaje de prueba.\n');
    } else {
      console.log(`   ❌ Error al enviar mensaje: ${result.error}\n`);
    }
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}\n`);
  }

  // 4. Información importante
  console.log('=== IMPORTANTE ===\n');
  console.log('Para recibir mensajes en el Sandbox de Twilio:');
  console.log('1. Abre WhatsApp');
  console.log('2. Envía un mensaje al número del Sandbox');
  console.log('3. El mensaje debe ser: join <tu-codigo-unico>');
  console.log('4. Recibirás una confirmación\n');
  console.log('Consulta INSTRUCCIONES_WHATSAPP_TWILIO.md para más detalles.\n');

  console.log('=== FIN DEL TEST ===\n');
}

// Ejecutar test
testWhatsAppIntegration().catch(err => {
  console.error('Error en el test:', err);
  process.exit(1);
});
