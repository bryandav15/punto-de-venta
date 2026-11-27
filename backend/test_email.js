import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

// Cargar variables de entorno
dotenv.config({ path: '../.env' });

console.log('🔍 Verificando configuración de email...\n');

// Mostrar configuración (ocultando parte de la contraseña)
const emailUser = process.env.EMAIL_USER;
const emailPass = process.env.EMAIL_PASS;

console.log('📧 Email configurado:', emailUser);
console.log('🔑 Contraseña longitud:', emailPass ? emailPass.length : 0, 'caracteres');
console.log('🔑 Contraseña (primeros 4):', emailPass ? emailPass.substring(0, 4) + '***' : 'NO CONFIGURADA');
console.log('🔑 Contraseña (últimos 4):', emailPass ? '***' + emailPass.substring(emailPass.length - 4) : 'NO CONFIGURADA');
console.log('🔑 Tiene espacios:', emailPass ? emailPass.includes(' ') : false);
console.log('🔑 Tiene saltos de línea:', emailPass ? emailPass.includes('\n') || emailPass.includes('\r') : false);
console.log('\n');

if (!emailUser || !emailPass) {
  console.error('❌ ERROR: EMAIL_USER o EMAIL_PASS no están configurados en el .env');
  process.exit(1);
}

// Crear transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: emailUser,
    pass: emailPass
  },
  debug: true, // Activar debug
  logger: true // Activar logs
});

console.log('🔄 Verificando conexión con Gmail...\n');

try {
  await transporter.verify();
  console.log('\n✅ ¡CONEXIÓN EXITOSA! El servicio de email está configurado correctamente.\n');

  // Intentar enviar un email de prueba
  console.log('📤 Enviando email de prueba...\n');

  const info = await transporter.sendMail({
    from: `"Tao Fu - Test" <${emailUser}>`,
    to: emailUser, // Enviar a sí mismo
    subject: '✅ Test de Email - Tao Fu',
    text: 'Este es un email de prueba. Si lo recibiste, el sistema de email funciona correctamente.',
    html: `
      <div style="font-family: Arial; padding: 20px; background: #f4f4f4;">
        <div style="background: white; padding: 30px; border-radius: 10px;">
          <h2 style="color: #ff6b35;">✅ Test Exitoso</h2>
          <p>Este es un email de prueba desde el sistema de Tao Fu.</p>
          <p>Si recibiste este mensaje, significa que el sistema de email está funcionando correctamente.</p>
          <hr style="border: 1px solid #eee; margin: 20px 0;">
          <small style="color: #666;">Fecha: ${new Date().toLocaleString()}</small>
        </div>
      </div>
    `
  });

  console.log('\n✅ ¡EMAIL ENVIADO EXITOSAMENTE!');
  console.log('📨 Message ID:', info.messageId);
  console.log('📬 Revisa tu bandeja de entrada:', emailUser);
  console.log('\n🎉 El sistema de email está funcionando correctamente.\n');

} catch (error) {
  console.error('\n❌ ERROR AL VERIFICAR/ENVIAR EMAIL:\n');
  console.error('Tipo de error:', error.code);
  console.error('Mensaje:', error.message);

  if (error.code === 'EAUTH') {
    console.error('\n🔧 PROBLEMA DE AUTENTICACIÓN:');
    console.error('1. Verifica que la contraseña de aplicación sea correcta');
    console.error('2. Asegúrate de que la verificación en 2 pasos esté activada en Gmail');
    console.error('3. Genera una nueva contraseña de aplicación en: https://myaccount.google.com/apppasswords');
    console.error('4. Copia la contraseña SIN espacios (16 caracteres)');
    console.error('5. Actualiza EMAIL_PASS en el archivo .env');
    console.error('6. Reinicia el servidor Node.js');
  } else if (error.code === 'ESOCKET') {
    console.error('\n🔧 PROBLEMA DE CONEXIÓN:');
    console.error('1. Verifica tu conexión a Internet');
    console.error('2. Revisa si hay un firewall bloqueando el puerto 587/465');
    console.error('3. Intenta usar un VPN si estás en una red restringida');
  }

  console.error('\n📖 Más información en: https://support.google.com/mail/?p=BadCredentials\n');
  process.exit(1);
}
