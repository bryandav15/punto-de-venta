import nodemailer from 'nodemailer';

// Limpiar variables de entorno (eliminar espacios y saltos de línea)
const emailUser = process.env.EMAIL_USER?.trim();
const emailPass = process.env.EMAIL_PASS?.trim();

// Debug: Verificar variables de entorno al cargar el módulo
console.log('[EMAIL SERVICE] Cargando configuración de email...');
console.log('EMAIL_USER:', emailUser || 'NO CONFIGURADO');
console.log('EMAIL_PASS length:', emailPass?.length || 0);
console.log('EMAIL_PASS (primeros 4):', emailPass ? emailPass.substring(0, 4) + '***' : 'NO CONFIGURADO');
console.log('EMAIL_PASS (últimos 4):', emailPass ? '***' + emailPass.substring(emailPass.length - 4) : 'NO CONFIGURADO');

// Configuración del transporter (Gmail como ejemplo)
// Para producción, usa variables de entorno
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: emailUser || 'tu-email@gmail.com',
    pass: emailPass || 'tu-contraseña-de-aplicación'
  }
});

/**
 * Envía email de bienvenida a nuevo administrador
 */
export const sendWelcomeEmail = async (adminData) => {
  const { email, name, lastname, password } = adminData;

  const mailOptions = {
    from: '"Tao Fu - Cocina Oriental" <noreply@taofu.com>',
    to: email,
    subject: 'Bienvenido como Administrador - Tao Fu',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #ff6b35 0%, #f7931e 100%); padding: 30px; text-align: center; color: white; }
          .content { padding: 30px; color: #333; }
          .credentials { background: #f9f9f9; padding: 20px; border-left: 4px solid #ff6b35; margin: 20px 0; }
          .footer { background: #f4f4f4; padding: 20px; text-align: center; font-size: 12px; color: #666; }
          .btn { display: inline-block; background: linear-gradient(135deg, #ff6b35 0%, #f7931e 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; margin-top: 20px; }
          .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>TAO FU</h1>
            <p>Cocina Oriental</p>
          </div>
          <div class="content">
            <h2>¡Bienvenido, ${name} ${lastname}!</h2>
            <p>Has sido registrado como <strong>Administrador</strong> en el sistema de Tao Fu - Cocina Oriental.</p>

            <div class="credentials">
              <h3>Tus credenciales de acceso:</h3>
              <p><strong>Email:</strong> ${email}</p>
              <p><strong>Contraseña:</strong> ${password}</p>
            </div>

            <div class="warning">
              <strong>Importante:</strong> Por seguridad, te recomendamos cambiar tu contraseña después del primer inicio de sesión.
            </div>

            <p>Si olvidaste tu contraseña, puedes recuperarla usando la opción "¿Olvidaste tu contraseña?" en la página de inicio de sesión.</p>
          </div>
          <div class="footer">
            <p>Este es un correo automático, por favor no responder.</p>
            <p>&copy; 2024 Tao Fu - Cocina Oriental. Todos los derechos reservados.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('[EMAIL] Email de bienvenida enviado:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EMAIL] Error al enviar email de bienvenida:', error);
    throw error;
  }
};

/**
 * Envía email con código de recuperación de contraseña
 */
export const sendPasswordResetEmail = async (email, resetCode) => {
  const mailOptions = {
    from: '"Tao Fu - Cocina Oriental" <noreply@taofu.com>',
    to: email,
    subject: 'Recuperación de Contraseña - Tao Fu',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          .header { background: linear-gradient(135deg, #ff6b35 0%, #f7931e 100%); padding: 30px; text-align: center; color: white; }
          .content { padding: 30px; color: #333; }
          .code-box { background: #f9f9f9; padding: 30px; text-align: center; margin: 20px 0; border-radius: 10px; border: 2px dashed #ff6b35; }
          .code { font-size: 36px; font-weight: bold; color: #ff6b35; letter-spacing: 10px; }
          .footer { background: #f4f4f4; padding: 20px; text-align: center; font-size: 12px; color: #666; }
          .btn { display: inline-block; background: linear-gradient(135deg, #ff6b35 0%, #f7931e 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; margin-top: 20px; }
          .warning { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Recuperación de Contraseña</h1>
          </div>
          <div class="content">
            <h2>Código de Verificación</h2>
            <p>Has solicitado recuperar tu contraseña. Usa el siguiente código de verificación:</p>

            <div class="code-box">
              <div class="code">${resetCode}</div>
            </div>

            <div class="warning">
              <strong>Importante:</strong> Este código expira en 15 minutos. Si no solicitaste este cambio, ignora este correo.
            </div>

            <p>Ingresa este código en la página de recuperación de contraseña para continuar.</p>
          </div>
          <div class="footer">
            <p>Este es un correo automático, por favor no responder.</p>
            <p>&copy; 2024 Tao Fu - Cocina Oriental. Todos los derechos reservados.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('[EMAIL] Email de recuperación enviado:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EMAIL] Error al enviar email de recuperación:', error);
    throw error;
  }
};

/**
 * Verifica la configuración del servicio de email
 */
export const verifyEmailService = async () => {
  try {
    await transporter.verify();
    console.log('[EMAIL] Servicio de email configurado correctamente');
    return true;
  } catch (error) {
    console.error('[EMAIL] Error en la configuración del servicio de email:', error);
    return false;
  }
};
