// Demo data for `npm run dev:memory`: the Phase 1 board, 45 jobs from 13 people (see demoBoard.js).
// Every demo account's password is "password123".
// Runs only when SEED_DEMO=true and the database has no users yet.
import bcrypt from "bcryptjs";
import { GIGS, PEOPLE } from "./demoBoard.js";
import Gig from "./models/Gig.js";
import Offer, { OFFER_STATUS } from "./models/Offer.js";
import User from "./models/User.js";

export const DEMO_PASSWORD = "password123";

const emailOf = (name) => `${name.toLowerCase().replace(/\s+/g, ".")}@lau.edu`;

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
