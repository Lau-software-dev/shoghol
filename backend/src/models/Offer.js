import mongoose from "mongoose";

export const OFFER_STATUS = Object.freeze({
  PENDING: "pending",
  ACCEPTED: "accepted",
  REJECTED: "rejected", // the poster said no to this one
  AUTO_REJECTED: "auto_rejected", // another offer was accepted, or the job was cancelled
});

// Offers live in their own collection (not inside the gig) so accepting one is a real multi-document
// change — which is why accept runs in a transaction.
const OfferSchema = new mongoose.Schema(
  {
    gig: { type: mongoose.Schema.Types.ObjectId, ref: "Gig", required: true },
    freelancer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true, min: 1, max: 10000 },
    days: { type: Number, required: true, min: 1, max: 90 },
    message: { type: String, required: true, trim: true, maxlength: 280 },
    status: { type: String, enum: Object.values(OFFER_STATUS), default: OFFER_STATUS.PENDING },
  },
  { timestamps: true },
);

// One offer per person per job.
OfferSchema.index({ gig: 1, freelancer: 1 }, { unique: true });

// The house rule, enforced by the database as a last line: at most one accepted offer per job.
OfferSchema.index(
  { gig: 1 },
  { unique: true, partialFilterExpression: { status: OFFER_STATUS.ACCEPTED }, name: "one_accepted_per_gig" },
);

export default mongoose.model("Offer", OfferSchema);
