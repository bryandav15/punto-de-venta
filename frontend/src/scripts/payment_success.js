const API_URL = 'https://puntodeventa.sandbox.softitlan.com';

// Obtener parámetros de la URL
const urlParams = new URLSearchParams(window.location.search);
const paymentId = urlParams.get('payment_id');
const status = urlParams.get('status');
const externalReference = urlParams.get('external_reference');

console.log('[PAYMENT SUCCESS] Parámetros:', { paymentId, status, externalReference });

async function confirmOrder() {
  if (!paymentId) {
    showError('No se encontró el ID del pago');
    return;
  }

  if (status !== 'approved') {
    showError('El pago no fue aprobado. Estado: ' + status);
    return;
  }

  // Intentar obtener datos de localStorage primero
  let pendingOrderData = JSON.parse(localStorage.getItem('pendingOrderData') || 'null');

  // Si no hay datos en localStorage, intentar usar external_reference
  if (!pendingOrderData && externalReference) {
    try {
      const extRef = JSON.parse(decodeURIComponent(externalReference));
      console.log('[PAYMENT SUCCESS] Usando external_reference:', extRef);

      // Los datos básicos vienen del external_reference
      // Pero necesitamos obtener la info completa del servidor
      pendingOrderData = {
        customerName: extRef.customerName,
        customerPhone: extRef.customerPhone,
        paymentType: extRef.paymentType,
        // total y orderDetails se obtendrán del servidor
        useServerData: true
      };
    } catch (e) {
      console.error('[PAYMENT SUCCESS] Error parseando external_reference:', e);
    }
  }

  // Si aún no hay datos, verificar directamente con el servidor
  if (!pendingOrderData) {
    console.log('[PAYMENT SUCCESS] Verificando pago directamente con servidor...');
    try {
      const verifyResponse = await fetch(`${API_URL}/api/payment/verify/${paymentId}`);
      const verifyResult = await verifyResponse.json();

      if (verifyResult.success && verifyResult.payment.status === 'approved') {
        // Mostrar éxito básico sin crear orden (ya se procesó o se procesará por webhook)
        showSuccessWithoutOrder(verifyResult.payment.amount);
        return;
      }
    } catch (e) {
      console.error('[PAYMENT SUCCESS] Error verificando pago:', e);
    }

    showError('No se encontraron datos de la orden. Por favor contacta al restaurante.');
    return;
  }

  try {
    console.log('[PAYMENT SUCCESS] Confirmando orden...', pendingOrderData);

    // Si tenemos datos completos, confirmar orden
    if (!pendingOrderData.useServerData && pendingOrderData.orderDetails) {
      const response = await fetch(`${API_URL}/api/payment/confirm-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          paymentId: paymentId,
          customerName: pendingOrderData.customerName,
          customerPhone: pendingOrderData.customerPhone,
          paymentType: pendingOrderData.paymentType,
          total: pendingOrderData.total,
          orderDetails: pendingOrderData.orderDetails
        })
      });

      const result = await response.json();

      if (result.success) {
        console.log('[PAYMENT SUCCESS] Orden confirmada:', result);
        showOrderSuccess(result.orderId, pendingOrderData);
      } else {
        // Si el error es que el pago ya fue procesado, mostrar éxito
        if (result.message && result.message.includes('ya fue procesado')) {
          showOrderSuccess(result.orderId || 'N/A', pendingOrderData);
        } else {
          // Mostrar éxito básico pero NO limpiar localStorage para reintentar
          showSuccessWithoutOrder(pendingOrderData.total || 0, false);
        }
      }
    } else {
      // Solo tenemos datos parciales, mostrar éxito básico
      showSuccessWithoutOrder(pendingOrderData.total || 0, true);
    }

  } catch (error) {
    console.error('[PAYMENT SUCCESS] Error:', error);
    // En caso de error de red, mostrar éxito pero mantener datos para reintento
    showSuccessWithoutOrder(pendingOrderData.total || 0, false);
  }
}

function showOrderSuccess(orderId, orderData) {
  // Mostrar información de la orden
  document.getElementById('orderId').textContent = orderId;
  document.getElementById('orderType').textContent = orderData.isPickup ? 'Recoger en tienda' : 'Delivery';
  document.getElementById('orderTotal').textContent = '$' + (orderData.total || 0).toFixed(2);

  // Limpiar localStorage
  localStorage.removeItem('pendingOrderData');
  localStorage.removeItem('cartData');
  localStorage.removeItem('deliveryFormData');
  localStorage.removeItem('pickupFormData');

  // Ocultar loading, mostrar info
  document.getElementById('loadingSection').style.display = 'none';
  document.getElementById('orderInfoSection').style.display = 'block';
  document.getElementById('buttonsSection').style.display = 'block';

  // Auto-redirigir después de 15 segundos
  setTimeout(() => {
    goToIndex();
  }, 15000);
}

function showSuccessWithoutOrder(amount, clearStorage = true) {
  // Limpiar localStorage solo si se indica
  if (clearStorage) {
    localStorage.removeItem('pendingOrderData');
    localStorage.removeItem('cartData');
    localStorage.removeItem('deliveryFormData');
    localStorage.removeItem('pickupFormData');
  }

  document.getElementById('loadingSection').style.display = 'none';
  document.getElementById('orderInfoSection').innerHTML = `
    <div style="text-align: center;">
      <p style="color: #28a745; font-weight: bold;">Tu pago de $${(amount || 0).toFixed(2)} fue procesado correctamente.</p>
      <p style="color: #666;">Tu pedido está siendo preparado.</p>
      <p style="color: #666; font-size: 12px;">Recibirás una notificación por WhatsApp.</p>
    </div>
  `;
  document.getElementById('orderInfoSection').style.display = 'block';
  document.getElementById('buttonsSection').style.display = 'block';

  setTimeout(() => {
    goToIndex();
  }, 10000);
}

function showError(message) {
  document.getElementById('loadingSection').style.display = 'none';
  document.getElementById('errorMessage').textContent = message;
  document.getElementById('errorSection').style.display = 'block';
  document.getElementById('buttonsSection').style.display = 'block';
}

function goToIndex() {
  window.location.href = 'index.html';
}

// Exponer al scope global para el onclick del HTML
window.goToIndex = goToIndex;

// Ejecutar confirmación automáticamente
confirmOrder();
