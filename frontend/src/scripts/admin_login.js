import { login } from '../services/api.service.js';

document.addEventListener("DOMContentLoaded", () => {
  // Enlace de recuperar contraseña
  document.getElementById('forgotPasswordLink')?.addEventListener('click', function(e) {
    e.preventDefault();
    navigateTo(ROUTES.auth.recoverPassword);
  });
});

document.getElementById('adminLoginForm').addEventListener('submit', async function(e) {
  e.preventDefault();

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value.trim();

  try {
    // Llamada al backend
    const data = await login(email, password);

    // Guardar token y datos de usuario
    localStorage.setItem('jwt_token', data.token);
    localStorage.setItem('admin_user', JSON.stringify(data.user));

    showNotification('Inicio de sesión exitoso', 'success');

    setTimeout(() => {
      navigateTo(ROUTES.admin.dashboard);
    }, 1500);

  } catch (error) {
    showNotification(error.message, 'error');
  }
});

// ==== FUNCIÓN DE NOTIFICACIÓN ====
function showNotification(msg, type) {
  const old = document.querySelector('.notification');
  if (old) old.remove();

  const n = document.createElement('div');
  n.className = `notification ${type}`;
  n.textContent = msg;
  document.body.appendChild(n);

  setTimeout(() => n.remove(), 3000);
}

// ==== RECUPERACIÓN DE CONTRASEÑA ====
const API_URL = 'https://puntodeventa.sandbox.softitlan.com';

// Abrir modal de recuperación
document.getElementById('forgotPasswordLink').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('forgotPasswordModal').classList.add('active');
});

// Cerrar modal
function closeForgotPasswordModal() {
  document.getElementById('forgotPasswordModal').classList.remove('active');
  document.getElementById('resetEmail').value = '';
}
window.closeForgotPasswordModal = closeForgotPasswordModal;

// Enviar código de recuperación
document.getElementById('forgotPasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = document.getElementById('resetEmail').value.trim();

  try {
    const response = await fetch(`${API_URL}/api/admin/password/request-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const data = await response.json();

    if (response.ok) {
      alert('Se ha enviado un código de recuperación a tu correo. Revisa tu bandeja de entrada.');
      localStorage.setItem('resetEmail', email);
      window.location.href = 'reset_password.html';
    } else {
      alert('' + (data.message || 'Error al enviar el código'));
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Error de conexión. Intenta de nuevo.');
  }
});
