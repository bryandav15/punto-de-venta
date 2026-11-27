const API_URL = 'https://puntodeventa.sandbox.softitlan.com';

document.getElementById("recoverForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("recoverEmail").value.trim();

  if (!email) {
    showNotification("Por favor ingresa un correo electrónico.", "error");
    return;
  }

  // Mostrar loading
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const originalText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Enviando...';

  try {
    const response = await fetch(`${API_URL}/api/admin/password/request-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const data = await response.json();

    submitBtn.disabled = false;
    submitBtn.textContent = originalText;

    if (response.ok && data.success) {
      showNotification("Se ha enviado un código de recuperación a tu correo. Revisa tu bandeja de entrada.", "success");

      // Guardar email en localStorage para usarlo en la siguiente página
      localStorage.setItem('resetEmail', email);

      setTimeout(() => {
        window.location.href = "reset_password.html";
      }, 2000);
    } else if (response.ok && !data.success) {
      showNotification("El correo electrónico no está registrado en el sistema.", "error");
    } else {
      showNotification("" + (data.message || "Error al enviar el código de recuperación"), "error");
    }
  } catch (error) {
    console.error('Error:', error);
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
    showNotification("Error de conexión. Por favor intenta de nuevo.", "error");
  }
});

function showNotification(msg, type) {
  const old = document.querySelector(".notification");
  if (old) old.remove();

  const n = document.createElement("div");
  n.className = `notification ${type}`;
  n.textContent = msg;
  document.body.appendChild(n);

  setTimeout(() => n.remove(), 5000);
}
