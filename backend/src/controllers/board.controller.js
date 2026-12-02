import Gig, { GIG_STATUS } from "../models/Gig.js";
import Offer from "../models/Offer.js";
import User from "../models/User.js";
import { readSession } from "../utils/generateTokenAndSetCookie.js";

// Find work. The same filters as the Phase 1 page (they still live in the page's URL), but the
// filtering, sorting and paging now happen here, in the database, so the browser gets one page of jobs.
//
//   GET /api/board?q=logo club&cat=Design&min=50&within=7&poster=emma.chakkour@lau.edu&page=2
//
// Every filter is optional and a value that makes no sense is ignored, like in Phase 1.

const PER_PAGE = 10;

// Closed and cancelled jobs are finished, so they leave the board (they stay on My jobs).
const ON_BOARD = [GIG_STATUS.OPEN, GIG_STATUS.ASSIGNED, GIG_STATUS.DELIVERED];

// The filters that can be dropped to widen an empty result, as the page names them.
const LOOSEN = ["min", "within", "cat", "q", "poster"];

const day = (date) => date.toISOString().slice(0, 10);
const inDays = (n) => day(new Date(Date.now() + n * 864e5));

// A search word is matched as text, not as a pattern: "c++" must not break the query.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The query strings from the URL → a MongoDB filter. */
async function toFilter({ q, cat, min, within, poster }) {
  const filter = { status: { $in: ON_BOARD } };

  const words = String(q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) filter.$and = words.map((w) => ({ title: { $regex: escapeRegex(w), $options: "i" } }));

  if (typeof cat === "string" && cat) filter.category = cat;

  const minBudget = Number(min) || 0;
  if (minBudget > 0) filter.budget = { $gte: minBudget };

  // Dates are stored as "YYYY-MM-DD", so comparing the strings compares the days.
  const maxDays = Number(within) || 0;
  if (maxDays > 0) filter.wantedBy = { $gte: inDays(0), $lte: inDays(maxDays) };

  if (typeof poster === "string" && poster) {
    const user = await User.findOne({ email: poster.toLowerCase() }, "_id");
    filter.poster = user?._id ?? null; // an unknown email matches no jobs
  }
  return filter;
}

/** GET /api/board — one page of the board, with what the signed-in viewer needs to draw each row. */
export async function getBoard(req, res) {
  const filter = await toFilter(req.query);

  const total = await Gig.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), pages);

  // Open jobs first (those are the ones you can still offer on), then the soonest deadline.
  const gigs = await Gig.aggregate([
    { $match: filter },
    { $addFields: { rank: { $cond: [{ $eq: ["$status", GIG_STATUS.OPEN] }, 0, 1] } } },
    { $sort: { rank: 1, wantedBy: 1, _id: 1 } },
    { $skip: (page - 1) * PER_PAGE },
    { $limit: PER_PAGE },
  ]);
  await Gig.populate(gigs, { path: "poster", select: "name email" });

  const ids = gigs.map((g) => g._id);
  const counts = await Offer.aggregate([
    { $match: { gig: { $in: ids } } },
    { $group: { _id: "$gig", n: { $sum: 1 } } },
  ]);
  const countOf = new Map(counts.map((c) => [String(c._id), c.n]));

  // Signed in? Then each row also says whether you already offered, and what became of it.
  // Signed out is fine here: the board is public, so a missing or expired token just means no offers.
  const session = await readSession(req);
  const mine = session ? await Offer.find({ gig: { $in: ids }, freelancer: session.userId }, "gig status") : [];
  const myOfferOn = new Map(mine.map((o) => [String(o.gig), o.status]));

  // Nothing matched: count what dropping each active filter on its own would bring back, so the page
  // can offer the one that helps most ("3 jobs match without the deadline filter").
  let without = null;
  if (total === 0) {
    without = {};
    for (const key of LOOSEN.filter((k) => req.query[k])) {
      without[key] = await Gig.countDocuments(await toFilter({ ...req.query, [key]: "" }));
    }
  }

  return res.status(200).json({
    success: true,
    gigs: gigs.map((g) => ({
      id: String(g._id),
      title: g.title,
      category: g.category,
      budget: g.budget,
      wantedBy: g.wantedBy,
      postedAt: day(g.createdAt),
      poster: g.poster ? { name: g.poster.name, email: g.poster.email } : { name: "Deleted account", email: "" },
      status: g.status,
      offerCount: countOf.get(String(g._id)) ?? 0,
      myOffer: myOfferOn.get(String(g._id)) ?? null,
    })),
    total,
    page,
    pages,
    without,
  });
}
