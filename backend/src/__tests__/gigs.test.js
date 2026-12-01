import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import Offer from "../models/Offer.js";
import { closeTestDb, resetTestDb, startTestDb, testApp } from "./helpers.js";

beforeAll(startTestDb);
afterAll(closeTestDb);
beforeEach(resetTestDb);

const inDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const JOB = {
  title: "Logo for a student club",
  category: "Design",
  description: "Robotics club, forming this term. A wordmark plus a round badge.",
  budget: 80,
  wantedBy: inDays(14),
};

/** A signed-in browser for a new account. */
async function person(app, name) {
  const agent = request.agent(app);
  const email = `${name.toLowerCase()}@lau.edu`;
  const res = await agent.post("/api/auth/signup").send({ name: `${name} Test`, email, skills: "Things", password: "password123" });
  expect(res.status).toBe(201);
  return agent;
}

/** Emma posts a job; Karim, Gio and Lea are freelancers. */
async function board() {
  const app = testApp();
  const [emma, karim, gio, lea] = await Promise.all(["Emma", "Karim", "Gio", "Lea"].map((n) => person(app, n)));
  const posted = await emma.post("/api/gigs").send(JOB);
  expect(posted.status).toBe(201);
  return { app, emma, karim, gio, lea, id: posted.body.gig.id };
}

const offer = (agent, id, amount = 70) =>
  agent.post(`/api/gigs/${id}/offers`).send({ amount, days: 3, message: "I can do it." });

describe("posting and reading", () => {
  it("posts a job and lists it", async () => {
    const { app, id } = await board();
    const list = await request(app).get("/api/gigs?status=open");
    expect(list.body.gigs).toHaveLength(1);
    expect(list.body.gigs[0]).toMatchObject({ id, title: JOB.title, status: "open", offerCount: 0 });
    expect(list.body.gigs[0].poster).toEqual({ name: "Emma Test", email: "emma@lau.edu" });
  });

  it("needs a session to post, and checks the fields", async () => {
    const { app, emma } = await board();
    expect((await request(app).post("/api/gigs").send(JOB)).body.code).toBe("signed_out");
    const bad = await emma.post("/api/gigs").send({ ...JOB, budget: 0 });
    expect([bad.status, bad.body.code]).toEqual([400, "bad_budget"]);
    const past = await emma.post("/api/gigs").send({ ...JOB, wantedBy: "2020-01-01" });
    expect(past.body.code).toBe("bad_date");
  });

  it("answers 404 for a job that does not exist", async () => {
    const app = testApp();
    for (const id of ["nope", "64b000000000000000000000"]) {
      const res = await request(app).get(`/api/gigs/${id}`);
      expect([res.status, res.body.code]).toEqual([404, "not_found"]);
    }
  });

  it("shows the poster every offer, a freelancer only their own, a visitor none", async () => {
    const { app, emma, karim, gio, id } = await board();
    await offer(karim, id);
    await offer(gio, id);

    const asPoster = await emma.get(`/api/gigs/${id}`);
    expect(asPoster.body.gig.offers).toHaveLength(2);
    const asKarim = await karim.get(`/api/gigs/${id}`);
    expect(asKarim.body.gig.offers.map((o) => o.freelancer.email)).toEqual(["karim@lau.edu"]);
    const asVisitor = await request(app).get(`/api/gigs/${id}`);
    expect(asVisitor.body.gig).toMatchObject({ offers: [], offerCount: 2 });
  });
});

describe("offers", () => {
  it("takes an offer and answers with the job", async () => {
    const { karim, id } = await board();
    const res = await offer(karim, id);
    expect(res.status).toBe(201);
    expect(res.body.gig.offers[0]).toMatchObject({ amount: 70, days: 3, status: "pending" });
  });

  it("refuses an offer on your own job, a second offer, and a bad amount", async () => {
    const { emma, karim, id } = await board();
    expect((await offer(emma, id)).body.code).toBe("own_job");
    await offer(karim, id);
    expect((await offer(karim, id)).body.code).toBe("already_offered");
    expect((await offer(karim, id, 0)).body.code).toBe("bad_amount");
  });

  it("needs a session", async () => {
    const { app, id } = await board();
    const res = await offer(request(app), id);
    expect([res.status, res.body.code]).toEqual([401, "signed_out"]);
  });
});

describe("the house rule", () => {
  it("accepting one offer rejects every other pending one and assigns the job", async () => {
    const { emma, karim, gio, lea, id } = await board();
    const k = (await offer(karim, id)).body.gig.offers[0].id;
    await offer(gio, id);
    await offer(lea, id);

    const res = await emma.post(`/api/gigs/${id}/offers/${k}/accept`).send({});
    expect(res.status).toBe(200);
    expect(res.body.gig.status).toBe("assigned");
    expect(res.body.gig.offers.map((o) => o.status).sort()).toEqual(["accepted", "auto_rejected", "auto_rejected"]);
  });

  it("only the poster can accept, and a job that is not open takes no offers", async () => {
    const { emma, karim, gio, id } = await board();
    const k = (await offer(karim, id)).body.gig.offers[0].id;
    expect((await gio.post(`/api/gigs/${id}/offers/${k}/accept`).send({})).body.code).toBe("not_poster");

    await emma.post(`/api/gigs/${id}/offers/${k}/accept`).send({});
    expect((await offer(gio, id)).body.code).toBe("not_open");
  });

  it("two accepts at the same moment: exactly one wins", async () => {
    const { emma, karim, gio, id } = await board();
    const k = (await offer(karim, id)).body.gig.offers[0].id;
    const g = (await offer(gio, id)).body.gig.offers[0].id;

    const results = await Promise.all([
      emma.post(`/api/gigs/${id}/offers/${k}/accept`).send({}),
      emma.post(`/api/gigs/${id}/offers/${g}/accept`).send({}),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await Offer.countDocuments({ status: "accepted" })).toBe(1);
  });

  it("an offer racing an accept never ends up pending on an assigned job", async () => {
    const { emma, karim, gio, id } = await board();
    const k = (await offer(karim, id)).body.gig.offers[0].id;
    await Promise.all([emma.post(`/api/gigs/${id}/offers/${k}/accept`).send({}), offer(gio, id)]);
    expect(await Offer.countDocuments({ status: "pending" })).toBe(0);
  });
});

describe("the rest of the track", () => {
  it("open → assigned → delivered → closed, each step by the right person", async () => {
    const { emma, karim, gio, id } = await board();
    const k = (await offer(karim, id)).body.gig.offers[0].id;
    await emma.post(`/api/gigs/${id}/offers/${k}/accept`).send({});

    expect((await gio.post(`/api/gigs/${id}/deliver`).send({})).body.code).toBe("not_yours");
    expect((await emma.post(`/api/gigs/${id}/close`).send({})).body.code).toBe("not_delivered");
    expect((await karim.post(`/api/gigs/${id}/deliver`).send({})).body.gig.status).toBe("delivered");
    expect((await karim.post(`/api/gigs/${id}/close`).send({})).body.code).toBe("not_poster");
    expect((await emma.post(`/api/gigs/${id}/close`).send({})).body.gig.status).toBe("closed");
  });

  it("rejecting one offer keeps the job open", async () => {
    const { emma, karim, id } = await board();
    const k = (await offer(karim, id)).body.gig.offers[0].id;
    const res = await emma.post(`/api/gigs/${id}/offers/${k}/reject`).send({});
    expect(res.body.gig).toMatchObject({ status: "open", offers: [{ status: "rejected" }] });
    expect((await emma.post(`/api/gigs/${id}/offers/${k}/accept`).send({})).body.code).toBe("offer_gone");
  });

  it("cancelling rejects the pending offers, and only works while open", async () => {
    const { emma, karim, id } = await board();
    await offer(karim, id);
    const res = await emma.post(`/api/gigs/${id}/cancel`).send({});
    expect(res.body.gig).toMatchObject({ status: "cancelled", offers: [{ status: "auto_rejected" }] });
    expect((await emma.post(`/api/gigs/${id}/cancel`).send({})).body.code).toBe("not_open");
  });
});
