import mongoose from "mongoose";

// A job someone posted. Its status is the single source of truth for the status track:
// open → assigned → delivered → closed, or cancelled (a stop, only from open).
export const GIG_STATUS = Object.freeze({
  OPEN: "open",
  ASSIGNED: "assigned",
  DELIVERED: "delivered",
  CLOSED: "closed",
  CANCELLED: "cancelled",
});

const GigSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    category: { type: String, required: true, trim: true, maxlength: 40 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    budget: { type: Number, required: true, min: 1, max: 10000 },
    // A calendar day, "YYYY-MM-DD", like the frontend: no time zone can shift it.
    wantedBy: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    poster: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: Object.values(GIG_STATUS), default: GIG_STATUS.OPEN, index: true },
    // Bumped by every write that depends on the job being open (new offer, accept, cancel). Two such
    // writes in parallel transactions then touch the same document, so MongoDB lets only one through.
    revision: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.model("Gig", GigSchema);
