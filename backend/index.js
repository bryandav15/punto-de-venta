import express from "express";
import session from "express-session";
import cors from "cors";
import path from "path";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import morgan  from 'morgan';

// Inicializar dotenv
dotenv.config();

// __dirname para ESModules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

//  Rutas de API importadas
import productRoutes from "./routes/product.routes.js"
import adminRoutes from "./routes/admin.routes.js";
import orderRoutes from "./routes/order.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import paymentRoutes from "./routes/payment.routes.js";



//  Inicializar app
const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(morgan('dev'));

//  Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

//  Archivos estáticos
app.use(express.static(path.join(__dirname, "public")));

//  CORS con whitelist
const whitelist = [
  "https://puntodeventa.sandbox.softitlan.com",  // Producción
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5500",      // Live Server
  "http://127.0.0.1:5500",      // Live Server
  "http://192.168.1.94",
  "file://"
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || whitelist.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("No permitido por CORS"));
    }
  },
}));

//  Rutas de API
app.use("/api/products", productRoutes);
app.use("/api/category", categoryRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/order", orderRoutes);
app.use("/api/payment", paymentRoutes);

// Rutas HTML
const R = (page) => path.join(__dirname, "public/pages", `${page}.html`);

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
