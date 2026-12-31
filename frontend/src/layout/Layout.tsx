// src/layout/Layout.tsx
// Seitenrahmen der Anwendung: Navigation, laufende Generierung und Inhalt.
import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ClipboardCheck,
  FilePlus2,
  GalleryHorizontalEnd,
  GraduationCap,
  KeyRound,
  Library,
  LogOut,
  Menu,
  Moon,
  Presentation,
  Sun,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { EmailConfirmationBanner } from '../components/auth';
import { ConfirmDialog, ErrorBoundary, JobStatusBar } from '../components/shared';
import { ESCAPE_KEY } from '../constants/appConstants';
import { useAuth } from '../context/AuthContext';
import { useCurrentUser } from '../hooks/auth/useCurrentUser';
import { useTheme } from '../hooks/shared/useTheme';

interface LayoutProps {
  children: React.ReactNode;
}

interface NavEntry {
  to: string;
  label: string;
  icon: LucideIcon;
}

const APP_NAME = 'AI-LV Assistant';

// Reihenfolge wie im Arbeitsablauf: erstellen, wiederfinden, verwalten.
const NAV_GROUPS: NavEntry[][] = [
  [
    { to: '/generate', label: 'Fragen generieren', icon: FilePlus2 },
    { to: '/slides/generate', label: 'Folien generieren', icon: Presentation },
  ],
  [
    { to: '/archive', label: 'Fragen-Archiv', icon: Library },
    { to: '/slides/archive', label: 'Folien-Archiv', icon: GalleryHorizontalEnd },
  ],
  [
    { to: '/courses', label: 'Lehrveranstaltungen', icon: GraduationCap },
    { to: '/evaluation', label: 'Evaluierung', icon: ClipboardCheck },
  ],
];

const PASSWORD_ENTRY: NavEntry = { to: '/change-password', label: 'Passwort ändern', icon: KeyRound };

const TITLED_ENTRIES = [
  ...NAV_GROUPS.flat(),
  PASSWORD_ENTRY,
  { to: '/login', label: 'Anmelden' },
  { to: '/register', label: 'Registrieren' },
  { to: '/forgot-password', label: 'Passwort vergessen' },
  { to: '/change-email', label: 'E-Mail-Adresse ändern' },
  { to: '/verify-email', label: 'E-Mail-Adresse bestätigen' },
  { to: '/reset-password', label: 'Neues Passwort setzen' },
];

// Dort geht es schon um die Adresse, der Hinweis wäre doppelt.
const EMAIL_PAGES = ['/change-email', '/verify-email'];

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `app-nav-link${isActive ? ' app-nav-link--active' : ''}`;
}

function NavItem({ to, label, icon: Icon }: NavEntry) {
  return (
    <li>
      <NavLink to={to} className={navLinkClass}>
        <Icon aria-hidden="true" />
        {label}
      </NavLink>
    </li>
  );
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { isAuthenticated, logout } = useAuth();
  const user = useCurrentUser();
  const username = user?.username;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const ThemeIcon = theme === 'dark' ? Sun : Moon;
  const themeLabel = theme === 'dark' ? 'Helles Design' : 'Dunkles Design';
  const [logoutPending, setLogoutPending] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  useEffect(
    function updateDocumentTitle() {
      const entry = TITLED_ENTRIES.find(({ to }) => pathname.startsWith(to));
      document.title = entry ? `${entry.label} – ${APP_NAME}` : APP_NAME;
    },
    [pathname]
  );

  useEffect(
    function closeMenusAfterNavigation() {
      setIsMenuOpen(false);
      setIsAccountOpen(false);
    },
    [pathname]
  );

  useEffect(
    function closeMenuWithEscape() {
      if (!isMenuOpen) return;
      function handleKeyDown(event: KeyboardEvent): void {
        if (event.key === ESCAPE_KEY) setIsMenuOpen(false);
      }
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    },
    [isMenuOpen]
  );

  function handleLogoutRequest(): void {
    setIsMenuOpen(false);
    setLogoutPending(true);
  }

  function handleLogoutConfirm(): void {
    setLogoutPending(false);
    logout();
    navigate('/login');
  }

  const layoutClass = [
    'app-layout',
    isAuthenticated ? '' : 'app-layout--guest',
    isMenuOpen ? 'app-layout--menu-open' : '',
  ].filter(Boolean).join(' ');

  return (
    <div className={layoutClass}>
      <a href="#inhalt" className="skip-link">Zum Inhalt springen</a>

      <header className="app-header">
        <Link to="/" className="app-brand" aria-label={`${APP_NAME}, zur Startseite`}>
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span className="app-brand-name">{APP_NAME}</span>
        </Link>

        {isAuthenticated ? (
          <>
            <button
              type="button"
              className="app-menu-button"
              aria-expanded={isMenuOpen}
              aria-controls="app-navigation"
              onClick={() => setIsMenuOpen((open) => !open)}
            >
              {isMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
              Menü
            </button>

            <nav id="app-navigation" className="app-nav" aria-label="Hauptnavigation">
              {NAV_GROUPS.map((entries) => (
                <ul key={entries[0].to} className="app-nav-list">
                  {entries.map((entry) => <NavItem key={entry.to} {...entry} />)}
                </ul>
              ))}
              <ul className="app-nav-list app-nav-list--account">
                <li>
                  <button
                    type="button"
                    className="app-nav-link app-nav-user"
                    aria-expanded={isAccountOpen}
                    onClick={() => setIsAccountOpen((open) => !open)}
                  >
                    <UserRound aria-hidden="true" />
                    {username && <span className="sr-only">Angemeldet als</span>}
                    {' '}
                    <span className="app-nav-user-name" title={username}>{username ?? 'Konto'}</span>
                    <ChevronDown className="app-nav-user-chevron" aria-hidden="true" />
                  </button>
                </li>
                {isAccountOpen && (
                  <>
                    <li>
                      <button type="button" className="app-nav-link" onClick={toggleTheme}>
                        <ThemeIcon aria-hidden="true" />
                        {themeLabel}
                      </button>
                    </li>
                    <NavItem {...PASSWORD_ENTRY} />
                  </>
                )}
                <li>
                  <button type="button" className="app-nav-link" onClick={handleLogoutRequest}>
                    <LogOut aria-hidden="true" />
                    Abmelden
                  </button>
                </li>
              </ul>
            </nav>
          </>
        ) : (
          <nav className="app-guest-nav" aria-label="Hauptnavigation">
            <NavLink to="/login" className={navLinkClass}>Anmelden</NavLink>
            <NavLink to="/register" className={navLinkClass}>Registrieren</NavLink>
            <button
              type="button"
              className="app-nav-link"
              aria-label={themeLabel}
              title={themeLabel}
              onClick={toggleTheme}
            >
              <ThemeIcon aria-hidden="true" />
            </button>
          </nav>
        )}
      </header>

      <main id="inhalt" className="app-content" tabIndex={-1}>
        {user && !user.email_verified && !EMAIL_PAGES.includes(pathname) && (
          <EmailConfirmationBanner email={user.email} />
        )}
        {/* Der Schlüssel setzt die Fehleransicht beim Seitenwechsel zurück. */}
        <ErrorBoundary key={pathname}>{children}</ErrorBoundary>
      </main>

      <JobStatusBar />

      <ConfirmDialog
        isOpen={logoutPending}
        title="Abmelden"
        description="Möchten Sie sich wirklich abmelden?"
        confirmLabel="Abmelden"
        onConfirm={handleLogoutConfirm}
        onCancel={() => setLogoutPending(false)}
      />
    </div>
  );
};
