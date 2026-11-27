import { getAdminProfiles, deleteAdmin as deleteAdminAPI } from '../services/api.service.js';

// Constante para el email del administrador master
const MASTER_EMAIL = "root@admin.com";

document.addEventListener("DOMContentLoaded", () => {
  // Enlace volver al dashboard
  document.getElementById('backToDashboard')?.addEventListener('click', function(e) {
    e.preventDefault();
    navigateTo(ROUTES.admin.dashboard);
  });

  loadAdmins();
});

async function loadAdmins() {
  const tbody = document.querySelector("#adminTable tbody");
  tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Cargando...</td></tr>';

  try {
    let admins = await getAdminProfiles();
    console.log('Administradores cargados:', admins);

    tbody.innerHTML = "";

    if (admins.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No hay administradores</td></tr>';
      return;
    }

    // Separar el master del resto
    const masterAdmin = admins.find(admin => admin.email === MASTER_EMAIL);
    const otherAdmins = admins.filter(admin => admin.email !== MASTER_EMAIL);

    // Ordenar otros administradores del más reciente al más antiguo
    otherAdmins.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    // Crear array ordenado: master primero, luego los demás
    const sortedAdmins = masterAdmin ? [masterAdmin, ...otherAdmins] : otherAdmins;

    sortedAdmins.forEach((admin, i) => {
      const tr = document.createElement("tr");
      const createdDate = new Date(admin.created_at).toLocaleDateString('es-MX');
      const isMaster = admin.email === MASTER_EMAIL;

      tr.innerHTML = `
        <td>${i + 1}</td>
        <td>${admin.name}</td>
        <td>${admin.lastname}</td>
        <td>${admin.email} ${isMaster ? '<span style="color: #ff6b35; font-weight: bold;">(MASTER)</span>' : ''}</td>
        <td>${createdDate}</td>
        <td>
          ${isMaster ? "🔒 Protegido" :
            `<button onclick="window.deleteAdmin('${admin.email}')" class="delete-btn">🗑 Eliminar</button>`}
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (error) {
    console.error('Error al cargar administradores:', error);
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: #ff6b35;">Error: ${error.message}</td></tr>`;
  }
}

async function deleteAdmin(email) {
  if (email === MASTER_EMAIL) {
    alert("El administrador master no puede ser eliminado.");
    return;
  }

  if (!confirm(`¿Estás seguro de eliminar al administrador ${email}?`)) {
    return;
  }

  try {
    await deleteAdminAPI(email);
    alert("Administrador eliminado correctamente");
    loadAdmins(); // Recargar la lista
  } catch (error) {
    console.error('Error al eliminar administrador:', error);
    alert(`Error al eliminar administrador: ${error.message}`);
  }
}

// Exponer función al scope global para onclick
window.deleteAdmin = deleteAdmin;
