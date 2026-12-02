import express from "express";
import { getBoard } from "../controllers/board.controller.js";

// Find work. Public: anyone may browse the board, signed in or not.
export default function boardRoute() {
  const router = express.Router();
  router.get("/", getBoard);
  return router;
}
