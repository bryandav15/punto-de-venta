import { getAllProducts, updateProductAvailability, deleteProduct } from '../services/api.service.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

// Verificar autenticación antes de cargar
if (!requireAuth()) {
  // Ya redirige en requireAuth()
}

// === CARGAR PRODUCTOS AL INICIAR ===
document.addEventListener('DOMContentLoaded', async () => {
  await loadProducts();

  // Mostrar notificación pendiente si viene de agregar/editar platillo
  const pending = sessionStorage.getItem('dashboardToast');
  if (pending) {
    sessionStorage.removeItem('dashboardToast');
    const { message, type } = JSON.parse(pending);
    setTimeout(() => showToast(message, type), 200);
  }
});

// Exponer globalmente para que agregar_platillo.js pueda recargar sin navegar
window.reloadAdminProducts = loadProducts;

async function loadProducts() {
  const container = document.getElementById('productSections');

  try {
    const products = await getAllProducts();

    // Agrupar por categoría
    const grouped = products.reduce((acc, product) => {
      const category = product.category || 'Sin categoría';
      if (!acc[category]) acc[category] = [];
      acc[category].push(product);
      return acc;
    }, {});

    // Renderizar — Promociones primero, el resto en orden alfabético
    container.innerHTML = '';
    const sortedEntries = Object.entries(grouped).sort(([a], [b]) => {
      if (a.toLowerCase() === 'promociones') return -1;
      if (b.toLowerCase() === 'promociones') return 1;
      return a.localeCompare(b);
    });
    sortedEntries.forEach(([category, items]) => {
      items.sort((a, b) => b.id - a.id); // Más nuevo primero
      container.appendChild(createCategorySection(category, items));
    });

  } catch (error) {
    container.innerHTML = `<p class="loading" style="color: #ff6b35;">Error: ${error.message}</p>`;
  }
}

function createCategorySection(categoryName, products) {
  const section = document.createElement('div');
  section.className = 'section';

  section.innerHTML = `
    <div class="section-header" onclick="toggleSection(this)">
      <span>${categoryName}</span>
      <span class="dropdown-icon">▼</span>
    </div>
    <div class="section-content">
      ${products.map(p => createProductHTML(p)).join('')}
    </div>
  `;

  return section;
}

function createProductHTML(product) {
  return `
    <div class="product-item" data-product-id="${product.id}">
      <div class="product-image">
        ${product.image ? `<img src="${product.image}" alt="${product.name}" style="width:60px;height:60px;object-fit:cover;border-radius:8px;">` : '🍽'}
      </div>
      <div class="product-info">
        <div class="product-name">${product.name}</div>
        <div class="product-description">${product.description || ''}</div>
      </div>
      <div class="product-actions">
        <span class="product-price">$${product.price}MX</span>
        <div class="admin-buttons">
          <label class="switch">
            <input type="checkbox"
                   ${product.is_available ? 'checked' : ''}
                   onchange="toggleAvailability(${product.id}, this.checked)">
            <span class="slider"></span>
          </label>
          <button class="icon-btn edit" onclick="editDish(${product.id})">✎</button>
          <button class="icon-btn delete" onclick="deleteDish(${product.id})">🗑</button>
        </div>
      </div>
    </div>
  `;
}

// === TOGGLE AVAILABILITY ===
window.toggleAvailability = async function(productId, isAvailable) {
  try {
    await updateProductAvailability(productId, isAvailable ? 1 : 0);
    console.log(`Producto ${productId} ${isAvailable ? 'activado' : 'desactivado'}`);
  } catch (error) {
    alert('Error al actualizar disponibilidad: ' + error.message);
    // Recargar para revertir el estado
    await loadProducts();
  }
};

// === TOGGLE SECTION ===
window.toggleSection = function(header) {
  const content = header.nextElementSibling;
  const isActive = header.classList.contains("active");

  document.querySelectorAll(".section-header").forEach(h => {
    h.classList.remove("active");
    h.nextElementSibling?.classList.remove("active");
  });

  if (!isActive) {
    header.classList.add("active");
    content.classList.add("active");
  }
};

// === FUNCIONES DE NAVEGACIÓN ===
window.logout = function() {
  if (confirm("¿Deseas salir del modo administrador?")) {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('admin_user');
    navigateTo(ROUTES.pos.index);
  }
};

window.addDish = function() {
  navigateTo(ROUTES.dishes.add);
};

window.editDish = function(productId) {
  // Guardar ID en sessionStorage para editar_platillo.html
  sessionStorage.setItem('editing_product_id', productId);
  navigateTo(ROUTES.dishes.edit);
};

window.deleteDish = async function(productId) {
  if (confirm("¿Estás seguro de eliminar este platillo? Esta acción no se puede deshacer.")) {
    try {
      await deleteProduct(productId);
      alert("🗑 Platillo eliminado correctamente.");
      await loadProducts();
    } catch (error) {
      alert('Error al eliminar el platillo: ' + error.message);
    }
  }
};

window.createProfile = function() {
  navigateTo(ROUTES.admin.createProfile);
};

window.manageProfiles = function() {
  navigateTo(ROUTES.admin.profiles);
};

// === NOTIFICACIONES TOAST ===
function showToast(message, type = 'info') {
  document.querySelectorAll('.toast-notification').forEach(t => t.remove());

  const colors = { success: '#4CAF50', error: '#f44336', warning: '#FF9800', info: '#2196F3' };
  const toast = document.createElement('div');
  toast.className = 'toast-notification';
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed; top: 20px; right: 20px;
    background: ${colors[type] || colors.info};
    color: white; padding: 14px 20px;
    border-radius: 10px; font-weight: bold;
    z-index: 9999; max-width: 300px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    animation: slideInToast 0.3s ease-out;
  `;
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideInToast { from { transform:translateX(110%); opacity:0; } to { transform:translateX(0); opacity:1; } }
    @keyframes slideOutToast { from { transform:translateX(0); opacity:1; } to { transform:translateX(110%); opacity:0; } }
  `;
  document.head.appendChild(style);
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'slideOutToast 0.3s ease-in';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
