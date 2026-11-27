# Guía Completa: Pagos con Mercado Pago en el Punto de Venta

Esta guía explica **cómo funciona paso a paso** la integración de pagos con **Mercado Pago (Checkout Pro)** en el proyecto de Punto de Venta, qué archivos participan, **dónde obtener el Access Token en Mercado Pago** y **qué cambios debe hacer tu amigo** para adaptarlo a su propia tienda.

---

## 1. ¿Cómo funciona el pago con Mercado Pago en este proyecto?

El sistema utiliza **Checkout Pro** de Mercado Pago mediante el SDK oficial de Node.js (`mercadopago` v2). En lugar de pedir los datos de la tarjeta directamente en tu página (lo cual requiere certificación PCI), tu servidor crea una **Preferencia de Pago** y redirige al cliente a la pasarela segura de Mercado Pago.

### Flujo completo paso a paso

```mermaid
sequenceDiagram
    actor Cliente
    participant Front as Frontend (pagotarjeta.js / payment_success.js)
    participant Back as Backend Node.js (payment.controller.js)
    participant MP as Mercado Pago API
    participant DB as Base de Datos (MySQL)

    Cliente->>Front: 1. Da clic en "PROCEDER AL PAGO SEGURO"
    Front->>Back: 2. POST /api/payment/create-preference (items, total, cliente)
    Back->>MP: 3. preference.create(...) usando MERCADOPAGO_ACCESS_TOKEN
    MP-->>Back: 4. Devuelve preferenceId e initPoint (URL de pago)
    Back-->>Front: 5. Devuelve initPoint
    Front->>Front: 6. Guarda pendingOrderData en localStorage
    Front->>Cliente: 7. Redirige a initPoint (checkout de Mercado Pago)
    Cliente->>MP: 8. Ingresa tarjeta / paga en Mercado Pago
    MP-->>Cliente: 9. Redirige a back_urls (payment_success.html?payment_id=...&status=approved)
    Cliente->>Front: 10. Carga payment_success.html
    Front->>Back: 11. POST /api/payment/confirm-order (paymentId + pendingOrderData)
    Back->>MP: 12. payment.get(paymentId) para verificar que el pago sea real y esté "approved"
    MP-->>Back: 13. Confirma status = "approved" y últimos 4 dígitos
    Back->>DB: 14. Inserta en tabla `order` y `order_detail`
    Back-->>Front: 15. Responde { success: true, orderId }
    Front->>Cliente: 16. Limpia carrito y muestra número de orden
```

### ¿Qué pasa si el pago falla o queda pendiente?
- Si el pago es **rechazado**: Mercado Pago redirige a `payment_failure.html` (donde el cliente puede reintentar).
- Si el pago queda **pendiente** (por ejemplo, revisión o pago en efectivo si estuviera habilitado): redirige a `payment_pending.html`.
- Además, Mercado Pago puede enviar notificaciones automáticas al endpoint `POST /api/payment/webhook` (`notification_url`), aunque en este proyecto la creación final de la orden se ejecuta al regresar a `payment_success.html` mediante `POST /api/payment/confirm-order` (verificando siempre del lado del servidor con `verifyPayment(paymentId)` que el pago realmente esté `approved`).

---

## 2. Archivos del código de pagos (qué hace cada uno)

En la carpeta que se copió a tus Descargas (`punto_de_venta_completo`), tienes el **frontend** y el **backend** completos. Los archivos específicos de pagos son:

### Backend (`backend/`)
| Archivo | Qué hace |
| :--- | :--- |
| `services/mercadopago.service.js` | Inicializa el cliente `MercadoPagoConfig` con `MERCADOPAGO_ACCESS_TOKEN`. Contiene `createPaymentPreference()`, `verifyPayment()`, `processWebhookNotification()` e `isMercadoPagoConfigured()`. |
| `controllers/payment.controller.js` | Expone la lógica de los 4 endpoints: `createPreference`, `webhook`, `verifyPaymentStatus` y `confirmOrder` (este último verifica el pago con Mercado Pago, guarda la orden en MySQL y dispara notificaciones de WhatsApp). |
| `routes/payment.routes.js` | Define las rutas `/create-preference`, `/webhook`, `/verify/:paymentId` y `/confirm-order`. |
| `index.js` | Monta las rutas bajo `/api/payment`, configura **CORS** (`whitelist`) y arranca el servidor Express. |
| `db/configdb.conf.js` | Conexión (`pool`) a MySQL usando las variables de entorno `DB_*`. |
| `.env.example` | Plantilla con todas las variables de entorno necesarias (Puerto, BD, Mercado Pago, URLs, etc.). |

### Frontend (`frontend/`)
| Archivo | Qué hace |
| :--- | :--- |
| `pagotarjeta.html` | Pantalla de resumen del pedido y botón "PROCEDER AL PAGO SEGURO". |
| `src/scripts/pagotarjeta.js` | Lee el carrito (`cartData`) y datos del cliente (`deliveryFormData` o `pickupFormData`) desde `localStorage`, llama a `POST /api/payment/create-preference`, guarda `pendingOrderData` y redirige a `result.initPoint`. |
| `payment_success.html` | Página de retorno cuando el pago es exitoso. |
| `src/scripts/payment_success.js` | Lee `payment_id` y `status` de la URL, toma `pendingOrderData` de `localStorage`, llama a `POST /api/payment/confirm-order` y limpia el carrito. |
| `payment_failure.html` | Página de retorno cuando el pago falla (permite reintentar). |
| `payment_pending.html` | Página de retorno cuando el pago queda pendiente. |

---

## 3. ¿Dónde encontrar el Access Token en Mercado Pago?

Tu amigo necesita una cuenta de **Mercado Pago** (del país donde vaya a cobrar, por ejemplo México). Para obtener sus credenciales:

1. Entra a **[Mercado Pago Developers](https://www.mercadopago.com.mx/developers)** (o el dominio de su país, ej. `.com.ar`, `.com.co`, etc.) e inicia sesión con la cuenta de Mercado Pago de la tienda.
2. Ve a **Tus integraciones** (arriba a la derecha o en el panel principal).
3. Haz clic en **Crear aplicación**:
   - **Nombre de la aplicación**: Por ejemplo `Tienda Mi Negocio`.
   - **¿Qué tipo de solución de pago vas a integrar?**: Selecciona **Pagos online**.
   - **¿Estás usando una plataforma de e-commerce?**: Selecciona **No** (integración propia / API).
   - **¿Qué producto estás integrando?**: Selecciona **Checkout Pro**.
   - Acepta los términos y crea la aplicación.
4. Dentro de tu aplicación recién creada, ve al menú izquierdo:
   - **Credenciales de prueba (Sandbox)**: Úsalas mientras desarrollas o haces pruebas con tarjetas ficticias. Copia el **Access Token** (empieza normalmente con `TEST-...`).
   - **Credenciales de producción**: Cuando la tienda ya vaya a cobrar dinero real, entra a **Credenciales de producción**, completa el formulario de activación (rubro y sitio web) y copia el **Access Token** de producción (empieza con `APP_USR-...`).

> [!IMPORTANT]
> El **Access Token** es privado y **NUNCA** debe ir en el frontend (`HTML`/`JS` del navegador). Solo se coloca en el archivo `.env` del backend (`MERCADOPAGO_ACCESS_TOKEN`).

---

## 4. Pasos que debe seguir tu amigo para aplicarlo en su tienda

### Paso 1: Instalar dependencias del Backend
En una terminal dentro de la carpeta `backend/`:
```bash
npm install
```
*(La librería clave de pagos que ya viene en `package.json` es `"mercadopago": "^2.12.0"`).*

### Paso 2: Crear y configurar el archivo `.env`
Dentro de `backend/`, copia `.env.example` y renómbralo a `.env`. Llena los valores de tu tienda:
```env
PORT=3000

# Base de datos MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=tu_usuario_mysql
DB_PASS=tu_password_mysql
DB_NAME=tu_base_de_datos

# Mercado Pago (pega aquí tu Access Token de Prueba o Producción)
MERCADOPAGO_ACCESS_TOKEN=APP_USR-xxxxxxxxxxxxxxxxxxxxxxxxxxxx

# URLs de tu servidor y de tu tienda frontend
BASE_URL=https://api.tutienda.com
FRONTEND_URL=https://tutienda.com
```
> [!TIP]
> Si está probando en su computadora local:
> `BASE_URL=http://localhost:3000`
> `FRONTEND_URL=http://localhost:5500` (o el puerto donde corra su frontend, por ejemplo Live Server).

### Paso 3: Qué cambiar en el código del Backend

1. **`backend/index.js` (CORS - líneas 39-47)**:
   Agregar el dominio real de la tienda de tu amigo en `whitelist`:
   ```js
   const whitelist = [
     "https://tutienda.com",
     "https://www.tutienda.com",
     "http://localhost:3000",
     "http://localhost:5500",
     "http://127.0.0.1:5500"
   ];
   ```
2. **`backend/services/mercadopago.service.js`**:
   - **Moneda (`currency_id`, línea 67)**: Actualmente está en `'MXN'` (pesos mexicanos). Si su tienda es de otro país, cambiar a `'ARS'`, `'COP'`, `'CLP'`, `'PEN'`, etc.
   - **Nombre en el estado de cuenta (`statement_descriptor`, línea 109)**: Cambiar `'TAO FU RESTAURANT'` por el nombre de su tienda (máximo ~13-16 caracteres sin símbolos raros).
   - **Rutas de retorno (`back_urls`, líneas 96-98)**: Verificar que `payment_success.html`, `payment_failure.html` y `payment_pending.html` existan exactamente en `${frontendUrl}/payment_success.html` (si los pone dentro de una subcarpeta, ajustar la ruta ahí).
   - **Métodos de pago excluidos (`excluded_payment_types`, líneas 111-115)**: Actualmente excluye `'ticket'` (OXXO/efectivo) y `'atm'` (cajero) y fija `installments: 1` (1 exhibición). Si quiere aceptar efectivo o meses sin intereses, puede quitar esas líneas.
   - **Nota sobre `auto_return: 'approved'`**: Mercado Pago exige que las `back_urls` sean URLs válidas. En producción funciona mejor con `https://`. Si en `http://localhost` llega a dar error de `auto_return invalid`, puede comentar temporalmente la línea `auto_return: 'approved'` mientras prueba en local.
3. **`backend/controllers/payment.controller.js`**:
   - **`confirmOrder` (líneas 271-286)**: Aquí inserta la orden en las tablas `order` y `order_detail` de MySQL. Tu amigo debe asegurarse de que su base de datos tenga esas tablas/columnas (incluida `mercadopago_payment_id` y `paid_with_card`) o adaptar esa consulta SQL a las tablas de su propia tienda.
   - **Notificaciones de WhatsApp (líneas 308-324)**: Si tu amigo no va a usar WhatsApp/Twilio/n8n, puede comentar o eliminar esas llamadas para que no intente enviar mensajes.

### Paso 4: Qué cambiar en el código del Frontend

1. **Cambiar la URL de la API (`API_URL`)**:
   En los archivos del frontend está apuntando al servidor anterior (`https://puntodeventa.sandbox.softitlan.com`). Tu amigo debe cambiar `API_URL` por la URL de su propio backend (por ejemplo `http://localhost:3000` en local o `https://api.tutienda.com` en producción) en:
   - `frontend/src/scripts/pagotarjeta.js` (línea 1)
   - `frontend/src/scripts/payment_success.js` (línea 1)
   - *(Y si usa todo el POS completo, también en `frontend/src/services/api.service.js`, `admin_login.js`, `crear_perfil.js`, `recuperar_contrasena.js`, `reset_password.js`).*
2. **Personalizar textos e imagen de marca**:
   - En `pagotarjeta.html`, `payment_success.html`, `payment_failure.html` y `payment_pending.html`, cambiar los `<title>` que dicen `"Cocina Oriental"` o `"Tao Fu"` por el nombre de su tienda.
3. **Si solo quiere usar el módulo de pagos en su propia tienda**:
   Solo necesita copiar:
   - Del **backend**: `services/mercadopago.service.js`, `controllers/payment.controller.js`, `routes/payment.routes.js`, la línea `app.use("/api/payment", paymentRoutes);` en `index.js`, y el paquete `mercadopago` en `package.json`.
   - Del **frontend**: `pagotarjeta.html`, `src/scripts/pagotarjeta.js`, `payment_success.html`, `src/scripts/payment_success.js`, `payment_failure.html` y `payment_pending.html` (asegurándose de guardar en `localStorage` la variable `cartData` con `{ id, name, description, quantity, price }` antes de ir a `pagotarjeta.html`).

---

## 5. Cómo probar los pagos sin gastar dinero real

1. Usa el **Access Token de Prueba (`TEST-...`)** en `MERCADOPAGO_ACCESS_TOKEN` dentro de `.env`.
2. Inicia el backend:
   ```bash
   npm run dev
   ```
   Deberías ver en consola: `[MERCADOPAGO SERVICE] Cliente de MercadoPago inicializado correctamente`.
3. Entra a la documentación oficial de **[Tarjetas de prueba de Mercado Pago](https://www.mercadopago.com.mx/developers/es/docs/checkout-pro/additional-content/test-cards)** para usar los números de tarjeta de prueba (por ejemplo, una para pago aprobado `APRO` y otra para pago rechazado).
4. **Importante para probar Webhooks en local**: Mercado Pago no puede enviar notificaciones webhook a `http://localhost:3000`. Si quieres probar `/api/payment/webhook` en local, usa **ngrok** (`ngrok http 3000`) y pon la URL `https://...ngrok-free.dev` en `BASE_URL`.
