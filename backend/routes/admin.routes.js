import express from "express";
import *  as adminCtrl from "../controllers/admin.controller.js";
import authenticateToken from "../middlewares/authMiddleware.middleware.js";
import *  as loginCtrl from "../controllers/login.controller.js";
const router = express.Router();

router.get("/profiles", authenticateToken, adminCtrl.getAdmins);
router.get("/profile", authenticateToken, adminCtrl.getCurrentAdmin);
router.delete("/profiles/:id", authenticateToken, adminCtrl.deleteAdmin);

// Crear nuevo admin (requiere autenticación)
router.post("/profiles", authenticateToken, adminCtrl.createAdmin);

// Recuperación de contraseña (sin autenticación)
router.post("/password/request-reset", adminCtrl.requestPasswordReset);
router.post("/password/reset", adminCtrl.resetPassword);

// Login
router.post("/register", loginCtrl.register);
router.post("/login", loginCtrl.login);
router.post("/recoverPassword",authenticateToken, loginCtrl.forgotPassword)
router.post("/updatePassword",authenticateToken, loginCtrl.resetPassword)
router.post("/createClient", loginCtrl.resetPassword)
export default router;