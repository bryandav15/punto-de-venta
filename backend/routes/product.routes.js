// routes/product.js
import express from "express";
import multer from "multer";
import * as productCtrl from "../controllers/product.controller.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" }); // carpeta temporal

// CRUD for products
router.post("/create", upload.single("image"),        productCtrl.createProduct);
router.get("/all",            productCtrl.getProducts);
router.get("/available",      productCtrl.getAvailableProducts);
router.get("/:id",            productCtrl.getProductById);
router.put("/update", upload.single("image"), productCtrl.updateProduct);
router.delete("/delete/:id",  productCtrl.deleteProduct);

export default router;
