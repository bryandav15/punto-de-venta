document.getElementById("resetForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const newPassword = document.getElementById("newPassword").value.trim();

  if (newPassword.length < 4) {
    showNotification("La contraseña debe tener al menos 4 caracteres.", "error");
    return;
  }

  showNotification("Contraseña actualizada correctamente.", "success");

  setTimeout(() => {
    window.location.href = "admin_login.html";
  }, 2000);
});

function showNotification(msg, type) {
  const old = document.querySelector(".notification");
  if (old) old.remove();

  const n = document.createElement("div");
  n.className = `notification ${type}`;
  n.textContent = msg;
  document.body.appendChild(n);

  setTimeout(() => n.remove(), 3000);
}
