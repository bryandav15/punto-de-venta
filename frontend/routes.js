// Rutas relativas - funcionan tanto en desarrollo como en producción
const ROUTES = {
    // Rutas de administración
    admin: {
        login: 'admin_login.html',
        dashboard: 'admin_dashboard.html',
        profiles: 'administrar_perfiles.html',
        createProfile: 'crear_perfil.html',
    },
    // Rutas de autenticación
    auth: {
        recoverPassword: 'recuperar_contrasena.html',
        changePassword: 'cambio_contrasena.html',
    },
    // Rutas de platillos
    dishes: {
        add: 'agregar_platillo.html',
        edit: 'editar_platillo.html',
    },
    // Rutas de punto de venta
    pos: {
        index: 'index.html',
        cart: 'cart.html',
        delivery: 'delivery.html',
        payment: 'pagotarjeta.html',
    }
};

// Función helper para navegar
function navigateTo(route) {
    window.location.href = route;
}

// Hacer disponible globalmente
if (typeof window !== 'undefined') {
    window.ROUTES = ROUTES;
    window.navigateTo = navigateTo;
}