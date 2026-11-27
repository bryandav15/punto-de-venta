import { createOrder } from '../services/api.service.js';

// ===== VARIABLES GLOBALES =====
let cartData = [];
let subtotal = 0;
let total = 0;

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', () => {
  loadCartSummary();
  initValidation();
});

function loadCartSummary() {
  cartData = JSON.parse(localStorage.getItem('cartData') || '[]');

  if (cartData.length === 0) {
    showNotification('Tu carrito está vacío', 'warning');
    setTimeout(() => {
      window.location.href = 'index.html';
    }, 1500);
    return;
  }

  // Calcular totales (sin envío para pickup)
  subtotal = cartData.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  total = subtotal; // Sin costo de envío

  // Renderizar resumen
  const summaryItems = document.getElementById('summaryItems');
  summaryItems.innerHTML = '';

  cartData.forEach(item => {
    const itemDiv = document.createElement('div');
    itemDiv.className = 'summary-item';
    itemDiv.innerHTML = `
      <span>${item.quantity}x ${item.name}</span>
      <span>$${(item.price * item.quantity).toFixed(2)}</span>
    `;
    summaryItems.appendChild(itemDiv);
  });

  // Mostrar total
  document.getElementById('finalTotal').textContent = `$${total.toFixed(2)}`;
}

// ===== INICIALIZAR VALIDACIÓN EN TIEMPO REAL =====
function initValidation() {
  const fields = ['firstName', 'lastName', 'email', 'phone'];

  fields.forEach(fieldId => {
    const input = document.getElementById(fieldId);

    // Validar cuando el usuario sale del campo
    input.addEventListener('blur', () => {
      validateField(fieldId);
    });

    // Limpiar error mientras escribe
    input.addEventListener('input', () => {
      clearFieldError(fieldId);

      // Solo para teléfono: permitir solo números
      if (fieldId === 'phone') {
        input.value = input.value.replace(/\D/g, '').slice(0, 10);
      }
    });
  });
}

// ===== VALIDACIÓN INDIVIDUAL DE CAMPO =====
function validateField(fieldId) {
  const input = document.getElementById(fieldId);
  const value = input.value.trim();
  const errorElement = document.getElementById(`${fieldId}-error`);

  let isValid = true;
  let errorMessage = '';

  // Validar que no esté vacío
  if (!value) {
    isValid = false;
    errorMessage = 'Este campo es obligatorio';
  } else {
    // Validaciones específicas
    switch (fieldId) {
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          isValid = false;
          errorMessage = 'Formato de email inválido';
        }
        break;

      case 'phone':
        const phoneRegex = /^\d{10}$/;
        if (!phoneRegex.test(value)) {
          isValid = false;
          errorMessage = 'Debe contener exactamente 10 dígitos';
        }
        break;

      case 'firstName':
      case 'lastName':
        if (value.length < 2) {
          isValid = false;
          errorMessage = 'Debe tener al menos 2 caracteres';
        }
        break;
    }
  }

  // Aplicar estilos según validación
  if (isValid) {
    input.classList.remove('error');
    input.classList.add('success');
    errorElement.textContent = '';
    errorElement.classList.remove('show');
  } else {
    input.classList.remove('success');
    input.classList.add('error');
    errorElement.textContent = errorMessage;
    errorElement.classList.add('show');
  }

  return isValid;
}

// ===== LIMPIAR ERROR DE CAMPO =====
function clearFieldError(fieldId) {
  const input = document.getElementById(fieldId);
  const errorElement = document.getElementById(`${fieldId}-error`);

  input.classList.remove('error', 'success');
  errorElement.textContent = '';
  errorElement.classList.remove('show');
}

// ===== VALIDACIÓN DEL FORMULARIO COMPLETO =====
function validateForm() {
  const fields = ['firstName', 'lastName', 'email', 'phone'];
  let isValid = true;
  let firstInvalidField = null;

  fields.forEach(fieldId => {
    if (!validateField(fieldId)) {
      isValid = false;
      if (!firstInvalidField) {
        firstInvalidField = document.getElementById(fieldId);
      }
    }
  });

  // Si hay errores, hacer scroll al primer campo inválido
  if (!isValid && firstInvalidField) {
    firstInvalidField.scrollIntoView({ behavior: 'smooth', block: 'center' });
    firstInvalidField.focus();
    showNotification('Por favor completa todos los campos correctamente', 'error');
  }

  return isValid;
}

// ===== NOTIFICACIONES =====
function showNotification(message, type = 'info') {
  // Remover notificaciones existentes
  document.querySelectorAll('.notification').forEach(n => n.remove());

  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  document.body.appendChild(notification);

  // Auto-remover después de 3 segundos
  setTimeout(() => {
    notification.style.animation = 'slideOutRight 0.3s ease-in';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// ===== PROCESAR PAGO CON TARJETA =====
async function processCardPayment() {
  if (!validateForm()) return;

  // Guardar datos del formulario en localStorage para usarlos en pagotarjeta.html
  const formData = {
    firstName: document.getElementById('firstName').value.trim(),
    lastName: document.getElementById('lastName').value.trim(),
    email: document.getElementById('email').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    paymentType: 'pickup_card' // Pickup con pago de tarjeta
  };

  localStorage.setItem('pickupFormData', JSON.stringify(formData));

  // Redirigir a página de pago con tarjeta
  window.location.href = 'pagotarjeta.html';
}

// ===== PROCESAR PAGO EN EFECTIVO =====
async function processCashPayment() {
  if (!validateForm()) return;

  showLoading();

  try {
    const orderData = {
      id_client: 1,
      order_date: new Date().toISOString().slice(0, 19).replace('T', ' '),
      payment_type: 'pickup_cash',
      total: total,
      customer_name: `${document.getElementById('firstName').value.trim()} ${document.getElementById('lastName').value.trim()}`.trim(),
      customer_phone: document.getElementById('phone').value.trim(),
      card_last_digit: null,
      is_ready_to_prepare: false,
      is_sent_to_client: false,
      paid_with_card: false,
      order_details: cartData.map(item => ({
        id_product: item.id,
        quantity: item.quantity
      }))
    };

    const result = await createOrder(orderData);
    console.log('Orden creada (pickup - efectivo):', result);

    hideLoading();

    // Limpiar carrito
    localStorage.removeItem('cartData');

    // Guardar orden para seguimiento
    localStorage.setItem('lastOrder', JSON.stringify({
      orderId: result.id_order,
      type: 'pickup',
      paymentMethod: 'cash',
      total: total
    }));

    // Mostrar modal de éxito
    showSuccessModal(result.id_order);

  } catch (error) {
    hideLoading();
    console.error('Error al crear orden:', error);
    showNotification(`Error al procesar la orden: ${error.message}`, 'error');
  }
}

// ===== MODALES =====
function showSuccessModal(orderId) {
  const modal = document.getElementById('successModal');
  const orderMessage = document.getElementById('orderMessage');
  const deliveryDetails = document.getElementById('deliveryDetails');

  orderMessage.textContent = `Tu pedido #${orderId} ha sido confirmado.`;
  deliveryDetails.innerHTML = `
    <p style="margin-top: 10px;">Recoger en tienda en 15-20 minutos</p>
    <p>Pago en efectivo al recoger</p>
    <p style="font-weight: bold; color: #ff6b35;">Total: $${total.toFixed(2)}</p>
  `;

  modal.classList.add('active');
}

function hideModal() {
  document.getElementById('successModal').classList.remove('active');
}

// ===== LOADING =====
function showLoading() {
  document.getElementById('loadingOverlay').classList.add('active');
}

function hideLoading() {
  document.getElementById('loadingOverlay').classList.remove('active');
}

// ===== NAVEGACIÓN =====
function goBack() {
  window.history.back();
}

function goToCart() {
  window.location.href = 'cart.html';
}

function newOrder() {
  localStorage.removeItem('cartData');
  window.location.href = 'index.html';
}

function trackOrder() {
  const lastOrder = JSON.parse(localStorage.getItem('lastOrder'));
  if (!lastOrder) {
    showNotification('No hay pedidos recientes para seguir', 'warning');
    return;
  }

  // Mostrar información del pedido en consola para debug
  console.log('📦 Seguimiento de pedido:', lastOrder);

  showNotification(`Pedido #${lastOrder.orderId} - Listo para recoger en 15-20 min`, 'success');
}

// ===== EXPONER FUNCIONES AL SCOPE GLOBAL =====
window.processCardPayment = processCardPayment;
window.processCashPayment = processCashPayment;
window.goBack = goBack;
window.goToCart = goToCart;
window.newOrder = newOrder;
window.trackOrder = trackOrder;
window.hideModal = hideModal;
