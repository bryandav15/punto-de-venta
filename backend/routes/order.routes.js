import express from "express";

import * as orderCtrl from "../controllers/order.controller.js";

const router = express.Router();

router.get("/", orderCtrl.getOrder);
router.post("/item", orderCtrl.createOrder);
router.patch("/item/:id", orderCtrl.modifyOrder);
router.patch("/item/markReady/:id", orderCtrl.markReadyOrder);
router.patch("/item/markSent/:id", orderCtrl.markSentOrder);
router.patch("/address", orderCtrl.updateClientAddress);
export default router;