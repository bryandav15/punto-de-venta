import { getAvailableProducts } from '../services/api.service.js';

// ===== CARGAR PRODUCTOS DESDE BD =====
document.addEventListener('DOMContentLoaded', async () => {
  await loadProducts();
  loadCartFromStorage();
  initializeOrderButton();
  showWelcomeNotification();
  startAutoSave();
});

async function loadProducts() {
  const container = document.getElementById('productSections');

  try {
    // Obtener solo productos disponibles
    const products = await getAvailableProducts();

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
      items.sort((a, b) => b.id - a.id); // Más nuevo primero dentro de cada categoría
      container.appendChild(createCategorySection(category, items));
    });

    // Auto-abrir la primera sección
    setTimeout(() => {
      const firstSection = document.querySelector('.section-header');
      if (firstSection) toggleSection(firstSection);
    }, 300);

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
      <div class="product-price">
        $${product.price}MX
        <div class="quantity-controls">
          <button class="qty-btn" onclick="changeQty(this, -1)">-</button>
          <span class="qty-display">0</span>
          <button class="qty-btn" onclick="changeQty(this, 1)">+</button>
        </div>
      </div>
    </div>
  `;
}

// ===== TOGGLE SECTION =====
window.toggleSection = function(header) {
  const content = header.nextElementSibling;
  const isActive = header.classList.contains('active');

  document.querySelectorAll('.section-header').forEach(h => {
    h.classList.remove('active');
    h.nextElementSibling.classList.remove('active');
  });

  if (!isActive) {
    header.classList.add('active');
    content.classList.add('active');
  }
};

// ===== CANTIDAD DE PRODUCTOS =====
window.changeQty = function(button, change) {
  const qtyDisplay = button.parentElement.querySelector('.qty-display');
  let currentQty = parseInt(qtyDisplay.textContent);

  currentQty = Math.max(0, currentQty + change);
  qtyDisplay.textContent = currentQty;

  updateOrderButton();
  saveCartToStorage();
  addQuantityEffect(button, change);
};

function addQuantityEffect(button, change) {
  const feedback = document.createElement('span');
  feedback.textContent = change > 0 ? '+1' : '-1';
  feedback.style.cssText = `
    position: absolute;
    color: ${change > 0 ? '#4CAF50' : '#f44336'};
    font-weight: bold;
    pointer-events: none;
    animation: quantityFeedback 0.6s ease-out forwards;
    z-index: 1000;
  `;

  const rect = button.getBoundingClientRect();
  feedback.style.left = rect.left + 'px';
  feedback.style.top = (rect.top - 20) + 'px';

  document.body.appendChild(feedback);
  setTimeout(() => feedback.remove(), 600);
}

// ===== CARRITO =====
function getTotalItems() {
  let total = 0;
  document.querySelectorAll('.qty-display').forEach(display => {
    total += parseInt(display.textContent);
  });
  return total;
}

function getTotalPrice() {
  let total = 0;
  document.querySelectorAll('.product-item').forEach(item => {
    const qty = parseInt(item.querySelector('.qty-display').textContent);
    const priceText = item.querySelector('.product-price').textContent;
    const price = parseFloat(priceText.match(/\$([\d.]+)/)[1]);
    total += qty * price;
  });
  return total;
}

function updateOrderButton() {
  const button = document.querySelector('.complete-order-btn');
  const totalItems = getTotalItems();
  const totalPrice = getTotalPrice();

  if (totalItems > 0) {
    button.textContent = `COMPLETAR PEDIDO (${totalItems} items - $${totalPrice.toFixed(2)})`;
    button.style.background = 'rgba(76, 175, 80, 0.8)';
    button.style.transform = 'scale(1.02)';
  } else {
    button.textContent = 'COMPLETAR PEDIDO';
    button.style.background = 'rgba(0, 0, 0, 0.3)';
    button.style.transform = 'scale(1)';
  }
}

function saveCartToStorage() {
  const cartItems = [];

  document.querySelectorAll('.product-item').forEach(item => {
    const qty = parseInt(item.querySelector('.qty-display').textContent);
    if (qty > 0) {
      const productId = item.dataset.productId;
      const name = item.querySelector('.product-name').textContent;
      const description = item.querySelector('.product-description').textContent;
      const priceText = item.querySelector('.product-price').textContent;
      const price = parseFloat(priceText.match(/\$([\d.]+)/)[1]);

      cartItems.push({
        id: productId,
        name,
        description,
        price,
        quantity: qty
      });
    }
  });

  localStorage.setItem('cartData', JSON.stringify(cartItems));
  localStorage.setItem('cartTimestamp', Date.now().toString());
}

function loadCartFromStorage() {
  const savedCart = localStorage.getItem('cartData');
  const cartTimestamp = localStorage.getItem('cartTimestamp');
  const TWO_HOURS = 2 * 60 * 60 * 1000;

  if (cartTimestamp && Date.now() - parseInt(cartTimestamp) > TWO_HOURS) {
    localStorage.removeItem('cartData');
    localStorage.removeItem('cartTimestamp');
    return;
  }

  if (savedCart) {
    const cartItems = JSON.parse(savedCart);

    cartItems.forEach(savedItem => {
      const item = document.querySelector(`[data-product-id="${savedItem.id}"]`);
      if (item) {
        const qtyDisplay = item.querySelector('.qty-display');
        qtyDisplay.textContent = savedItem.quantity;
      }
    });

    updateOrderButton();
  }
}

function handleCompleteOrder() {
  const totalItems = getTotalItems();

  if (totalItems === 0) {
    showNotification('Agrega productos a tu carrito', 'warning');
    return;
  }

  saveCartToStorage();
  navigateTo(ROUTES.pos.cart);
}

function initializeOrderButton() {
  const completeOrderBtn = document.querySelector('.complete-order-btn');
  if (completeOrderBtn) {
    completeOrderBtn.addEventListener('click', handleCompleteOrder);
  }
}

// ===== NOTIFICACIONES =====
function showNotification(message, type = 'info') {
  document.querySelectorAll('.notification').forEach(n => n.remove());

  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 80px;
    right: 20px;
    padding: 15px 20px;
    border-radius: 10px;
    color: white;
    font-weight: bold;
    z-index: 1001;
    animation: slideIn 0.3s ease-out;
    max-width: 300px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  `;

  const colors = {
    success: '#4CAF50',
    warning: '#FF9800',
    error: '#f44336',
    info: '#2196F3'
  };

  notification.style.background = colors[type] || colors.info;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-in';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function showWelcomeNotification() {
  setTimeout(() => {
    showNotification('¡Bienvenido a Cocina Oriental! Selecciona tus productos favoritos.', 'info');
  }, 1000);
}

// ===== AUTO-SAVE =====
function startAutoSave() {
  setInterval(() => {
    if (getTotalItems() > 0) {
      saveCartToStorage();
    }
  }, 5000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && getTotalItems() > 0) {
      saveCartToStorage();
    }
  });
}

// ===== ANIMACIONES CSS =====
const style = document.createElement('style');
style.textContent = `
  @keyframes quantityFeedback {
    0% { opacity: 1; transform: translateY(0); }
    100% { opacity: 0; transform: translateY(-30px); }
  }

  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }

  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }

  .complete-order-btn {
    transition: all 0.3s ease !important;
  }

  .product-item:hover {
    transform: translateX(5px) scale(1.02);
  }

  .qty-btn:active {
    transform: scale(0.95);
  }
`;
document.head.appendChild(style);

// ===== UTILIDADES PARA DEBUGGING =====
window.debugCart = function() {
  console.log('=== CART DEBUG INFO ===');
  console.log('Items:', getTotalItems());
  console.log('Total Price:', getTotalPrice());
  console.log('Local Storage:', localStorage.getItem('cartData'));
  console.log('=====================');
};

window.clearCart = function() {
  if (confirm('¿Estás seguro de que quieres vaciar el carrito?')) {
    document.querySelectorAll('.qty-display').forEach(display => {
      display.textContent = '0';
    });
    updateOrderButton();
    saveCartToStorage();
    showNotification('Carrito vaciado', 'info');
  }
};
