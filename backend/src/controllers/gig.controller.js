import mongoose from "mongoose";
import Gig, { GIG_STATUS } from "../models/Gig.js";
import Offer, { OFFER_STATUS } from "../models/Offer.js";
import { readSession } from "../utils/generateTokenAndSetCookie.js";
import { fail } from "../utils/httpError.js";
import { cleanGig, cleanOffer } from "../utils/validateGig.js";

// Jobs and offers. The house rule lives here:
//   - a job has at most one accepted offer, and accepting it rejects every other pending offer
//     in the same transaction;
//   - a job that is not Open takes no offers;
//   - nobody offers on their own job.
// Every write answers with the whole job as the caller may now see it, like GET /api/gigs/:id.

const NOT_FOUND = "There is no job at this address.";
const NOT_OPEN = "This job is no longer taking offers.";

const sameId = (a, b) => Boolean(a) && Boolean(b) && String(a) === String(b);
const day = (date) => date.toISOString().slice(0, 10);

/** Runs work(session) in one MongoDB transaction; retried by the driver on a write conflict. */
async function inTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function findGig(id, session = null) {
  if (!mongoose.isValidObjectId(id)) fail(404, "not_found", NOT_FOUND);
  const gig = await Gig.findById(id).session(session);
  if (!gig) fail(404, "not_found", NOT_FOUND);
  return gig;
}

function posterOnly(gig, userId) {
  if (!sameId(gig.poster, userId)) fail(403, "not_poster", "Only the person who posted this job can do that.");
}

const person = (user) => (user ? { name: user.name, email: user.email } : { name: "Deleted account", email: "" });

const offerJson = (offer) => ({
  id: String(offer._id),
  freelancer: { ...person(offer.freelancer), skills: offer.freelancer?.skills ?? "" },
  amount: offer.amount,
  days: offer.days,
  message: offer.message,
  status: offer.status,
});

/**
 * The job as this viewer may see it: the poster gets every offer, anyone else only their own (if any).
 * Everyone gets offerCount.
 */
async function viewFor(gigId, viewerId) {
  const gig = await Gig.findById(gigId).populate("poster", "name email");
  const offers = await Offer.find({ gig: gigId }).sort({ createdAt: 1 }).populate("freelancer", "name email skills");
  const isPoster = sameId(gig.poster?._id, viewerId);
  const visible = isPoster ? offers : offers.filter((o) => sameId(o.freelancer?._id, viewerId));
  return {
    id: String(gig._id),
    title: gig.title,
    category: gig.category,
    description: gig.description,
    budget: gig.budget,
    wantedBy: gig.wantedBy,
    postedAt: day(gig.createdAt),
    poster: person(gig.poster),
    status: gig.status,
    offerCount: offers.length,
    offers: visible.map(offerJson),
  };
}

const answer = async (res, gigId, viewerId, status = 200) =>
  res.status(status).json({ success: true, gig: await viewFor(gigId, viewerId) });

// ── Reading ────────────────────────────────────────────────────────────────────────────

/** GET /api/gigs?status=open&category=Design — newest first, as cards (no offers). */
export async function listGigs(req, res) {
  const filter = {};
  if (Object.values(GIG_STATUS).includes(req.query.status)) filter.status = req.query.status;
  if (typeof req.query.category === "string" && req.query.category.trim()) filter.category = req.query.category.trim();

  const gigs = await Gig.find(filter).sort({ createdAt: -1 }).limit(50).populate("poster", "name email");
  const counts = await Offer.aggregate([
    { $match: { gig: { $in: gigs.map((g) => g._id) } } },
    { $group: { _id: "$gig", n: { $sum: 1 } } },
  ]);
  const countOf = new Map(counts.map((c) => [String(c._id), c.n]));

  return res.status(200).json({
    success: true,
    gigs: gigs.map((g) => ({
      id: String(g._id),
      title: g.title,
      category: g.category,
      budget: g.budget,
      wantedBy: g.wantedBy,
      postedAt: day(g.createdAt),
      poster: person(g.poster),
      status: g.status,
      offerCount: countOf.get(String(g._id)) ?? 0,
    })),
  });
}

/** GET /api/gigs/:id — anyone may look; what they see depends on who they are. */
export async function getGig(req, res) {
  const gig = await findGig(req.params.id);
  const session = await readSession(req);
  return answer(res, gig._id, session?.userId);
}

// ── Writing (all behind verifyToken) ──────────────────────────────────────────────────

/** POST /api/gigs */
export async function createGig(req, res) {
  const fields = cleanGig(req.body);
  const gig = await Gig.create({ ...fields, poster: req.userId });
  return answer(res, gig._id, req.userId, 201);
}

export async function updateGig(req, res) {
  const gig = await findGig(req.params.id);
  posterOnly(gig, req.userId);
  if (gig.status !== GIG_STATUS.OPEN) fail(409, "not_open", "Only an open job can be edited.");

  const fields = cleanGig(req.body);
  Object.assign(gig, fields);
  await gig.save();

  return answer(res, gig._id, req.userId);
}

export async function deleteGig(req, res) {
  const gig = await findGig(req.params.id);
  posterOnly(gig, req.userId);
  if (gig.status !== GIG_STATUS.OPEN) fail(409, "not_open", "Only an open job can be deleted.");

  await Offer.deleteMany({ gig: gig._id });
  await gig.deleteOne();

  return res.status(200).json({ success: true, id: String(gig._id) });
}

/** POST /api/gigs/:id/offers  { amount, days, message } */
export async function makeOffer(req, res) {
  const fields = cleanOffer(req.body);
  const gigId = await inTransaction(async (session) => {
    const gig = await findGig(req.params.id, session);
    if (sameId(gig.poster, req.userId)) fail(403, "own_job", "You cannot offer on your own job.");
    if (gig.status !== GIG_STATUS.OPEN) fail(409, "not_open", NOT_OPEN);
    if (await Offer.exists({ gig: gig._id, freelancer: req.userId }).session(session))
      fail(409, "already_offered", "You have already offered on this job.");

    // Touch the job only while it is still open, so an accept or cancel racing this offer conflicts with it.
    const still = await Gig.updateOne(
      { _id: gig._id, status: GIG_STATUS.OPEN },
      { $inc: { revision: 1 } },
      { session },
    );
    if (!still.modifiedCount) fail(409, "not_open", NOT_OPEN);

    await Offer.create([{ ...fields, gig: gig._id, freelancer: req.userId }], { session });
    return gig._id;
  }).catch((err) => {
    // Two offers from the same person at once: the unique index stops the second.
    if (err?.code === 11000) fail(409, "already_offered", "You have already offered on this job.");
    throw err;
  });
  return answer(res, gigId, req.userId, 201);
}

/** POST /api/gigs/:id/offers/:offerId/accept — one yes; every other pending offer is rejected with it. */
export async function acceptOffer(req, res) {
  const gigId = await inTransaction(async (session) => {
    const gig = await findGig(req.params.id, session);
    posterOnly(gig, req.userId);
    if (gig.status !== GIG_STATUS.OPEN) fail(409, "not_open", NOT_OPEN);

    const { offerId } = req.params;
    const chosen = mongoose.isValidObjectId(offerId)
      ? await Offer.findOne({ _id: offerId, gig: gig._id }).session(session)
      : null;
    if (chosen?.status !== OFFER_STATUS.PENDING) fail(409, "offer_gone", "That offer can no longer be accepted.");

    const moved = await Gig.updateOne(
      { _id: gig._id, status: GIG_STATUS.OPEN },
      { $set: { status: GIG_STATUS.ASSIGNED }, $inc: { revision: 1 } },
      { session },
    );
    if (!moved.modifiedCount) fail(409, "not_open", NOT_OPEN);

    await Offer.updateOne({ _id: chosen._id }, { $set: { status: OFFER_STATUS.ACCEPTED } }, { session });
    await Offer.updateMany(
      { gig: gig._id, status: OFFER_STATUS.PENDING, _id: { $ne: chosen._id } },
      { $set: { status: OFFER_STATUS.AUTO_REJECTED } },
      { session },
    );
    return gig._id;
  });
  return answer(res, gigId, req.userId);
}

// ── The freelancer's own offer: revise or withdraw it while it is still pending ───────────────

/** The offer on this job, if it is this user's and can still change; otherwise 404, 403 or 409. */
async function ownPendingOffer(gig, offerId, userId) {
  const offer = mongoose.isValidObjectId(offerId) ? await Offer.findOne({ _id: offerId, gig: gig._id }) : null;
  if (!offer) fail(404, "not_found", "There is no such offer on this job.");
  // Ownership is checked against the offer in the database, never an id the client sent.
  if (!sameId(offer.freelancer, userId)) fail(403, "not_yours", "Only the person who made this offer can change it.");
  if (offer.status !== OFFER_STATUS.PENDING || gig.status !== GIG_STATUS.OPEN)
    fail(409, "offer_gone", "This offer can no longer be changed.");
  return offer;
}

/** PATCH /api/gigs/:id/offers/:offerId  { amount, days, message } — revise your pending offer. */
export async function reviseOffer(req, res) {
  const fields = cleanOffer(req.body);
  const gig = await findGig(req.params.id);
  const offer = await ownPendingOffer(gig, req.params.offerId, req.userId);
  // Still pending at the moment of writing: an accept that lands first makes this match nothing.
  const done = await Offer.updateOne({ _id: offer._id, status: OFFER_STATUS.PENDING }, { $set: fields });
  if (!done.matchedCount) fail(409, "offer_gone", "This offer can no longer be changed.");
  return answer(res, gig._id, req.userId);
}

/** DELETE /api/gigs/:id/offers/:offerId — withdraw your pending offer. You may offer again later. */
export async function withdrawOffer(req, res) {
  const gig = await findGig(req.params.id);
  const offer = await ownPendingOffer(gig, req.params.offerId, req.userId);
  const done = await Offer.deleteOne({ _id: offer._id, status: OFFER_STATUS.PENDING });
  if (!done.deletedCount) fail(409, "offer_gone", "This offer can no longer be changed.");
  return answer(res, gig._id, req.userId);
}

/** POST /api/gigs/:id/offers/:offerId/reject — the poster says no to one offer; the job stays open. */
export async function rejectOffer(req, res) {
  const gig = await findGig(req.params.id);
  posterOnly(gig, req.userId);
  if (gig.status !== GIG_STATUS.OPEN) fail(409, "not_open", NOT_OPEN);

  const { offerId } = req.params;
  const done = mongoose.isValidObjectId(offerId)
    ? await Offer.updateOne(
        { _id: offerId, gig: gig._id, status: OFFER_STATUS.PENDING },
        { $set: { status: OFFER_STATUS.REJECTED } },
      )
    : { modifiedCount: 0 };
  if (!done.modifiedCount) fail(409, "offer_gone", "That offer can no longer be rejected.");
  return answer(res, gig._id, req.userId);
}

/** POST /api/gigs/:id/cancel — only while open; pending offers are rejected with it. */
export async function cancelGig(req, res) {
  const gigId = await inTransaction(async (session) => {
    const gig = await findGig(req.params.id, session);
    posterOnly(gig, req.userId);
    const moved = await Gig.updateOne(
      { _id: gig._id, status: GIG_STATUS.OPEN },
      { $set: { status: GIG_STATUS.CANCELLED }, $inc: { revision: 1 } },
      { session },
    );
    if (!moved.modifiedCount) fail(409, "not_open", "Only an open job can be cancelled.");
    await Offer.updateMany(
      { gig: gig._id, status: OFFER_STATUS.PENDING },
      { $set: { status: OFFER_STATUS.AUTO_REJECTED } },
      { session },
    );
    return gig._id;
  });
  return answer(res, gigId, req.userId);
}

/** POST /api/gigs/:id/deliver — the accepted freelancer says the work is done. */
export async function markDelivered(req, res) {
  const gig = await findGig(req.params.id);
  if (gig.status !== GIG_STATUS.ASSIGNED) fail(409, "not_assigned", "This job is not waiting on delivery.");
  const accepted = await Offer.findOne({ gig: gig._id, status: OFFER_STATUS.ACCEPTED });
  if (!sameId(accepted?.freelancer, req.userId))
    fail(403, "not_yours", "Only the person doing the job can mark it delivered.");

  const moved = await Gig.updateOne(
    { _id: gig._id, status: GIG_STATUS.ASSIGNED },
    { $set: { status: GIG_STATUS.DELIVERED } },
  );
  if (!moved.modifiedCount) fail(409, "not_assigned", "This job is not waiting on delivery.");
  return answer(res, gig._id, req.userId);
}

/** POST /api/gigs/:id/close — the poster agrees it is done. */
export async function closeGig(req, res) {
  const gig = await findGig(req.params.id);
  posterOnly(gig, req.userId);
  const moved = await Gig.updateOne(
    { _id: gig._id, status: GIG_STATUS.DELIVERED },
    { $set: { status: GIG_STATUS.CLOSED } },
  );
  if (!moved.modifiedCount) fail(409, "not_delivered", "Only a delivered job can be closed.");
  return answer(res, gig._id, req.userId);
}
