import { createOrder } from '../services/api.service.js';

// ===== VARIABLES GLOBALES =====
let cartData = [];
let subtotal = 0;
let shipping = 30;
let total = 0;

// ===== INICIALIZACIÓN =====
document.addEventListener('DOMContentLoaded', function() {
    loadCartData();
    renderCart();
    calculateTotals();
    if (cartData.length === 0) loadSampleData();
    addDynamicStyles();
});

// ===== NOTIFICACIONES =====
function showNotification(message, type = 'info') {
    document.querySelectorAll('.notification').forEach(n => n.remove());
    const n = document.createElement('div');
    n.className = `notification ${type}`;
    n.textContent = message;
    n.style.cssText = `
        position: fixed; top: 80px; right: 20px;
        padding: 15px 20px; border-radius: 10px;
        color: white; font-weight: bold; z-index: 1001;
        animation: slideInRight 0.3s ease-out;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;
    n.style.background = {
        success: '#4CAF50', warning: '#FF9800', error: '#f44336', info: '#2196F3'
    }[type] || '#2196F3';
    document.body.appendChild(n);
    setTimeout(() => {
        n.style.animation = 'slideOutRight 0.3s ease-in';
        setTimeout(() => n.remove(), 300);
    }, 3000);
}

// ===== UTILIDADES =====
function formatPrice(p) {
    return p.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 0 });
}

function validateStock(item) {
    const limits = { 'Rollo Flaming Hot': 10, 'Kimchi Roll': 8, 'Yakimeshi': 15 };
    return item.quantity <= (limits[item.name] || 5);
}

// ===== CARGA Y GUARDADO =====
function loadCartData() {
    const saved = localStorage.getItem('cartData');
    const cartTimestamp = localStorage.getItem('cartTimestamp');
    const TWO_HOURS = 2 * 60 * 60 * 1000;

    if (cartTimestamp && Date.now() - parseInt(cartTimestamp) > TWO_HOURS) {
        localStorage.removeItem('cartData');
        localStorage.removeItem('cartTimestamp');
        return;
    }

    if (saved) cartData = JSON.parse(saved);
}
function saveCartData() {
    localStorage.setItem('cartData', JSON.stringify(cartData));
    localStorage.setItem('cartTimestamp', Date.now().toString());
}
function loadSampleData() {
    cartData = [
        { name: "Rollo Flaming Hot", price: 80, quantity: 1, description: "Carne de res jugosa y queso cremoso" },
        { name: "Kimchi Roll", price: 80, quantity: 1, description: "Rollo relleno de res y queso manchego" }
    ];
    renderCart(); calculateTotals(); saveCartData();
}

// ===== RENDERIZADO =====
function renderCart() {
    const cont = document.getElementById('cartItems');
    if (!cartData.length) return showEmptyCart();
    cont.innerHTML = '';
    cartData.forEach((item, i) => cont.appendChild(createCartItemHTML(item, i)));
}

function createCartItemHTML(item, index) {
    const el = document.createElement('div');
    el.className = 'cart-item';
    el.innerHTML = `
        <div class="item-info">
            <div class="item-name">${item.name}</div>
            <div class="item-details">${item.description || 'Delicioso producto de cocina oriental'}</div>
            <div class="quantity-controls">
                <button class="qty-btn" onclick="updateQuantity(${index}, -1)">-</button>
                <span class="qty-display">${item.quantity}</span>
                <button class="qty-btn" onclick="updateQuantity(${index}, 1)">+</button>
            </div>
        </div>
        <div class="item-price">$${item.price * item.quantity}</div>
        <button class="remove-item" onclick="removeItem(${index})" title="Eliminar producto">×</button>
    `;
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    setTimeout(() => {
        el.style.transition = 'all 0.3s ease';
        el.style.opacity = '1';
        el.style.transform = 'translateY(0)';
    }, index * 100);
    return el;
}

function showEmptyCart() {
    document.getElementById('cartItems').innerHTML = `
        <div class="empty-cart">
            <div class="empty-icon">🛒</div>
            <h3>Tu carrito está vacío</h3>
            <p>Agrega algunos productos deliciosos para continuar</p>
            <button class="continue-shopping-btn" onclick="window.location.href='index.html'">Continuar Comprando</button>
        </div>`;
}

// ===== MODIFICAR CANTIDADES =====
function updateQuantity(index, change) {
    const item = cartData[index];
    item.quantity = Math.max(0, item.quantity + change);
    if (item.quantity === 0) {
        cartData.splice(index, 1);
        showNotification('Producto eliminado del carrito', 'info');
    }
    saveCartData();
    renderCart();
    calculateTotals();
}

// ===== CÁLCULOS =====
function calculateTotals() {
    subtotal = cartData.reduce((sum, i) => sum + i.price * i.quantity, 0);
    shipping = subtotal >= 200 ? 0 : 30;
    total = subtotal + shipping;
    updateTotalDisplay();
}
function updateTotalDisplay() {
    document.getElementById('subtotal').textContent = `$${subtotal}`;
    document.getElementById('shipping').textContent = shipping === 0 ? 'GRATIS' : `$${shipping}`;
    document.getElementById('total').textContent = `$${total}`;
    const totalEl = document.getElementById('total');
    totalEl.style.transform = 'scale(1.1)';
    setTimeout(() => totalEl.style.transform = 'scale(1)', 200);
}

// ===== ACCIONES =====
function removeItem(i) {
    if (!confirm('¿Eliminar este producto?')) return;
    const name = cartData[i].name;
    cartData.splice(i, 1);
    saveCartData();
    renderCart();
    calculateTotals();
    showNotification(`${name} eliminado`, 'error');
}
function clearCart() {
    if (!confirm('¿Vaciar carrito?')) return;
    cartData = [];
    saveCartData();
    renderCart();
    calculateTotals();
    showNotification('Carrito vaciado', 'info');
}
function goBack() {
    if (history.length > 1) history.back();
    else location.href = 'index.html';
}

// ===== PROCESAMIENTO DE PEDIDO =====
async function processOrder() {
    if (!cartData.length) return showNotification('Tu carrito está vacío', 'warning');

    showLoading();
    try {
        // Preparar datos para la orden
        const orderData = {
            id_client: 1, // Por ahora cliente por defecto, después se puede hacer login de clientes
            order_date: new Date().toISOString().slice(0, 19).replace('T', ' '),
            payment_type: 'delivery',
            total: total,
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
        console.log('Orden creada:', result);

        hideLoading();
        showSuccessModal('delivery', {
            orderId: result.id_order,
            type: 'delivery',
            items: cartData,
            subtotal,
            shipping,
            total
        });
        clearCart();
    } catch (error) {
        hideLoading();
        console.error('Error al crear orden:', error);
        showNotification('Error al procesar la orden: ' + error.message, 'error');
    }
}

async function processPickup() {
    if (!cartData.length) return showNotification('Tu carrito está vacío', 'warning');

    showLoading();
    try {
        // Preparar datos para la orden
        const orderData = {
            id_client: 1, // Por ahora cliente por defecto
            order_date: new Date().toISOString().slice(0, 19).replace('T', ' '),
            payment_type: 'pickup',
            total: subtotal, // Sin envío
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
        console.log('Orden creada:', result);

        hideLoading();
        showSuccessModal('pickup', {
            orderId: result.id_order,
            type: 'pickup',
            items: cartData,
            subtotal,
            shipping: 0,
            total: subtotal
        });
        clearCart();
    } catch (error) {
        hideLoading();
        console.error('Error al crear orden:', error);
        showNotification('Error al procesar la orden: ' + error.message, 'error');
    }
}

function generateOrderId() {
    const t = Date.now(), r = Math.floor(Math.random() * 1000);
    return `TAO${t.toString().slice(-6)}${r.toString().padStart(3, '0')}`;
}

// ===== MODALES =====
function showSuccessModal(type, order) {
    const modal = document.getElementById('successModal');
    const msg = document.getElementById('orderMessage');
    msg.textContent = type === 'delivery'
        ? `Tu pedido #${order.orderId} será entregado en 30-45 minutos. Total: $${order.total}`
        : `Tu pedido #${order.orderId} estará listo en 15-20 minutos. Total: $${order.total}`;
    modal.classList.add('active');
    localStorage.setItem('lastOrder', JSON.stringify(order));
}
function hideSuccessModal() {
    document.getElementById('successModal').classList.remove('active');
}
function newOrder() {
    hideSuccessModal(); clearCart(); goBack();
}
function trackOrder() {
    hideSuccessModal();
    const order = JSON.parse(localStorage.getItem('lastOrder'));
    if (!order) return showNotification('No hay pedidos recientes', 'info');
    alert(`Estado del pedido #${order.orderId}\n\nEn preparación\nEstimado: ${order.type === 'delivery' ? '30-45' : '15-20'} min\nTotal: $${order.total}`);
}

// ===== LOADING OVERLAY =====
function showLoading() { document.getElementById('loadingOverlay').classList.add('active'); }
function hideLoading() { document.getElementById('loadingOverlay').classList.remove('active'); }

// ===== ANIMACIONES =====
function addDynamicStyles() {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight { from {transform:translateX(100%);opacity:0;} to {transform:translateX(0);opacity:1;} }
        @keyframes slideOutRight { from {transform:translateX(0);opacity:1;} to {transform:translateX(100%);opacity:0;} }
    `;
    document.head.appendChild(style);
}

// ===== EXPONER FUNCIONES AL SCOPE GLOBAL (para onclick en HTML) =====
window.updateQuantity = updateQuantity;
window.removeItem = removeItem;
window.clearCart = clearCart;
window.goBack = goBack;
window.processOrder = processOrder;
window.processPickup = processPickup;
window.hideSuccessModal = hideSuccessModal;
window.newOrder = newOrder;
window.trackOrder = trackOrder;
