import Gig from "../models/Gig.js";
import Offer, { OFFER_STATUS } from "../models/Offer.js";

// My jobs: the two tabs. Both routes sit behind verifyToken, and both read only req.userId, the user in
// the token. The client never sends a user id, so there is no way to ask for someone else's jobs.

const day = (date) => date.toISOString().slice(0, 10);
const person = (user) => (user ? { name: user.name, email: user.email } : { name: "Deleted account", email: "" });

/** GET /api/me/gigs — the Posted tab: jobs you posted, newest first, with where each one has got to. */
export async function myGigs(req, res) {
  const gigs = await Gig.find({ poster: req.userId }).sort({ createdAt: -1 });
  const offers = await Offer.find({ gig: { $in: gigs.map((g) => g._id) } }, "gig status amount freelancer").populate(
    "freelancer",
    "name email",
  );

  return res.status(200).json({
    success: true,
    gigs: gigs.map((g) => {
      const on = offers.filter((o) => String(o.gig) === String(g._id));
      const chosen = on.find((o) => o.status === OFFER_STATUS.ACCEPTED);
      return {
        id: String(g._id),
        title: g.title,
        category: g.category,
        budget: g.budget,
        wantedBy: g.wantedBy,
        postedAt: day(g.createdAt),
        status: g.status,
        offerCount: on.length,
        pendingCount: on.filter((o) => o.status === OFFER_STATUS.PENDING).length,
        // Who you picked and for how much: set once the job is Assigned, Delivered or Closed.
        chosen: chosen ? { name: person(chosen.freelancer).name, amount: chosen.amount } : null,
      };
    }),
  });
}

/** GET /api/me/offers — the My offers tab: each job you offered on, with your offer, newest job first. */
export async function myOffers(req, res) {
  const offers = await Offer.find({ freelancer: req.userId }).populate({
    path: "gig",
    select: "title category status wantedBy createdAt poster",
    populate: { path: "poster", select: "name email" },
  });

  const rows = offers
    .filter((o) => o.gig) // a job deleted under the offer has nothing left to show
    .sort((a, b) => b.gig.createdAt - a.gig.createdAt)
    .map((o) => ({
      gig: {
        id: String(o.gig._id),
        title: o.gig.title,
        category: o.gig.category,
        status: o.gig.status,
        wantedBy: o.gig.wantedBy,
        postedAt: day(o.gig.createdAt),
        poster: person(o.gig.poster),
      },
      offer: { id: String(o._id), amount: o.amount, days: o.days, status: o.status },
    }));

  return res.status(200).json({ success: true, offers: rows });
}
