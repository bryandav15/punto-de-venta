const API_URL = 'https://puntodeventa.sandbox.softitlan.com';

// Verificar si hay email en localStorage
const email = localStorage.getItem('resetEmail');
if (!email) {
  alert('Sesión expirada. Por favor solicita un nuevo código.');
  window.location.href = 'admin_login.html';
}

// Obtener código de URL si viene del email
const urlParams = new URLSearchParams(window.location.search);
const codeFromUrl = urlParams.get('code');
if (codeFromUrl) {
  document.getElementById('resetCode').value = codeFromUrl;
}

// Procesar cambio de contraseña
document.getElementById('resetPasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const code = document.getElementById('resetCode').value.trim();
  const newPassword = document.getElementById('newPassword').value.trim();
  const confirmPassword = document.getElementById('confirmPassword').value.trim();

  // Validaciones
  if (newPassword !== confirmPassword) {
    alert('Las contraseñas no coinciden');
    return;
  }

  if (newPassword.length < 4) {
    alert('La contraseña debe tener al menos 4 caracteres');
    return;
  }

  try {
    const response = await fetch(`${API_URL}/api/admin/password/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        code,
        newPassword
      })
    });

    const data = await response.json();

    if (response.ok) {
      alert('Contraseña actualizada correctamente. Ahora puedes iniciar sesión.');
      localStorage.removeItem('resetEmail');
      window.location.href = 'admin_login.html';
    } else {
      alert('' + (data.message || 'Error al cambiar la contraseña'));
    }
  } catch (error) {
    console.error('Error:', error);
    alert('Error de conexión. Intenta de nuevo.');
  }
});
