// Field rules for jobs and offers. The forms check the same things first; these are the ones that count.
import { fail } from "./httpError.js";

const text = (raw) => String(raw ?? "").trim().replace(/[ \t]+/g, " ");

/** A whole number from a JSON number or a typed string ("75"), or NaN. */
const wholeNumber = (raw) => {
  const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  return Number.isInteger(n) ? n : NaN;
};

export const NOTE_MAX = 280;

export function cleanOffer(body) {
  const amount = wholeNumber(body.amount);
  if (!(amount >= 1)) fail(400, "bad_amount", "A whole number of dollars, 1 or more.");
  if (amount > 10000) fail(400, "bad_amount", "Keep it under $10,000.");

  const days = wholeNumber(body.days);
  if (!(days >= 1 && days <= 90)) fail(400, "bad_days", "Between 1 and 90 days.");

  const message = text(body.message);
  if (!message) fail(400, "bad_message", "Tell the poster why you. One or two sentences is enough.");
  if (message.length > NOTE_MAX) fail(400, "bad_message", `Keep it under ${NOTE_MAX} characters.`);

  return { amount, days, message };
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const today = () => new Date().toISOString().slice(0, 10);

export function cleanGig(body) {
  const title = text(body.title);
  if (title.length < 3 || title.length > 100) fail(400, "bad_title", "Give the job a short title (3–100 characters).");

  const category = text(body.category);
  if (!category || category.length > 40) fail(400, "bad_category", "Pick a category.");

  const description = String(body.description ?? "").trim();
  if (description.length < 10 || description.length > 2000)
    fail(400, "bad_description", "Describe the job in 10 to 2,000 characters.");

  const budget = wholeNumber(body.budget);
  if (!(budget >= 1 && budget <= 10000)) fail(400, "bad_budget", "A whole number of dollars, 1 to 10,000.");

  const wantedBy = String(body.wantedBy ?? "");
  const valid = ISO_DAY.test(wantedBy) && !Number.isNaN(Date.parse(`${wantedBy}T00:00:00Z`));
  if (!valid) fail(400, "bad_date", "Pick the day you need it by.");
  if (wantedBy < today()) fail(400, "bad_date", "That day has already passed.");

  return { title, category, description, budget, wantedBy };
}
