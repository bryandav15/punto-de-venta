// Configuración base
const API_URL = 'https://puntodeventa.sandbox.softitlan.com';

// Helper para manejar respuestas
async function handleResponse(response) {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Error en el servidor' }));
    throw new Error(error.message || 'Error en el servidor');
  }
  return response.json();
}

// Helper para obtener token
function getToken() {
  return localStorage.getItem('jwt_token');
}

// Helper para headers con auth
function getAuthHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${getToken()}`
  };
}

// === ADMIN AUTH ===
export async function login(email, password) {
  const response = await fetch(`${API_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  return handleResponse(response);
}

export async function getAdminProfiles() {
  const response = await fetch(`${API_URL}/api/admin/profiles`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  return handleResponse(response);
}

export async function registerAdmin(data) {
  const response = await fetch(`${API_URL}/api/admin/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return handleResponse(response);
}

export async function deleteAdmin(email) {
  const response = await fetch(`${API_URL}/api/admin/profiles/${email}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  return handleResponse(response);
}

// === PRODUCTS ===
export async function getAllProducts() {
  const response = await fetch(`${API_URL}/api/products/all`, {
    method: 'GET'
  });
  return handleResponse(response);
}

export async function getAvailableProducts(categoryId = null) {
  let url = `${API_URL}/api/products/available`;
  if (categoryId) {
    url += `?id_category=${categoryId}`;
  }
  const response = await fetch(url, {
    method: 'GET'
  });
  return handleResponse(response);
}

export async function updateProductAvailability(productId, isAvailable) {
  const response = await fetch(`${API_URL}/api/products/update`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: productId,
      is_available: isAvailable
    })
  });
  return handleResponse(response);
}

export async function getProductById(productId) {
  const response = await fetch(`${API_URL}/api/products/${productId}`, {
    method: 'GET'
  });
  return handleResponse(response);
}

export async function updateProduct(productId, formData) {
  const response = await fetch(`${API_URL}/api/products/update`, {
    method: 'PUT',
    body: formData // FormData para subir imagen
  });
  return handleResponse(response);
}

export async function createProduct(formData) {
  const response = await fetch(`${API_URL}/api/products/create`, {
    method: 'POST',
    body: formData // FormData para subir imagen
  });
  return handleResponse(response);
}

export async function deleteProduct(productId) {
  const response = await fetch(`${API_URL}/api/products/delete/${productId}`, {
    method: 'DELETE'
  });
  return handleResponse(response);
}

// === CATEGORIES ===
export async function getAllCategories() {
  const response = await fetch(`${API_URL}/api/category/all`, {
    method: 'GET'
  });
  return handleResponse(response);
}

// === ORDERS ===
export async function createOrder(orderData) {
  const response = await fetch(`${API_URL}/api/order/item`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orderData)
  });
  return handleResponse(response);
}

export async function getAllOrders() {
  const response = await fetch(`${API_URL}/api/order/`, {
    method: 'GET'
  });
  return handleResponse(response);
}

export async function modifyOrder(orderId, orderDetails) {
  const response = await fetch(`${API_URL}/api/order/item/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_details: orderDetails })
  });
  return handleResponse(response);
}

export async function markOrderReady(orderId, isReady) {
  const response = await fetch(`${API_URL}/api/order/item/markReady/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_ready_to_prepare: isReady })
  });
  return handleResponse(response);
}

export async function markOrderSent(orderId, isSent) {
  const response = await fetch(`${API_URL}/api/order/item/markSent/${orderId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_sent_to_client: isSent })
  });
  return handleResponse(response);
}
