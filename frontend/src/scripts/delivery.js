import { createOrder } from '../services/api.service.js';

// ===== VARIABLES GLOBALES =====
let cartData = [];
let deliveryFee = 30;
let subtotal = 0;
let total = 0;
let formData = {};

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', function() {
    loadCartData();
    renderOrderSummary();
    initializeForm();
    addFormValidation();
});

// ===== CARGA DE DATOS =====

/**
 * Carga los datos del carrito desde localStorage
 */
function loadCartData() {
    const savedCart = localStorage.getItem('cartData');
    if (savedCart) {
        cartData = JSON.parse(savedCart);
    } else {
        // Datos de ejemplo si no hay carrito
        cartData = [
            {
                name: "Rollo Flaming Hot",
                price: 80,
                quantity: 1,
                description: "Carne de res jugosa y queso cremoso"
            },
            {
                name: "Kimchi Roll", 
                price: 80,
                quantity: 1,
                description: "Rollo relleno de res y queso manchego"
            }
        ];
    }
}

/**
 * Guarda los datos del carrito
 */
function saveCartData() {
    localStorage.setItem('cartData', JSON.stringify(cartData));
}

// ===== RENDERIZADO =====

/**
 * Renderiza el resumen del pedido
 */
function renderOrderSummary() {
    const summaryContainer = document.getElementById('summaryItems');
    const finalTotalElement = document.getElementById('finalTotal');
    
    summaryContainer.innerHTML = '';
    let subtotal = 0;
    
    cartData.forEach(item => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;

        const summaryItem = document.createElement('div');
        summaryItem.className = 'summary-item';
        summaryItem.innerHTML = `
            <span>${item.name} (x${item.quantity})</span>
            <span>$${itemTotal}</span>
        `;
        summaryContainer.appendChild(summaryItem);
    });

    // Calcular envío según subtotal
    deliveryFee = subtotal >= 200 ? 0 : 30;

    // Agregar subtotal
    const subtotalItem = document.createElement('div');
    subtotalItem.className = 'summary-item';
    subtotalItem.innerHTML = `
        <span>Subtotal:</span>
        <span>$${subtotal}</span>
    `;
    summaryContainer.appendChild(subtotalItem);

    // Agregar costo de envío
    const deliveryItem = document.createElement('div');
    deliveryItem.className = 'summary-item';
    deliveryItem.innerHTML = `
        <span>Envío a domicilio:</span>
        <span>${deliveryFee === 0 ? 'GRATIS' : '$' + deliveryFee}</span>
    `;
    summaryContainer.appendChild(deliveryItem);

    total = subtotal + deliveryFee;
    finalTotalElement.textContent = `$${total}`;
}

// ===== VALIDACIÓN DEL FORMULARIO =====

/**
 * Inicializa el formulario
 */
function initializeForm() {
    const form = document.getElementById('deliveryForm');
    
    // Prevenir envío tradicional del formulario
    form.addEventListener('submit', function(e) {
        e.preventDefault();
    });
    
    // Cargar datos guardados si existen
    loadSavedFormData();
}

/**
 * Carga datos del formulario guardados previamente
 */
function loadSavedFormData() {
    const savedData = localStorage.getItem('deliveryFormData');
    if (savedData) {
        const data = JSON.parse(savedData);
        Object.keys(data).forEach(key => {
            const input = document.getElementById(key);
            if (input) {
                input.value = data[key];
            }
        });
    }
}

/**
 * Guarda los datos del formulario
 */
function saveFormData() {
    const formElements = document.querySelectorAll('#deliveryForm input');
    const data = {};
    
    formElements.forEach(input => {
        if (input.id) {
            data[input.id] = input.value;
        }
    });
    
    localStorage.setItem('deliveryFormData', JSON.stringify(data));
    formData = data;
}

/**
 * Agrega validación en tiempo real al formulario
 */
function addFormValidation() {
    const inputs = document.querySelectorAll('#deliveryForm input[required]');
    
    inputs.forEach(input => {
        // Validación en tiempo real
        input.addEventListener('blur', function() {
            validateField(this);
        });
        
        input.addEventListener('input', function() {
            // Remover clases de error mientras escribe
            this.classList.remove('error');
            hideErrorMessage(this);
            
            // Guardar datos automáticamente
            saveFormData();
        });
    });
}

/**
 * Valida un campo específico
 * @param {HTMLElement} field - Campo a validar
 * @returns {boolean} Si el campo es válido
 */
function validateField(field) {
    const value = field.value.trim();
    let isValid = true;
    let errorMessage = '';
    
    // Validación básica de requerido
    if (field.required && !value) {
        isValid = false;
        errorMessage = 'Este campo es obligatorio';
    }
    
    // Validación de longitud mínima en nombres
    if ((field.id === 'firstName' || field.id === 'lastName') && value.length < 2) {
        isValid = false;
        errorMessage = 'Debe tener al menos 2 caracteres';
    }

    // Validaciones específicas por tipo
    switch (field.type) {
        case 'email':
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (value && !emailRegex.test(value)) {
                isValid = false;
                errorMessage = 'Ingresa un email válido';
            }
            break;
            
        case 'tel':
            const phoneRegex = /^[0-9]{10}$/;
            const cleanPhone = value.replace(/\D/g, '');
            if (value && !phoneRegex.test(cleanPhone)) {
                isValid = false;
                errorMessage = 'Ingresa un teléfono de 10 dígitos';
            }
            break;
    }
    
    // Aplicar estilos de validación
    if (isValid) {
        field.classList.remove('error');
        field.classList.add('success');
        hideErrorMessage(field);
    } else {
        field.classList.remove('success');
        field.classList.add('error');
        showErrorMessage(field, errorMessage);
    }
    
    return isValid;
}

/**
 * Valida todo el formulario
 * @returns {boolean} Si el formulario es válido
 */
function validateForm() {
    const requiredInputs = document.querySelectorAll('#deliveryForm input[required]');
    let isValid = true;
    
    requiredInputs.forEach(input => {
        if (!validateField(input)) {
            isValid = false;
        }
    });
    
    return isValid;
}

/**
 * Muestra mensaje de error en un campo
 * @param {HTMLElement} field - Campo con error
 * @param {string} message - Mensaje de error
 */
function showErrorMessage(field, message) {
    hideErrorMessage(field); // Remover mensaje anterior
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message show';
    errorDiv.textContent = message;
    
    field.parentNode.appendChild(errorDiv);
}

/**
 * Oculta mensaje de error de un campo
 * @param {HTMLElement} field - Campo
 */
function hideErrorMessage(field) {
    const existingError = field.parentNode.querySelector('.error-message');
    if (existingError) {
        existingError.remove();
    }
}

// ===== PROCESAMIENTO DE PAGOS =====

/**
 * Procesa el pago según el método seleccionado
 * @param {string} paymentMethod - Método de pago ('card' o 'cash')
 */
async function processPayment(paymentMethod) {
    if (!validateForm()) {
        showNotification('Por favor, completa todos los campos obligatorios', 'error');
        return;
    }

    saveFormData();
    showLoading();

    try {
        const orderData = {
            id_client: 1,
            order_date: new Date().toISOString().slice(0, 19).replace('T', ' '),
            payment_type: 'delivery_cash',
            total: total,
            customer_name: `${formData.firstName} ${formData.lastName}`.trim(),
            customer_phone: formData.phone,
            card_last_digit: null,
            is_ready_to_prepare: false,
            is_sent_to_client: false,
            paid_with_card: false,
            order_details: cartData.map(item => ({
                id_product: item.id,
                quantity: item.quantity
            })),
            delivery_address: `${formData.street} #${formData.exteriorNumber}, ${formData.municipality}${formData.reference ? ` (${formData.reference})` : ''}`
        };

        const result = await createOrder(orderData);
        console.log('Orden creada (delivery - efectivo):', result);

        hideLoading();
        clearCart();

        localStorage.setItem('lastOrder', JSON.stringify({
            orderId: result.id_order,
            type: 'delivery',
            paymentMethod: 'cash',
            total: total
        }));

        showSuccessModal({ orderId: result.id_order, paymentMethod, total });

    } catch (error) {
        hideLoading();
        console.error('Error al crear orden:', error);
        showNotification(`Error al procesar la orden: ${error.message}`, 'error');
    }
}

/**
 * Genera un ID único para el pedido
 * @returns {string} ID del pedido
 */
function generateOrderId() {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000);
    return `DEL${timestamp.toString().slice(-6)}${random.toString().padStart(3, '0')}`;
}

/**
 * Guarda el pedido en el historial
 * @param {Object} orderData - Datos del pedido
 */
function saveOrderToHistory(orderData) {
    const orders = JSON.parse(localStorage.getItem('orderHistory') || '[]');
    orders.push(orderData);
    localStorage.setItem('orderHistory', JSON.stringify(orders.slice(-10))); // Mantener últimos 10 pedidos
}

// ===== INTERFAZ DE USUARIO =====

/**
 * Muestra el overlay de carga
 */
function showLoading() {
    document.getElementById('loadingOverlay').classList.add('active');
}

/**
 * Oculta el overlay de carga
 */
function hideLoading() {
    document.getElementById('loadingOverlay').classList.remove('active');
}

/**
 * Muestra el modal de éxito
 * @param {Object} orderData - Datos del pedido
 */
function showSuccessModal(orderData) {
    const modal = document.getElementById('successModal');
    const message = document.getElementById('orderMessage');
    const details = document.getElementById('deliveryDetails');

    const paymentText = orderData.paymentMethod === 'card' ? 'Tarjeta' : 'Efectivo';

    message.textContent = `Pedido #${orderData.orderId} confirmado exitosamente`;
    
    details.innerHTML = `
        <strong>🏠 Entrega a domicilio</strong><br>
        ${formData.street} #${formData.exteriorNumber}, ${formData.municipality}<br>
        Total: ${orderData.total} (${paymentText})<br>
        ⏰ Tiempo estimado: 45-60 minutos<br>
        📞 Te contactaremos al: ${formData.phone}
    `;
    
    modal.classList.add('active');
    
    // Guardar información del último pedido
    localStorage.setItem('lastOrder', JSON.stringify(orderData));
}

/**
 * Oculta el modal de éxito
 */
function hideSuccessModal() {
    document.getElementById('successModal').classList.remove('active');
}

// ===== NOTIFICACIONES =====

/**
 * Muestra una notificación al usuario
 * @param {string} message - Mensaje a mostrar
 * @param {string} type - Tipo de notificación (success, warning, error, info)
 */
function showNotification(message, type = 'info') {
    // Remover notificaciones existentes
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => {
        notification.remove();
    });
    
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
        animation: slideInRight 0.3s ease-out;
        max-width: 300px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
        font-size: 14px;
    `;
    
    // Colores según el tipo
    const colors = {
        success: '#4CAF50',
        warning: '#FF9800',
        error: '#f44336',
        info: '#2196F3'
    };
    
    notification.style.background = colors[type] || colors.info;
    
    document.body.appendChild(notification);
    
    // Remover después de 4 segundos
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease-in';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 4000);
}

// ===== NAVEGACIÓN =====

/**
 * Regresa a la página del carrito
 */
function goBack() {
    if (window.history.length > 1) {
        window.history.back();
    } else {
        window.location.href = 'cart.html';
    }
}

/**
 * Va al carrito de compras
 */
function goToCart() {
    window.location.href = 'cart.html';
}

// ===== ACCIONES DEL MODAL =====

/**
 * Inicia un nuevo pedido
 */
function newOrder() {
    hideSuccessModal();
    
    // Limpiar datos del formulario
    localStorage.removeItem('deliveryFormData');
    
    // Ir a la página principal
    window.location.href = 'index.html';
}

/**
 * Redirige al seguimiento del pedido
 */
function trackOrder() {
    hideSuccessModal();
    const lastOrder = JSON.parse(localStorage.getItem('lastOrder'));
    
    if (lastOrder) {
        showNotification(`Rastreando pedido #${lastOrder.orderId}`, 'info');
        
        // Simular seguimiento del pedido
        setTimeout(() => {
            const trackingInfo = `
🍜 Estado del pedido #${lastOrder.orderId}

En preparación
Tiempo estimado: 45-60 min
Repartidor: Se asignará pronto
Total pagado: ${lastOrder.total}

📞 Contacto: ${formData.phone}
📧 Email: ${formData.email}

🏠 Dirección de entrega:
${formData.street} #${formData.exteriorNumber}
${formData.municipality}
${formData.reference ? `Ref: ${formData.reference}` : ''}
            `.trim();
            
            alert(trackingInfo);
        }, 1000);
    } else {
        showNotification('No se encontró información del pedido', 'error');
    }
}

/**
 * Limpia el carrito
 */
function clearCart() {
    cartData = [];
    localStorage.removeItem('cartData');
}

// ===== UTILIDADES =====

/**
 * Formatea número telefónico mientras se escribe
 */
function formatPhone(input) {
    let value = input.value.replace(/\D/g, '');
    if (value.length > 10) value = value.slice(0, 10);
    input.value = value;
}

// ===== EVENTOS ADICIONALES =====

/**
 * Maneja el cierre del modal con tecla Escape
 */
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        hideSuccessModal();
    }
});

/**
 * Cierra el modal al hacer clic en el overlay
 */
document.addEventListener('click', function(e) {
    const modal = document.getElementById('successModal');
    if (e.target === modal) {
        hideSuccessModal();
    }
});

// ===== ANIMACIONES DINÁMICAS =====

/**
 * Añade estilos de animación
 */
function addAnimationStyles() {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        
        @keyframes slideOutRight {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(100%);
                opacity: 0;
            }
        }
        
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        
        .form-group {
            animation: fadeInUp 0.3s ease-out;
        }
        
        .payment-btn {
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .modal-content {
            animation: fadeInUp 0.4s ease-out;
        }
    `;
    document.head.appendChild(style);
}

// Inicializar animaciones
document.addEventListener('DOMContentLoaded', addAnimationStyles);

// ===== FUNCIONES DE DESARROLLO =====

/**
 * Función de debug para desarrollo
 */
window.debugDelivery = function() {
    console.log('=== DELIVERY DEBUG INFO ===');
    console.log('Cart Data:', cartData);
    console.log('Form Data:', formData);
    console.log('Total:', total);
    console.log('Delivery Fee:', deliveryFee);
    console.log('=========================');
};

/**
 * Función para llenar formulario con datos de prueba
 */
window.fillTestData = function() {
    const testData = {
        firstName: 'Juan Carlos',
        lastName: 'Pérez García',
        municipality: 'Tlaxcala',
        street: 'Av. Independencia',
        exteriorNumber: '123',
        reference: 'Casa azul, frente al parque',
        email: 'juan.perez@email.com',
        phone: '2461234567'
    };
    
    Object.keys(testData).forEach(key => {
        const input = document.getElementById(key);
        if (input) {
            input.value = testData[key];
            input.classList.add('success');
        }
    });
    
    saveFormData();
    showNotification('Datos de prueba cargados', 'info');
};

// ===== EXPONER FUNCIONES AL SCOPE GLOBAL =====
window.processPayment = processPayment;
window.goBack = goBack;
window.goToCart = goToCart;
window.trackOrder = trackOrder;
window.newOrder = newOrder;