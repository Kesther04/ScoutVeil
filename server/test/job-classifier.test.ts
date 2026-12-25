import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { aiConfig } from "../src/config/ai";
import type { Department } from "../src/shared/constants/departments";
import {
  classifyByKeywords,
  classifyJobs,
  isEnterpriseRole,
} from "../src/modules/signal-monitor/jobs/job.classifier";

/** Real titles from the public boards of Airtable, Figma, GitLab, Intercom,
 *  Linear, Notion, PostHog, Ramp and Stripe, sorted by hand. */
const TITLES: Record<Exclude<Department, "Other">, string[]> = {
  Engineering: [
    "Senior / Staff Fullstack Engineer",
    "Software Engineer, Security, Cloud",
    "Software Engineer, Data Orchestration",
    "Engineering Manager, Revenue Foundations",
    "Manager, Software Engineering - Billing",
    "Intermediate Backend Engineer (Python), AI Platform: Evaluations",
    "Software Engineer, Growth",
    "Principal Product Engineer, AI",
    "Staff Engineer, Core Infrastructure",
    "Software Quality Assurance Engineer",
  ],
  "Data & AI": [
    "Data Scientist, Growth Marketing",
    "Data Engineer, Product",
    "Applied AI Engineer",
    "Research Engineer, Agentic Systems",
    "Data Scientist (Sales)",
    "PhD Intern, AI Applied Scientist (2027)",
  ],
  Product: [
    "Product Manager, Payment Methods, EMEA",
    "Staff Product Manager - Continuous Deployment",
    "Product Lead, Terminal Hardware",
    "Principal Technical Program Manager",
    "Staff Forward Deployed Product Manager",
  ],
  Design: [
    "Product Designer, Treasury",
    "Director, Product Design",
    "Product Design Manager, Treasury",
    "Senior Brand Designer, Link",
    "Staff Motion Designer, Growth",
    "Principal Product Designer, Design Systems",
  ],
  Security: [
    "Security Engineer, Detection and Response",
    "Senior Application Security Engineer",
    "Director, Trust & Safety",
    "Threat Research Engineer",
  ],
  Sales: [
    "Account Executive, Growth",
    "Manager, Account Executives (MM)",
    "Strategic Account Executive, Existing Business (Central Eastern Europe)",
    "Business Development Representative, New York",
    "Manager, Sales Development | Enterprise",
    "Solutions Consultant | Enterprise",
    "Manager, Mid-Market Solutions Consultants",
    "Solutions Architect, Platforms, UK",
    "Senior Sales Operations Manager",
    "Partner Development Manager, Link - Payments Partnerships",
    "Channel Partner Manager | Accounting",
    "Deal Pricing Strategist, APAC",
  ],
  Marketing: [
    "Product Marketing Manager, Revenue suite",
    "Manager, Marketing Analytics",
    "Lifecycle Marketing Manager, Campaign Strategy & Execution",
    "Brand Marketing Lead",
    "Organic Growth Lead, International",
    "Developer Advocate, Payload",
    "Analyst Relations Senior Manager",
  ],
  "Customer Success": [
    "Senior Manager, Customer Success",
    "Outcomes Architect, France (Customer Success)",
    "Product Support Manager",
    "Customer Experience Associate - London",
    "Implementation Consultant Professional Services (AI Companies)",
    "Senior Customer Activation Manager | Procurement",
    "Regional Manager, Renewals",
    "Enterprise Technical Support Engineer",
  ],
  Operations: [
    "Office Manager, SF",
    "Risk Operations Manager",
    "Payments Fraud Investigator",
    "General Manager, DACH",
    "KYB/AML Analyst, Sweden",
  ],
  Finance: [
    "Payroll Analyst, Americas",
    "Indirect Tax (VAT/GST) Advisory Consultant",
    "Global Equity Admin",
    "Senior Revenue Accountant",
    "Accounts Payable Analyst",
    "Legal Entity Controller",
  ],
  Legal: [
    "Commercial Counsel",
    "Chief Compliance Officer, Ramp Advisory LLC",
    "Legal & Privacy Operations Associate",
  ],
  People: [
    "People Partner, Foundation",
    "Head of Early Career Recruiting",
    "Technical Recruiter | Engineering",
    "Senior Brand Design Recruiter",
    "Talent Sourcer",
    "GTM Compensation Lead, Commercial Operations",
    "Employee Relations Partner",
    "Benefits Program Manager, EMEA",
  ],
};

test("sorts real job titles into the right department", () => {
  const cases = Object.entries(TITLES).flatMap(([department, titles]) =>
    titles.map((title) => ({ title, department }))
  );
  assert.ok(cases.length >= 50);
  const misses = cases
    .map(({ title, department }) => ({ title, department, got: classifyByKeywords(title) }))
    .filter(({ department, got }) => got !== department);
  assert.deepEqual(misses, []);
});

test("unclear titles aren't guessed, and use the company's team name if there is one", async () => {
  for (const title of ["Business Lead", "Country Launcher", "Bar Raiser"]) {
    assert.equal(classifyByKeywords(title), null, title);
  }
  // No API key in tests, so what's still unclear stays unsorted
  assert.deepEqual(
    await classifyJobs([
      { title: "Business Lead", team: "Marketing" },
      { title: "Business Lead", team: null },
      { title: "Product Manager", team: "Engineering" },
    ]),
    ["Marketing", null, "Product"]
  );
});

test("enterprise roles are recognised", () => {
  assert.ok(isEnterpriseRole("Enterprise Account Executive"));
  assert.ok(isEnterpriseRole("Director, Strategic Accounts"));
  assert.ok(!isEnterpriseRole("Account Executive, SMB"));
});

test("the language model settles what's unclear, and its failures cost nothing", async () => {
  const requests: Record<string, unknown>[] = [];
  let reply: () => Response;
  const fetchMock = mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return reply();
  });
  const answerWith = (content: unknown, finish_reason = "stop") =>
    Response.json({ choices: [{ finish_reason, message: { content: JSON.stringify(content) } }] });
  aiConfig.enabled = true;
  aiConfig.apiKey = "test";

  try {
    const jobs = ["Bar Raiser", "Software Engineer", "Country Launcher"].map((title) => ({
      title,
      team: null,
    }));
    // An index that was never asked about is ignored
    reply = () =>
      answerWith({
        roles: [
          { index: 0, department: "People" },
          { index: 1, department: "Operations" },
          { index: 9, department: "Legal" },
        ],
      });
    assert.deepEqual(await classifyJobs(jobs), ["People", "Engineering", "Operations"]);
    assert.equal(requests.length, 1);
    assert.doesNotMatch(JSON.stringify(requests[0]?.messages), /Software Engineer/);

    const unsorted = [null, "Engineering", null];
    reply = () => answerWith({ roles: [{ index: 0, department: "Wizardry" }] });
    assert.deepEqual(await classifyJobs(jobs), unsorted);
    reply = () => answerWith({ roles: [] }, "length");
    assert.deepEqual(await classifyJobs(jobs), unsorted);
    reply = () => Response.json({ error: { message: "bad key" } }, { status: 401 });
    assert.deepEqual(await classifyJobs(jobs), unsorted);
  } finally {
    aiConfig.enabled = false;
    fetchMock.mock.restore();
  }
});
