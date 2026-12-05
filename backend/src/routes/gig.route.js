import express from "express";
import {
  acceptOffer,
  cancelGig,
  closeGig,
  createGig,
  deleteGig,
  getGig,
  listGigs,
  makeOffer,
  markDelivered,
  rejectOffer,
  reviseOffer,
  withdrawOffer,
  updateGig,
} from "../controllers/gig.controller.js";
import verifyToken from "../Middleware/verifyToken.js";

// Reading is open to everyone; every write needs a signed-in user. Each controller then checks
// whether *this* user may do it (poster, accepted freelancer…) — the buttons in React are not the check.
export default function gigRoute() {
  const router = express.Router();

  router.get("/", listGigs);
  router.post("/", verifyToken, createGig);
  router.patch("/:id", verifyToken, updateGig);
  router.delete("/:id", verifyToken, deleteGig);
  router.get("/:id", getGig);

  router.post("/:id/offers", verifyToken, makeOffer);
  router.patch("/:id/offers/:offerId", verifyToken, reviseOffer);
  router.delete("/:id/offers/:offerId", verifyToken, withdrawOffer);
  router.post("/:id/offers/:offerId/accept", verifyToken, acceptOffer);
  router.post("/:id/offers/:offerId/reject", verifyToken, rejectOffer);

  router.post("/:id/cancel", verifyToken, cancelGig);
  router.post("/:id/deliver", verifyToken, markDelivered);
  router.post("/:id/close", verifyToken, closeGig);

  return router;
}
