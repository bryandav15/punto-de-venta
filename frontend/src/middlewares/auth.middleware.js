// Verificar si el usuario está autenticado
export function isAuthenticated() {
  const token = localStorage.getItem('jwt_token');
  const user = localStorage.getItem('admin_user');
  return !!(token && user);
}

// Verificar autenticación y redirigir si no está logueado
export function requireAuth() {
  if (!isAuthenticated()) {
    window.location.href = 'admin_login.html';
    return false;
  }
  return true;
}

// Obtener usuario actual
export function getCurrentUser() {
  const userData = localStorage.getItem('admin_user');
  return userData ? JSON.parse(userData) : null;
}
