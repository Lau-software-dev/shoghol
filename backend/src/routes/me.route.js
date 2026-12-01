import express from "express";
import { myGigs, myOffers } from "../controllers/me.controller.js";
import verifyToken from "../Middleware/verifyToken.js";

// My jobs. Everything here is about the signed-in user, so every route needs a token (401 without one).
export default function meRoute() {
  const router = express.Router();
  router.use(verifyToken);
  router.get("/gigs", myGigs);
  router.get("/offers", myOffers);
  return router;
}
