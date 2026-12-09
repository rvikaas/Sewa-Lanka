import { useState } from "react";
import { MapPin, Menu, X, MessageSquareText, Route, CalendarCheck, Languages, CircleHelp, Bus } from "lucide-react";
import heroImage from "../../assets/logo.png";
import { useApp } from "../../context/AppContext";
import LanguageSwitcher from "../common/LanguageSwitcher";
import "./home.css";

/*
 * Map these to the routes that already exist in your app. Any value left as
 * null falls back to an in-page anchor, so nothing points at an invented route.
 * Example: signIn: "/login"
 */
const ROUTES = {
  signIn: "/login",
  about: null,
};

const HERO_IMAGE = heroImage;

const href = (key, fallback) => ROUTES[key] || fallback;

const NAV = [
  { label: "Home", to: "#top" },
  { label: "How It Works", to: "#how-it-works" },
  { label: "Citizens", to: "#citizens" },
  { label: "About Us", to: ROUTES.about || "#about" },
];

function Logo({ light = false }) {
  return (
    <a href="#top" className={`sl-logo${light ? " sl-logo--light" : ""}`} aria-label="SewaLanka home">
      <span className="sl-logo__word">SewaLanka</span>
    </a>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const { t } = useApp();
  return (
    <header className="sl-header">
      <div className="sl-container sl-nav">
        <Logo />
        <nav className={`sl-nav__links${open ? " is-open" : ""}`} aria-label="Primary">
          {NAV.map((n) => (
            <a key={n.label} href={n.to} onClick={() => setOpen(false)}>{t(n.label)}</a>
          ))}
          <div className="sl-nav__mobile-actions">
            <a className="sl-btn sl-btn--primary" href={href("signIn", "#top")}>{t("Sign In")}</a>
          </div>
        </nav>
        <div className="sl-nav__right">
          <LanguageSwitcher />
          <a className="sl-btn sl-btn--outline sl-nav__signin" href={href("signIn", "#top")}>{t("Sign In")}</a>
          <button
            type="button"
            className="sl-nav__toggle"
            aria-expanded={open}
            aria-label={open ? t("Close menu") : t("Open menu")}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Photo({ src, alt, label }) {
  if (src) return <img src={src} alt={alt} loading="lazy" decoding="async" />;
  return (
    <div className="sl-photo-slot" role="img" aria-label={alt}>
      <span>{label}</span>
    </div>
  );
}

function Hero() {
  const { t } = useApp();
  return (
    <section className="sl-hero" id="top">
      <div className="sl-container sl-hero__grid">
        <div className="sl-hero__copy">
          <p className="sl-eyebrow">{t("Public services, closer to you")}</p>
          <h1>{t("The services you need, closer to home.")}</h1>
          <p className="sl-lead">
            {t("Tell us what you need in your own language. SewaLanka connects your request to the right public service and helps bring essential services closer to your community.")}
          </p>
          <div className="sl-actions">
            <a className="sl-btn sl-btn--primary sl-btn--lg" href="#how-it-works">{t("Find a Mobile Service")}</a>
            <a className="sl-btn sl-btn--outline sl-btn--lg" href="#how-it-works">{t("How It Works")}</a>
          </div>
          <p className="sl-note"><Languages size={16} aria-hidden="true" /> {t("Available in Sinhala, Tamil and English")}</p>
        </div>
        <figure className="sl-hero__media">
          <Photo
            src={HERO_IMAGE}
            alt={t("Citizens speaking with government officers at service desks during a community mobile service campaign")}
            label=""
          />
        </figure>
      </div>
    </section>
  );
}

const STEPS = [
  { icon: MessageSquareText, title: "Tell us what you need", text: "Describe your requirement in Sinhala, Tamil or English using text or voice." },
  { icon: Route, title: "Get connected to the right service", text: "SewaLanka understands your request and connects it with the relevant government service." },
  { icon: CalendarCheck, title: "Access services in your community", text: "Discover mobile service campaigns organized around the needs of your community." },
];

function HowItWorks() {
  const { t } = useApp();
  return (
    <section className="sl-section sl-section--white" id="how-it-works">
      <div className="sl-container">
        <div className="sl-heading">
          <h2>{t("A simpler way to access public services")}</h2>
          <p>{t("Getting the help you need shouldn't require knowing which government office to visit.")}</p>
        </div>
        <ol className="sl-steps">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="sl-step">
              <div className="sl-step__top">
                <span className="sl-step__icon"><Icon size={24} strokeWidth={1.6} aria-hidden="true" /></span>
                <span className="sl-step__num" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const BENEFITS = [
  { icon: Languages, title: "Speak your language", text: "Submit requests in Sinhala, Tamil or English." },
  { icon: CircleHelp, title: "No need to know the department", text: "Simply explain what you need." },
  { icon: Bus, title: "Save unnecessary trips", text: "Find relevant mobile service opportunities in your area." },
];

function Benefits() {
  const { t } = useApp();
  return (
    <section className="sl-section" id="citizens">
      <div className="sl-container sl-benefits">
        <h2>{t("Government services, made easier for everyone.")}</h2>
        <ul>
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
              <div>
                <h3>{t(title)}</h3>
                <p>{t(text)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function FinalCTA() {
  const { t } = useApp();
  return (
    <section className="sl-section sl-cta" id="about">
      <div className="sl-container sl-cta__inner">
        <h2>{t("Bring essential services closer to your community.")}</h2>
        <p>{t("Start by telling us what you need. SewaLanka helps connect communities with the public services they depend on.")}</p>
        <a className="sl-btn sl-btn--primary sl-btn--lg" href={href("signIn", "#top")}>{t("Sign In to Get Started")}</a>
      </div>
    </section>
  );
}

function Footer() {
  const { t } = useApp();
  return (
    <footer className="sl-footer">
      <div className="sl-container sl-footer__grid">
        <div className="sl-footer__brand">
          <Logo light />
          <p>{t("An AI-powered platform that helps coordinate mobile public services between citizens and government service offices in Sri Lanka.")}</p>
        </div>
        <nav aria-label="Footer">
          <h4>{t("Platform")}</h4>
          <a href="#top">{t("Home")}</a>
          <a href="#how-it-works">{t("How It Works")}</a>
          <a href="#about">{t("About Us")}</a>
        </nav>
        <div>
          <h4>{t("Citizen access")}</h4>
          <a href="#how-it-works">{t("How It Works")}</a>
          <a href={href("signIn", "#top")}>{t("Sign In")}</a>
        </div>

      </div>
      <div className="sl-container sl-footer__legal">
        <p>© {new Date().getFullYear()} SewaLanka. {t("All rights reserved.")}</p>
      </div>
    </footer>
  );
}

export default function Home() {
  const { t } = useApp();
  return (
    <div className="sl">
      <a className="sl-skip" href="#main">{t("Skip to content")}</a>
      <Navbar />
      <main id="main">
        <Hero />
        <HowItWorks />
        <Benefits />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}