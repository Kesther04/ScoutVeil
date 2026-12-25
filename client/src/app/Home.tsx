import { useState, useRef, useEffect } from "react";
import type { ReactElement } from "react";
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import {
  ArrowRight,
  BellRing,
  Briefcase,
  ChevronDown,
  Fingerprint,
  Gauge,
  Globe,
  History,
  LogIn,
  Megaphone,
  Menu,
  MessagesSquare,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "../shared/components/Logo";

/* ------------------------------------------------------------------ */
/*  Design tokens (ScoutVeil brand — dark only, amber-orange accent)   */
/*  void        #0B0D14   background                                   */
/*  signal      #E8A64A   brand / accent (chrome only)                 */
/*  paper       #E4E2ED   primary text                                 */
/*  ghost       #94A3B8   secondary text / metadata                    */
/*  threat-high #E85A4A   High threat label (shifted red vs brand amber)*/
/*  threat-med  #E8C24A   Medium threat label                          */
/*  threat-low  #4ADE9E   Low threat label                             */
/*                                                                      */
/*  Brand amber (#E8A64A) sits close to threat-high on the wheel, so    */
/*  threat-high is shifted toward coral/red to stay visually distinct   */
/*  wherever both appear together.                                      */
/* ------------------------------------------------------------------ */

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

function SectionHeading({ title, text }: { title: string; text?: string }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
      variants={fadeUp}
      className="max-w-2xl mb-12 md:mb-14"
    >
      <h2 className="text-3xl md:text-4xl font-medium text-[#E4E2ED] tracking-tight text-balance">
        {title}
      </h2>
      {text && <p className="mt-4 text-[#94A3B8] leading-relaxed">{text}</p>}
    </motion.div>
  );
}

/* ------------------------------ Nav ------------------------------- */

function Nav() {
  const [currentSection, setCurrentSection] = useState<string>("hero");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  /* Active nav section */
  useEffect(() => {
    const ids = ["hero", "signals", "howitworks", "results", "faq"];
    const handleScroll = () => {
      const scrollMid = window.scrollY + window.innerHeight / 2;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollMid) setCurrentSection(id);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }, 200);
  };

  const navItems = [
    { label: "Home", id: "hero" },
    { label: "What it watches", id: "signals" },
    { label: "How it works", id: "howitworks" },
    { label: "What you get", id: "results" },
    { label: "FAQ", id: "faq" },
  ];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-[#0B0D14]/80 backdrop-blur-md">
      <div className="max-w-362.5 mx-auto px-6 h-18 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Logo />
        </div>

        <nav className="hidden lg:flex items-center gap-8 text-sm  text-[#94A3B8]">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => scrollTo(item.id)}
              className={`transition-colors bg-transparent border-none cursor-pointer ${
                currentSection === item.id
                  ? ` text-[#E4E2ED]`
                  : `text-[#94A3B8] hover:text-[#E4E2ED]`
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/auth/login"
            className="sm:flex hidden items-center gap-1.5 text-sm text-[#94A3B8] hover:text-[#E4E2ED] transition-colors px-3 py-2"
          >
            <LogIn className="w-3.5 h-3.5" />
            Log in
          </Link>

          <Link
            to="/auth/register"
            className="sm:flex hidden text-sm font-medium text-[#0B0D14] bg-[#E8A64A] hover:bg-[#F0B96B] transition-colors rounded-lg px-4 py-2"
          >
            Start tracking
          </Link>

          {/* Hamburger — mobile only */}
          <button
            onClick={() => setMobileMenuOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors lg:hidden 
              ${"border-white/15 text-white/70 hover:bg-white/8"}`}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* ── Mobile dropdown ── */}
      <motion.div
        initial={false}
        // Closed, its links must not be reachable with the Tab key either
        inert={!mobileMenuOpen}
        animate={mobileMenuOpen ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
        transition={{ duration: 0.22, ease: "easeInOut" }}
        className="overflow-hidden lg:hidden"
      >
        <div className="flex flex-col gap-1 border-t px-4 pb-5 pt-2 bg-[#0B0D14]/80 backdrop-blur-md">
          {/* Nav links */}
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => scrollTo(item.id)} // scrollTo handles both close + scroll
              className={`w-full rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors border-none cursor-pointer ${
                currentSection === item.id
                  ? "bg-white/8 text-white"
                  : "text-[#94A3B8] hover:bg-white/4"
              }`}
            >
              {item.label}
            </button>
          ))}

          {/* Divider */}
          <div className="my-2 h-px bg-white/8" />

          {/* Auth buttons */}
          <Link
            to="/auth/login"
            className="flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-[#E4E2ED] transition-colors px-3 py-3"
          >
            <LogIn className="w-3.5 h-3.5" />
            Log in
          </Link>

          <Link
            to="/auth/register"
            className="flex text-sm font-medium text-[#0B0D14] bg-[#E8A64A] hover:bg-[#F0B96B] transition-colors rounded-lg px-4 py-4"
          >
            Start tracking
          </Link>
        </div>
      </motion.div>
    </header>
  );
}

/* ------------------------------ Hero ------------------------------ */

/** A made-up company. Each line is a kind of change ScoutVeil does report. */
const trail = [
  {
    date: "Mar 3",
    icon: Fingerprint,
    source: "Certificate logs",
    text: "New subdomain: enterprise.rivalco.com",
  },
  {
    date: "Mar 9",
    icon: Briefcase,
    source: "Careers page",
    text: "3 enterprise sales roles opened",
  },
  { date: "Mar 17", icon: Tag, source: "Pricing page", text: "New plan: Enterprise (Custom)" },
];

function Trail() {
  return (
    <figure className="w-full rounded-2xl border border-white/10 bg-[#12141D] p-5 sm:p-7 shadow-2xl">
      <figcaption className="flex items-center justify-between gap-4 mb-6">
        <span className="font-medium text-[#E4E2ED]">rivalco.com</span>
        <span className="text-xs text-[#94A3B8]">Example, not a real company</span>
      </figcaption>

      <motion.ol initial="hidden" animate="show" variants={trailContainer}>
        {trail.map(({ date, icon: Icon, source, text }) => (
          <motion.li key={date} variants={fadeUp} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8A64A]/15">
                <Icon className="h-4 w-4 text-[#E8A64A]" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="w-px flex-1 bg-[#E8A64A]/40" />
            </div>
            <div className="pb-7">
              <p className="text-[#E4E2ED] leading-snug pt-1.5 break-words">{text}</p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                {date} · {source}
              </p>
            </div>
          </motion.li>
        ))}
        <motion.li variants={fadeUp} className="flex gap-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-white/20">
            <Megaphone className="h-4 w-4 text-[#94A3B8]" strokeWidth={1.75} aria-hidden />
          </span>
          <div>
            <p className="text-[#94A3B8] leading-snug pt-1.5">
              They announce it: “Introducing Rivalco for Enterprise”
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">Mar 31 · Their blog</p>
          </div>
        </motion.li>
      </motion.ol>

      <p className="mt-7 border-t border-white/10 pt-5 text-sm text-[#F0B96B]">
        The first sign was public 28 days before the announcement.
      </p>
    </figure>
  );
}

const trailContainer: Variants = {
  hidden: {},
  show: { transition: { delayChildren: 0.3, staggerChildren: 0.35 } },
};

function Hero() {
  return (
    <section
      id="hero"
      className="relative pt-28 pb-16 px-6 min-h-screen flex items-center overflow-hidden border-b border-white/5"
    >
      {/* Restrained glow accents */}
      <div className="absolute -top-24 -right-16 w-[500px] h-[500px] rounded-full bg-[#E8A64A]/15 blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-12 -left-12 w-[360px] h-[360px] rounded-full bg-[#E8A64A]/10 blur-[100px] pointer-events-none" />

      <div className="relative z-10 max-w-350 mx-auto grid lg:grid-cols-[1.1fr_1fr] gap-12 lg:gap-16 items-center w-full">
        <motion.div initial="hidden" animate="show" variants={container}>
          <motion.h1
            variants={fadeUp}
            className="text-4xl sm:text-5xl xl:text-6xl font-medium text-[#E4E2ED] leading-[1.08] tracking-tight text-balance mb-7"
          >
            Know what your competitors are doing{" "}
            <span className="text-[#E8A64A]">before they announce it.</span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="text-lg text-[#94A3B8] leading-relaxed mb-9 max-w-lg"
          >
            Big moves leave small public traces first: a new subdomain, a run of sales hires, a
            quiet price change. ScoutVeil finds them every day and explains them once a week.
          </motion.p>

          <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link
              to="/auth/register"
              className="group flex items-center gap-2 bg-[#E8A64A] hover:bg-[#F0B96B] transition-colors text-[#0B0D14] font-medium rounded-lg px-6 py-3"
            >
              Start tracking a competitor
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#howitworks"
              className="text-sm text-[#94A3B8] hover:text-[#E4E2ED] transition-colors py-2"
            >
              See how it works
            </a>
          </motion.div>
          <motion.p variants={fadeUp} className="mt-5 text-sm text-[#94A3B8]">
            Free for up to 3 competitors. No card needed.
          </motion.p>
        </motion.div>

        <Trail />
      </div>
    </section>
  );
}

/* ------------------------- What it watches ------------------------- */

const layers = [
  {
    icon: Globe,
    title: "Their own site",
    example: "What they change without saying so",
    items: [
      "Prices and plans added, dropped or changed",
      "A rewritten homepage headline",
      "New blog posts",
      "Job openings, sorted by department",
    ],
  },
  {
    icon: MessagesSquare,
    title: "What is said in public",
    example: "Where the story is heading",
    items: [
      "Posts on Bluesky, and shifts in what they talk about",
      "Funding, new leaders and press",
      "Customer reviews, where the review site allows it",
    ],
  },
  {
    icon: Fingerprint,
    title: "Public records",
    example: "What shows up before the launch",
    items: [
      "New subdomains, from certificate logs",
      "DNS and domain registration changes",
      "Tools added to their website",
      "Earlier versions of their pages",
    ],
  },
] as const;

function Signals() {
  return (
    <section id="signals" className="py-24 md:py-28 px-6 border-b border-white/5">
      <div className="max-w-350 mx-auto">
        <SectionHeading
          title="Three places a move shows up early"
          text="One change on its own rarely means much. ScoutVeil watches all three, so you notice when they point the same way."
        />
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          variants={container}
          className="grid lg:grid-cols-3 rounded-2xl border border-white/10 bg-white/2 divide-y lg:divide-y-0 lg:divide-x divide-white/10"
        >
          {layers.map(({ icon: Icon, title, example, items }) => (
            <motion.div key={title} variants={fadeUp} className="p-7 md:p-8">
              <Icon className="h-6 w-6 text-[#E8A64A] mb-5" strokeWidth={1.5} aria-hidden />
              <h3 className="text-lg font-medium text-[#E4E2ED]">{title}</h3>
              <p className="mt-1 mb-5 text-sm text-[#94A3B8]">{example}</p>
              <ul className="flex flex-col gap-2.5">
                {items.map((item) => (
                  <li key={item} className="flex gap-3 text-sm text-[#CBD5E1] leading-relaxed">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E8A64A]/60" />
                    {item}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </motion.div>
        <p className="mt-6 text-sm text-[#94A3B8] max-w-2xl leading-relaxed">
          Public sources only. ScoutVeil opens pages anyone can open and reads public records. It
          never logs in, scans ports or guesses subdomains.
        </p>
      </div>
    </section>
  );
}

/* -------------------------- How it works ---------------------------- */

const steps = [
  {
    n: "1",
    title: "Add a competitor's domain",
    body: "Type rivalco.com and that's all. The first scan starts right away and records how things are today.",
  },
  {
    n: "2",
    title: "Every source is checked on schedule",
    body: "Website and job openings daily, slower sources every few days. A website change is loaded twice before it counts, so rotating content doesn't set it off.",
  },
  {
    n: "3",
    title: "Monday morning, you read what it means",
    body: "Each competitor gets a short brief: what changed, how much of a threat it is, and what you could do about it.",
  },
];

function HowItWorks() {
  const [activeStep, setActiveStep] = useState(0);
  const pausedRef = useRef(false);
  const isStill = useReducedMotion();

  useEffect(() => {
    if (isStill) return;
    const timer = setInterval(() => {
      if (pausedRef.current) return;
      setActiveStep((s) => (s + 1) % steps.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [isStill]);

  return (
    <section id="howitworks" className="py-24 md:py-28 px-6 border-b border-white/5">
      <div className="max-w-350 mx-auto">
        <SectionHeading title="From a domain to a Monday brief" />

        <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-start">
          <div className="flex flex-col divide-y divide-white/5">
            {steps.map((step, i) => (
              <button
                type="button"
                key={step.n}
                aria-pressed={activeStep === i}
                onClick={() => {
                  // Someone who picked a step wants to read it
                  pausedRef.current = true;
                  setActiveStep(i);
                }}
                className="flex gap-5 py-6 text-left cursor-pointer group"
              >
                <span
                  className={`text-2xl w-8 shrink-0 leading-none transition-colors ${
                    activeStep === i ? "text-[#E8A64A]" : "text-[#94A3B8]"
                  }`}
                >
                  {step.n}
                </span>
                <span>
                  <span
                    className={`block font-medium mb-1.5 transition-colors ${
                      activeStep === i
                        ? "text-[#E4E2ED]"
                        : "text-[#94A3B8] group-hover:text-[#E4E2ED]"
                    }`}
                  >
                    {step.title}
                  </span>
                  <span className="block text-sm text-[#94A3B8] leading-relaxed">{step.body}</span>
                </span>
              </button>
            ))}
          </div>

          {/* One height for all steps, so the page below doesn't jump */}
          <div className="rounded-2xl border border-white/10 bg-[#12141D] p-6 md:p-7 min-h-72">
            <motion.div
              key={activeStep}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {activeStep === 0 && <AddPreview />}
              {activeStep === 1 && <ScanPreview />}
              {activeStep === 2 && <DigestPreview />}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Small pictures of the app. They only illustrate, so nothing in them is a
   control and screen readers get the step's text instead. */

function AddPreview() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <p className="text-sm font-medium text-[#E4E2ED]">Add competitor</p>
      <div className="rounded-lg border border-white/10 bg-black/20 px-4 py-3 text-sm text-[#E4E2ED]">
        rivalco.com
        <span className="inline-block w-0.5 h-3.5 bg-[#E8A64A] ml-0.5 align-middle animate-pulse" />
      </div>
      <span className="self-start rounded-lg bg-[#E8A64A] text-[#0B0D14] text-sm font-medium px-4 py-2">
        Start tracking
      </span>
    </div>
  );
}

const scanRows = [
  { name: "Homepage, pricing and blog", every: "Daily" },
  { name: "Job openings", every: "Daily" },
  { name: "Subdomains", every: "Daily" },
  { name: "Social posts", every: "Twice a day" },
  { name: "Reviews", every: "Every 3 days" },
];

function ScanPreview() {
  return (
    <div aria-hidden className="flex flex-col divide-y divide-white/5">
      {scanRows.map(({ name, every }) => (
        <div key={name} className="flex items-center justify-between gap-4 py-3 text-sm">
          <span className="text-[#E4E2ED]">{name}</span>
          <span className="text-[#94A3B8] shrink-0">{every}</span>
        </div>
      ))}
    </div>
  );
}

function DigestPreview() {
  return (
    <div aria-hidden>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <span className="text-sm text-[#94A3B8]">rivalco.com</span>
        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs bg-[#E8C24A]/10 text-[#E8C24A]">
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          Medium threat 48
        </span>
      </div>
      <p className="text-lg text-[#E4E2ED] mb-3">Rivalco adds a plan for large companies</p>
      <p className="text-sm text-[#CBD5E1] leading-relaxed">
        An Enterprise plan appeared on the pricing page, a week after three enterprise sales roles
        opened. Together they point to a move upmarket.
      </p>
      <p className="mt-5 text-xs text-[#94A3B8]">What you could do</p>
      <p className="mt-1 text-sm text-[#CBD5E1] leading-relaxed">
        Prepare an answer for sales calls with larger prospects.
      </p>
    </div>
  );
}

/* --------------------------- What you get --------------------------- */

const results = [
  {
    icon: Gauge,
    title: "A threat score you can check",
    body: "0 to 100 for each competitor, with the signals that made it. It's plain arithmetic, not a model's opinion: the same signals always give the same score.",
  },
  {
    icon: BellRing,
    title: "An alert when it matters",
    body: "A new price, a funding round or a shift in messaging reaches you in the app soon after it's found, with one suggestion for what to do.",
  },
  {
    icon: History,
    title: "The full record",
    body: "Every change with its date and source, and for web pages the exact lines. Search it, or filter by competitor and date.",
  },
] as const;

function Results() {
  return (
    <section id="results" className="py-24 md:py-28 px-6 border-b border-white/5">
      <div className="max-w-350 mx-auto">
        <SectionHeading title="An answer, with the evidence attached" />
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          variants={container}
          className="grid lg:grid-cols-2 gap-5"
        >
          <motion.div
            variants={fadeUp}
            className="rounded-2xl border border-[#E8A64A]/20 bg-[#E8A64A]/6 p-7 md:p-9 flex flex-col justify-center"
          >
            <Sparkles className="h-6 w-6 text-[#E8A64A] mb-5" strokeWidth={1.5} aria-hidden />
            <h3 className="text-2xl font-medium text-[#E4E2ED] mb-3">
              A weekly brief that shows its sources
            </h3>
            <p className="text-[#CBD5E1] leading-relaxed">
              AI writes the digest, but only from what was recorded. Every statement names the
              signals behind it, and code checks each number and name against them before you see
              it. An answer that fails is written again, or replaced by a plain summary.
            </p>
            <p className="mt-4 text-sm text-[#94A3B8] leading-relaxed">
              How to read a change is still a judgement, so each source is one click away.
            </p>
          </motion.div>
          <div className="flex flex-col justify-between gap-8 p-2 md:p-6">
            {results.map(({ icon: Icon, title, body }) => (
              <motion.div key={title} variants={fadeUp} className="flex gap-5">
                <Icon
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#E8A64A]"
                  strokeWidth={1.5}
                  aria-hidden
                />
                <div>
                  <h3 className="text-[#E4E2ED] font-medium mb-1.5">{title}</h3>
                  <p className="text-sm text-[#94A3B8] leading-relaxed">{body}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* -------------------------------- FAQ --------------------------------- */

const faqs = [
  {
    q: "Will I really know before they announce it?",
    a: "Often, not always. Launches tend to need a subdomain, a page, a price or new people first, and those are public. A company that keeps everything private until the day itself will still surprise you.",
  },
  {
    q: "Where does the data come from?",
    a: "Public sources only: their website, public job boards, Bluesky, news, certificate logs, DNS and domain records, and the Internet Archive. No logins, no port scans and no private data.",
  },
  {
    q: "How often are competitors checked?",
    a: "Websites, job openings and subdomains once a day, social posts twice a day, reviews and certificates every three days. The digest is written every Monday, or whenever you ask for one.",
  },
  {
    q: "What can't it see?",
    a: "LinkedIn doesn't allow automated reading, so its pages are only linked. G2 and Capterra often turn automated visits away, and some careers pages can't be read. ScoutVeil doesn't work around blocks, and it shows you when a source couldn't be read.",
  },
  {
    q: "What does it cost?",
    a: "Tracking up to 3 competitors is free, with everything included. A paid plan for up to 10 is planned but not on sale yet.",
  },
  {
    q: "Who is it for?",
    a: "Founders of early-stage B2B companies who have no one to watch the competition for them. You don't need to know anything technical.",
  },
];

function FAQItem({
  q,
  a,
  isOpen,
  onClick,
}: {
  q: string;
  a: string;
  isOpen: boolean;
  onClick: () => void;
}) {
  return (
    <div className="border-b border-white/5">
      <button
        onClick={onClick}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between py-6 text-left group"
      >
        <span className="text-[#E4E2ED] font-medium pr-8 group-hover:text-white transition-colors">
          {q}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#94A3B8] shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <p className="text-sm text-[#94A3B8] leading-relaxed pb-6 pr-8">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="py-28 px-6 border-b border-white/5">
      <div className="max-w-3xl mx-auto">
        <SectionHeading title="Common questions" />

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          variants={fadeUp}
        >
          {faqs.map((f, i) => (
            <FAQItem
              key={f.q}
              q={f.q}
              a={f.a}
              isOpen={openIndex === i}
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
            />
          ))}
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
          variants={fadeUp}
          className="mt-12 rounded-2xl border border-[#E8A64A]/20 bg-[#E8A64A]/5 p-8 flex flex-col sm:flex-row items-center justify-between gap-6"
        >
          <div>
            <h3 className="text-[#E4E2ED] font-medium mb-1">See what they're up to</h3>
            <p className="text-sm text-[#94A3B8]">Free for up to 3 competitors. No card needed.</p>
          </div>
          <Link
            to="/auth/register"
            className="flex items-center gap-2 bg-[#E8A64A] hover:bg-[#F0B96B] transition-colors text-[#0B0D14] font-medium rounded-lg px-6 py-3 whitespace-nowrap"
          >
            Start tracking a competitor
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}

/* ------------------------------- Footer -------------------------------- */

function Footer() {
  return (
    <footer className="py-16 px-6">
      <div className="max-w-350 mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Logo />
          </div>
          <p className="text-sm text-[#94A3B8] max-w-xs leading-relaxed">
            Know what your competitors are doing before they announce it.
          </p>
        </div>

        <div className="flex gap-12">
          <div>
            <p className="text-xs font-medium text-[#E4E2ED] mb-3">Product</p>
            <div className="flex flex-col gap-2 text-sm text-[#94A3B8]">
              <a href="#signals" className="hover:text-[#E4E2ED] transition-colors">
                What it watches
              </a>
              <a href="#howitworks" className="hover:text-[#E4E2ED] transition-colors">
                How it works
              </a>
              <a href="#results" className="hover:text-[#E4E2ED] transition-colors">
                What you get
              </a>
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-[#E4E2ED] mb-3">Account</p>
            <div className="flex flex-col gap-2 text-sm text-[#94A3B8]">
              <Link to="/auth/login" className="hover:text-[#E4E2ED] transition-colors">
                Log in
              </Link>
              <Link to="/auth/register" className="hover:text-[#E4E2ED] transition-colors">
                Sign up
              </Link>
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-[#E4E2ED] mb-3">Built by</p>
            <div className="flex flex-col gap-2 text-sm text-[#94A3B8]">
              <a
                href="https://kesther.vercel.app"
                className="hover:text-[#E4E2ED] transition-colors"
              >
                Kesther Ogbu
              </a>
              <a
                href="https://github.com/kesther04"
                className="hover:text-[#E4E2ED] transition-colors"
              >
                GitHub
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-350 mx-auto mt-12 pt-8 border-t border-white/5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 text-xs text-[#94A3B8]">
          <p>Public sources only. No active scanning.</p>
          <div className="flex gap-6">
            <Link to="/terms" className="hover:text-[#E4E2ED] transition-colors">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-[#E4E2ED] transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* -------------------------------- Page --------------------------------- */

export default function ScoutVeilLandingPage(): ReactElement {
  return (
    <MotionConfig reducedMotion="user">
      <main className="bg-[#0B0D14] min-h-screen antialiased selection:bg-[#E8A64A]/30">
        <Nav />
        <Hero />
        <Signals />
        <HowItWorks />
        <Results />
        <FAQ />
        <Footer />
      </main>
    </MotionConfig>
  );
}
