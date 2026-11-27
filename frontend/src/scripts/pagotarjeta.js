const API_URL = 'https://puntodeventa.sandbox.softitlan.com';

// ===== MOSTRAR RESUMEN DEL PEDIDO =====
function displayOrderSummary() {
  const cartData = JSON.parse(localStorage.getItem('cartData') || '[]');
  const pickupFormData = JSON.parse(localStorage.getItem('pickupFormData') || 'null');
  const isPickup = pickupFormData !== null;

  if (cartData.length === 0) {
    alert('Tu carrito está vacío');
    window.location.href = 'index.html';
    return;
  }

  const summaryContainer = document.getElementById('summaryItems');
  const totalElement = document.getElementById('totalAmount');

  const subtotal = cartData.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const shipping = isPickup ? 0 : (subtotal >= 200 ? 0 : 30);
  const total = subtotal + shipping;

  let summaryHTML = '';
  cartData.forEach(item => {
    summaryHTML += `
      <div style="display: flex; justify-content: space-between; margin-bottom: 10px; color: #555;">
        <span>${item.name} x${item.quantity}</span>
        <span>$${(item.price * item.quantity).toFixed(2)}</span>
      </div>
    `;
  });

  if (!isPickup) {
    summaryHTML += `
      <div style="display: flex; justify-content: space-between; margin-bottom: 10px; color: #555;">
        <span>Envío a domicilio</span>
        <span>${shipping === 0 ? 'GRATIS' : '$' + shipping.toFixed(2)}</span>
      </div>
    `;
  }

  summaryContainer.innerHTML = summaryHTML;
  totalElement.textContent = `$${total.toFixed(2)}`;
}

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', () => {
  // Mostrar resumen del pedido
  displayOrderSummary();

  const form = document.getElementById('cardForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Cargar datos del carrito
    const cartData = JSON.parse(localStorage.getItem('cartData') || '[]');
    if (cartData.length === 0) {
      alert('Tu carrito está vacío');
      window.location.href = 'index.html';
      return;
    }

    // Verificar si viene de pickup
    const pickupFormData = JSON.parse(localStorage.getItem('pickupFormData') || 'null');
    const isPickup = pickupFormData !== null;

    // Obtener datos del cliente (de delivery o pickup)
    let customerPhone = null;
    let customerName = null;
    let customerEmail = null;

    if (!isPickup) {
      // Si es delivery, obtener datos del formulario de delivery guardado
      const deliveryData = JSON.parse(localStorage.getItem('deliveryFormData') || 'null');
      if (deliveryData) {
        customerPhone = deliveryData.phone || deliveryData.telefono;
        // Combinar firstName y lastName para nombre completo
        customerName = deliveryData.firstName && deliveryData.lastName
          ? `${deliveryData.firstName} ${deliveryData.lastName}`.trim()
          : deliveryData.name || deliveryData.nombre;
        customerEmail = deliveryData.email;
      }
    } else {
      // Si es pickup, obtener datos del formulario de pickup
      if (pickupFormData) {
        customerPhone = pickupFormData.phone || pickupFormData.telefono;
        // Combinar firstName y lastName si existen, o usar name
        customerName = pickupFormData.firstName && pickupFormData.lastName
          ? `${pickupFormData.firstName} ${pickupFormData.lastName}`.trim()
          : pickupFormData.name || pickupFormData.nombre;
        customerEmail = pickupFormData.email;
      }
    }

    // Usar datos de prueba si no hay datos del cliente (solo para desarrollo)
    if (!customerName || !customerPhone) {
      console.warn('[PAYMENT] No se encontraron datos del cliente, usando datos de prueba');
      customerName = 'Cliente de Prueba';
      customerPhone = '5512345678';
      customerEmail = 'test@example.com';
    }

    // Calcular total
    const subtotal = cartData.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = isPickup ? 0 : (subtotal >= 200 ? 0 : 30);
    const total = subtotal + shipping;

    // Mostrar loading
    showLoading();

    try {
      // Preparar items para MercadoPago
      const items = cartData.map(item => ({
        id: item.id,
        name: item.name,
        description: item.description || '',
        quantity: item.quantity,
        price: item.price
      }));

      // Agregar envío como item si aplica
      if (shipping > 0) {
        items.push({
          id: 'envio',
          name: 'Envío a domicilio',
          description: 'Costo de envío a domicilio',
          quantity: 1,
          price: shipping
        });
      }

      // Preparar orderDetails para crear la orden después del pago
      const orderDetails = cartData.map(item => ({
        id_product: item.id,
        quantity: item.quantity
      }));

      // Crear preferencia de pago en MercadoPago
      const preferenceData = {
        customerName,
        customerPhone,
        customerEmail,
        total,
        items,
        paymentType: isPickup ? 'pickup_card' : 'delivery_card',
        orderDetails
      };

      console.log('[PAYMENT] Creando preferencia de pago...', preferenceData);

      const response = await fetch(`${API_URL}/api/payment/create-preference`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(preferenceData)
      });

      const result = await response.json();

      hideLoading();

      if (result.success) {
        console.log('[PAYMENT] Preferencia creada:', result.preferenceId);

        // Guardar datos para confirmar orden después del pago
        localStorage.setItem('pendingOrderData', JSON.stringify({
          customerName,
          customerPhone,
          paymentType: isPickup ? 'pickup_card' : 'delivery_card',
          total,
          orderDetails,
          isPickup
        }));

        // Redirigir a MercadoPago checkout (Producción)
        const checkoutUrl = result.initPoint;
        window.location.href = checkoutUrl;

      } else {
        alert('Error al crear preferencia de pago: ' + result.message);
        console.error('[PAYMENT] Error:', result);
      }

    } catch (error) {
      console.error('[PAYMENT] Error al procesar pago:', error);
      hideLoading();
      alert('Error de conexión. Intenta de nuevo.');
    }
  });
});

// ===== FUNCIONES DE MODALES =====
function showModal(id, autoCloseTime = null) {
  const modal = document.getElementById(id);
  modal.classList.add("active");

  // Auto-cierre opcional (éxito)
  if (autoCloseTime) {
    setTimeout(() => hideModal(id), autoCloseTime);
  }
}

function hideModal(id) {
  const modal = document.getElementById(id);
  modal.classList.remove("active");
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
  window.location.href = 'index.html';
}
function trackOrder() {
  const lastOrder = JSON.parse(localStorage.getItem('lastOrder'));
  if (!lastOrder) {
    alert('No hay pedidos recientes para seguir');
    return;
  }
  alert(`Estado del pedido #${lastOrder.orderId}\n\n📍 En preparación\n💰 Total: $${lastOrder.total}\n💳 Tarjeta: **** ${lastOrder.cardLast4}`);
}

// ===== EXPONER FUNCIONES AL SCOPE GLOBAL =====
window.goBack = goBack;
window.goToCart = goToCart;
window.newOrder = newOrder;
window.trackOrder = trackOrder;
window.hideModal = hideModal;
