// Demo data for `npm run dev:memory`: the same people and jobs as the frontend's Phase 1 board
// (frontend/src/lib/gigs.js). Every demo account's password is "password123".
// Runs only when SEED_DEMO=true and the database has no users yet.
import bcrypt from "bcryptjs";
import Gig, { GIG_STATUS } from "./models/Gig.js";
import Offer, { OFFER_STATUS } from "./models/Offer.js";
import User from "./models/User.js";

export const DEMO_PASSWORD = "password123";

const PEOPLE = [
  ["Emma Chakkour", "Design, video editing"],
  ["Karim Hawa", "Web development, tutoring"],
  ["Giovanny Raad", "Photography, design"],
  ["Njteh Balian", "Illustration"],
  ["Lea Haddad", "Branding, print"],
];

const emailOf = (name) => `${name.toLowerCase().replace(/\s+/g, ".")}@lau.edu`;

// Days from today, as "YYYY-MM-DD", so the demo jobs never look stale.
const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const GIGS = [
  {
    title: "Logo for a student club",
    category: "Design",
    description:
      "Robotics club, forming this term. We want a wordmark plus a round badge version for stickers. Two colours at most so it prints cheaply. Source files please, not just a PNG.",
    budget: 80,
    wantedBy: inDays(14),
    poster: "Emma Chakkour",
    status: GIG_STATUS.OPEN,
    offers: [
      ["Karim Hawa", 75, 5, "I did the debate society badge last year, happy to show you."],
      ["Giovanny Raad", 80, 4, "Two concepts first, then we refine one. Source files in Figma and SVG."],
      ["Njteh Balian", 60, 7, "Cheaper because I want the portfolio piece. Slower though."],
      ["Lea Haddad", 85, 3, "Fast turnaround, and I print-test the badge at sticker size."],
    ],
  },
  {
    title: "Calculus II tutor before the midterm",
    category: "Tutoring",
    description:
      "Two sessions, 90 minutes each, on series and convergence tests. On campus, library study rooms. Bring past papers if you have them.",
    budget: 60,
    wantedBy: inDays(7),
    poster: "Karim Hawa",
    status: GIG_STATUS.OPEN,
    offers: [["Emma Chakkour", 55, 2, "Got an A in it last spring, and I still have my notes."]],
  },
  {
    title: "Photos for the engineering fair",
    category: "Photography",
    description: "Three hours on Saturday, around 40 edited photos for the department page.",
    budget: 120,
    wantedBy: inDays(5),
    poster: "Giovanny Raad",
    status: GIG_STATUS.ASSIGNED,
    offers: [
      ["Emma Chakkour", 110, 2, "I shot the spring fair, portfolio link on request.", OFFER_STATUS.ACCEPTED],
      ["Karim Hawa", 100, 3, "Own camera and lenses.", OFFER_STATUS.AUTO_REJECTED],
    ],
  },
  {
    title: "Translate a flyer into French",
    category: "Writing",
    description: "One page, about 250 words, for the open day.",
    budget: 25,
    wantedBy: inDays(3),
    poster: "Emma Chakkour",
    status: GIG_STATUS.CANCELLED,
    offers: [],
  },
];

export async function seedDemo() {
  if (await User.exists({})) return;

  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = await User.insertMany(
    PEOPLE.map(([name, skills]) => ({ name, skills, email: emailOf(name), hashedPassword })),
  );
  const idOf = new Map(users.map((u) => [u.name, u._id]));

  for (const { offers, poster, ...fields } of GIGS) {
    const gig = await Gig.create({ ...fields, poster: idOf.get(poster) });
    await Offer.insertMany(
      offers.map(([name, amount, days, message, status = OFFER_STATUS.PENDING]) => ({
        gig: gig._id,
        freelancer: idOf.get(name),
        amount,
        days,
        message,
        status,
      })),
    );
  }

  console.log(`[seed] Demo accounts: ${users.map((u) => u.email).join(", ")} — password "${DEMO_PASSWORD}"`);
}
