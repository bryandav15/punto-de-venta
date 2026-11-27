const API_URL = 'https://puntodeventa.sandbox.softitlan.com';

document.addEventListener("DOMContentLoaded", () => {
  // Enlace volver al dashboard
  document.getElementById('backToDashboard')?.addEventListener('click', function(e) {
    e.preventDefault();
    navigateTo(ROUTES.admin.dashboard);
  });
});

document.getElementById("createProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const name = document.getElementById("firstName").value.trim();
  const lastname = document.getElementById("lastName").value.trim();
  const email = document.getElementById("email").value.trim();
  const confirmEmail = document.getElementById("confirmEmail").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const password = document.getElementById("password").value.trim();
  const confirmPass = document.getElementById("confirmPassword").value.trim();

  // Validaciones
  if (email !== confirmEmail) return showNotification("Los correos no coinciden", "error");
  if (password !== confirmPass) return showNotification("Las contraseñas no coinciden", "error");
  if (password.length < 4) return showNotification("La contraseña debe tener al menos 4 caracteres", "error");

  // Mostrar loading
  showLoading();

  try {
    // Obtener token del localStorage (intentar ambos nombres por compatibilidad)
    const token = localStorage.getItem('jwt_token') || localStorage.getItem('token');

    if (!token) {
      throw new Error('No hay sesión activa. Por favor inicia sesión nuevamente.');
    }

    // Crear administrador en el backend
    const response = await fetch(`${API_URL}/api/admin/profiles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        name,
        lastname,
        email,
        phone,
        password
      })
    });

    const data = await response.json();

    hideLoading();

    if (!response.ok) {
      throw new Error(data.message || 'Error al crear administrador');
    }

    console.log('Administrador creado:', data);
    showNotification("Administrador creado. Se ha enviado un email con las credenciales.", "success");

    // Esperar 3 segundos antes de redirigir
    setTimeout(() => {
      navigateTo(ROUTES.admin.profiles);
    }, 3000);

  } catch (error) {
    hideLoading();
    console.error('Error:', error);
    showNotification(error.message, "error");
  }
});

function showNotification(msg, type) {
  const old = document.querySelector(".notification");
  if (old) old.remove();

  const n = document.createElement("div");
  n.className = `notification ${type}`;
  n.textContent = msg;

  // Estilos inline para la notificación
  n.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 25px;
    border-radius: 10px;
    color: white;
    font-weight: bold;
    z-index: 9999;
    animation: slideInRight 0.3s ease-out;
    box-shadow: 0 5px 20px rgba(0, 0, 0, 0.3);
    max-width: 400px;
    background: ${type === 'success' ? 'linear-gradient(135deg, #4CAF50 0%, #388E3C 100%)' :
                 type === 'error' ? 'linear-gradient(135deg, #f44336 0%, #d32f2f 100%)' :
                 'linear-gradient(135deg, #FF9800 0%, #F57C00 100%)'};
  `;

  document.body.appendChild(n);

  setTimeout(() => n.remove(), 5000);
}

function showLoading() {
  const loading = document.createElement('div');
  loading.id = 'loadingOverlay';
  loading.innerHTML = `
    <div style="
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 99999;
    ">
      <div style="text-align: center; color: white;">
        <div style="
          width: 50px;
          height: 50px;
          border: 4px solid rgba(255, 107, 53, 0.3);
          border-left: 4px solid #ff6b35;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 20px;
        "></div>
        <p style="font-size: 18px; font-weight: bold;">Creando administrador...</p>
      </div>
    </div>
  `;
  document.body.appendChild(loading);

  // Agregar animación de spin si no existe
  if (!document.getElementById('spinAnimation')) {
    const style = document.createElement('style');
    style.id = 'spinAnimation';
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
    `;
    document.head.appendChild(style);
  }
}

function hideLoading() {
  const loading = document.getElementById('loadingOverlay');
  if (loading) loading.remove();
}
