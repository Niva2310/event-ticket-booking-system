
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import {
  CalendarDays,
  Ticket,
  Search,
  MapPin,
  User as UserIcon,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  X,
  LayoutDashboard,
  ClipboardList,
  ShieldCheck,
  Armchair,
} from "lucide-react";
import "./App.css";

type User = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
};

type EventItem = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  venue: string;
  category: string;
  date: string;
  price: number;
  totalSeats: number;
  availableSeats: number;
};

type Booking = {
  id: string;
  eventId: string;
  tickets: number;
  priceSnapshot: number;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
  event?: EventItem;
};

type AuthResponse = {
  message?: string;
  token: string;
  user: User;
};

type EventResponse = {
  events?: EventItem[];
  event?: EventItem;
  message?: string;
};

type BookingResponse = {
  bookings?: Booking[];
  booking?: Booking;
  message?: string;
};

type ApiFetch = <T,>(
  url: string,
  options?: RequestInit
) => Promise<T>;

function readStoredUser(): User | null {
  try {
    const stored = localStorage.getItem("user");
    return stored ? (JSON.parse(stored) as User) : null;
  } catch {
    return null;
  }
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function money(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function App() {
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(readStoredUser);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("token")
  );
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");
  const [notice, setNotice] = useState("");

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers);

      if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }

      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.message || "Something went wrong. Please try again."
        );
      }

      return data as T;
    },
    [token]
  );

  const loadEvents = useCallback(async () => {
    setEventsLoading(true);
    setEventsError("");

    try {
      const data = await apiFetch<EventResponse>("/api/events");
      setEvents(data.events ?? []);
    } catch (error) {
      setEventsError(
        error instanceof Error ? error.message : "Unable to load events."
      );
    } finally {
      setEventsLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function handleAuthentication(data: AuthResponse) {
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));

    setToken(data.token);
    setUser(data.user);
    setNotice(data.message || "Welcome!");
    navigate("/");
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setToken(null);
    setUser(null);
    setNotice("You have been signed out.");
    navigate("/");
  }

  async function handleSearch(filters: Record<string, string>) {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value.trim()) params.set(key, value.trim());
    });

    setEventsLoading(true);
    setEventsError("");

    try {
      const query = params.toString();
      const data = await apiFetch<EventResponse>(
        query ? `/api/events?${query}` : "/api/events"
      );
      setEvents(data.events ?? []);
    } catch (error) {
      setEventsError(
        error instanceof Error ? error.message : "Unable to search events."
      );
    } finally {
      setEventsLoading(false);
    }
  }

  async function handleBook(eventId: string, tickets: number) {
    try {
      const data = await apiFetch<BookingResponse>(
        `/api/events/${eventId}/bookings`,
        {
          method: "POST",
          body: JSON.stringify({ tickets }),
        }
      );

      setNotice(data.message || "Booking successful!");
      await loadEvents();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Unable to complete booking."
      );
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="Evently home">
            <span className="brand-icon"><Ticket size={22} /></span>
            <span>event<span className="brand-accent">ly</span></span>
          </Link>

          <nav className="main-nav" aria-label="Main navigation">
            <Link to="/" className="nav-link">
              <LayoutDashboard size={16} />
              Events
            </Link>

            {user && (
              <Link to="/my-bookings" className="nav-link">
                <ClipboardList size={16} />
                My Bookings
              </Link>
            )}

            {user?.role === "ADMIN" && (
              <Link to="/admin" className="nav-link">
                <ShieldCheck size={16} />
                Admin
              </Link>
            )}
          </nav>

          <div className="header-account">
            {user ? (
              <>
                <span className="account-name">
                  <UserIcon size={16} />
                  {user.name}
                </span>
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={handleLogout}
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="button button-ghost button-small">
                  Login
                </Link>
                <Link
                  to="/register"
                  className="button button-primary button-small"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="main-content">
        {notice && (
          <div className="notice" role="status">
            <span>{notice}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setNotice("")}
            >
              <X size={16} />
            </button>
          </div>
        )}

        <Routes>
          <Route
            path="/"
            element={
              <Dashboard
                events={events}
                loading={eventsLoading}
                error={eventsError}
                user={user}
                onSearch={handleSearch}
                onBook={handleBook}
                onNotice={setNotice}
              />
            }
          />

          <Route
            path="/login"
            element={
              user ? (
                <Navigate to="/" replace />
              ) : (
                <AuthPage
                  mode="login"
                  apiFetch={apiFetch}
                  onAuthenticated={handleAuthentication}
                />
              )
            }
          />

          <Route
            path="/register"
            element={
              user ? (
                <Navigate to="/" replace />
              ) : (
                <AuthPage
                  mode="register"
                  apiFetch={apiFetch}
                  onAuthenticated={handleAuthentication}
                />
              )
            }
          />

          <Route
            path="/my-bookings"
            element={
              user ? (
                <MyBookingsPage
                  apiFetch={apiFetch}
                  onNotice={setNotice}
                />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          <Route
            path="/admin"
            element={
              user?.role === "ADMIN" ? (
                <AdminPage
                  events={events}
                  apiFetch={apiFetch}
                  onEventsChanged={loadEvents}
                  onNotice={setNotice}
                />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <Link to="/" className="footer-brand">
            event<span>ly</span>
          </Link>
          <p>Find your next experience. Book your next memory.</p>
          <span>© {new Date().getFullYear()} Evently</span>
        </div>
      </footer>
    </div>
  );
}

type DashboardProps = {
  events: EventItem[];
  loading: boolean;
  error: string;
  user: User | null;
  onSearch: (filters: Record<string, string>) => Promise<void>;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onNotice: (message: string) => void;
};

function Dashboard({
  events,
  loading,
  error,
  user,
  onSearch,
  onBook,
  onNotice,
}: DashboardProps) {
  const [filters, setFilters] = useState({
    name: "",
    venue: "",
    category: "",
    startDate: "",
    endDate: "",
    minPrice: "",
    maxPrice: "",
  });

  function updateFilter(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSearch(filters);
  }

  async function clearSearch() {
    const cleared = {
      name: "",
      venue: "",
      category: "",
      startDate: "",
      endDate: "",
      minPrice: "",
      maxPrice: "",
    };

    setFilters(cleared);
    await onSearch(cleared);
  }

  return (
    <>
      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="eyebrow-dot" />
            EXPERIENCES WORTH REMEMBERING
          </span>
          <h1>
            Your next great
            <br />
            <span>experience</span> starts here.
          </h1>
          <p>
            Discover concerts, workshops, conferences and more. Find an event
            you love and reserve your place in just a few clicks.
          </p>
          <a href="#discover-events" className="button button-primary hero-cta">
            Explore events <span aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="hero-ticket">
            <div className="hero-ticket-top">
              <span className="hero-ticket-label">YOUR NEXT EVENT</span>
              <Ticket size={27} />
            </div>
            <div className="hero-ticket-main">
              <span className="hero-ticket-star">✳</span>
              <strong>Make it<br />memorable.</strong>
            </div>
            <div className="hero-ticket-bottom">
              <span>DISCOVER · BOOK · EXPERIENCE</span>
              <span className="ticket-dots">••••••••••</span>
            </div>
          </div>
          <div className="floating-chip chip-top">
            <CalendarDays size={16} />
            Live experiences
          </div>
          <div className="floating-chip chip-bottom">
            <Armchair size={16} />
            Your seat awaits
          </div>
        </div>
      </section>

      <section className="discover-section" id="discover-events">
        <div className="section-heading">
          <div>
            <span className="eyebrow">FIND YOUR MOMENT</span>
            <h2>Discover events</h2>
            <p>
              Explore what&apos;s happening and find something worth showing up
              for.
            </p>
          </div>
          <span className="event-count">
            {events.length} {events.length === 1 ? "event" : "events"} found
          </span>
        </div>

        <form className="filter-panel" onSubmit={submitSearch}>
          <div className="filter-grid">
            <div className="form-field">
              <label htmlFor="search-name">Search by name</label>
              <div className="input-with-icon">
                <Search size={17} />
                <input
                  id="search-name"
                  value={filters.name}
                  onChange={(event) => updateFilter("name", event.target.value)}
                  placeholder="e.g. Music festival"
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="search-venue">Venue</label>
              <div className="input-with-icon">
                <MapPin size={17} />
                <input
                  id="search-venue"
                  value={filters.venue}
                  onChange={(event) =>
                    updateFilter("venue", event.target.value)
                  }
                  placeholder="City or venue"
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="search-category">Category</label>
              <select
                id="search-category"
                value={filters.category}
                onChange={(event) =>
                  updateFilter("category", event.target.value)
                }
              >
                <option value="">All categories</option>
                <option value="Music">Music</option>
                <option value="Technology">Technology</option>
                <option value="Sports">Sports</option>
                <option value="Arts">Arts</option>
                <option value="Workshop">Workshop</option>
                <option value="Business">Business</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="search-start">From date</label>
              <input
                id="search-start"
                type="date"
                value={filters.startDate}
                onChange={(event) =>
                  updateFilter("startDate", event.target.value)
                }
              />
            </div>

            <div className="form-field">
              <label htmlFor="search-end">To date</label>
              <input
                id="search-end"
                type="date"
                value={filters.endDate}
                onChange={(event) =>
                  updateFilter("endDate", event.target.value)
                }
              />
            </div>

            <div className="form-field">
              <label htmlFor="search-min-price">Minimum price (₹)</label>
              <input
                id="search-min-price"
                type="number"
                min="0"
                value={filters.minPrice}
                onChange={(event) =>
                  updateFilter("minPrice", event.target.value)
                }
                placeholder="0"
              />
            </div>

            <div className="form-field">
              <label htmlFor="search-max-price">Maximum price (₹)</label>
              <input
                id="search-max-price"
                type="number"
                min="0"
                value={filters.maxPrice}
                onChange={(event) =>
                  updateFilter("maxPrice", event.target.value)
                }
                placeholder="Any"
              />
            </div>
          </div>

          <div className="filter-actions">
            <button
              type="button"
              className="button button-ghost"
              onClick={() => void clearSearch()}
            >
              Clear filters
            </button>
            <button type="submit" className="button button-primary">
              <Search size={16} />
              Search events
            </button>
          </div>
        </form>

        {error && <div className="error-banner">{error}</div>}

        {loading ? (
          <div className="loading-state">
            <span className="spinner" />
            <p>Finding experiences for you...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon"><CalendarDays size={26} /></span>
            <h3>No events found</h3>
            <p>
              Try changing your search filters or check back later for new
              events.
            </p>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => void clearSearch()}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="event-grid">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                user={user}
                onBook={onBook}
                onNotice={onNotice}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

type EventCardProps = {
  event: EventItem;
  user: User | null;
  onBook: (eventId: string, tickets: number) => Promise<void>;
  onNotice: (message: string) => void;
};

function EventCard({ event, user, onBook, onNotice }: EventCardProps) {
  const [tickets, setTickets] = useState("1");
  const [booking, setBooking] = useState(false);

  async function submitBooking(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();

    if (!user) {
      onNotice("Please sign in before booking tickets.");
      return;
    }

    const quantity = Number(tickets);

    if (!Number.isInteger(quantity) || quantity < 1) {
      onNotice("Please enter a valid number of tickets.");
      return;
    }

    if (quantity > event.availableSeats) {
      onNotice("The requested number of tickets is not available.");
      return;
    }

    setBooking(true);
    try {
      await onBook(event.id, quantity);
    } finally {
      setBooking(false);
    }
  }

  return (
    <article className="event-card">
      <div className="event-card-banner">
        <span className="category-pill">{event.category}</span>
        <span className="event-card-symbol"><Ticket size={28} /></span>
        <span className="event-code">{event.code}</span>
      </div>

      <div className="event-card-content">
        <h3>{event.name}</h3>
        {event.description && (
          <p className="event-description">{event.description}</p>
        )}

        <div className="event-meta">
          <span><MapPin size={15} />{event.venue}</span>
          <span><CalendarDays size={15} />{formatDate(event.date)}</span>
          <span>
            <Armchair size={15} />
            {event.availableSeats} seats available
          </span>
        </div>

        <div className="event-card-footer">
          <div className="event-price">
            <span>Ticket price</span>
            <strong>{money(event.price)}</strong>
          </div>

          {user ? (
            <form className="booking-form" onSubmit={submitBooking}>
              <label htmlFor={`tickets-${event.id}`}>
                Tickets for {event.name}
              </label>
              <div className="booking-controls">
                <input
                  id={`tickets-${event.id}`}
                  type="number"
                  min="1"
                  max={event.availableSeats}
                  value={tickets}
                  onChange={(inputEvent) =>
                    setTickets(inputEvent.target.value)
                  }
                  disabled={event.availableSeats < 1 || booking}
                />
                <button
                  type="submit"
                  className="button button-primary book-button"
                  disabled={event.availableSeats < 1 || booking}
                >
                  {booking ? "Booking..." : "Book tickets"}
                </button>
              </div>
            </form>
          ) : (
            <Link to="/login" className="button button-primary book-button">
              Sign in to book
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

type AuthPageProps = {
  mode: "login" | "register";
  apiFetch: ApiFetch;
  onAuthenticated: (data: AuthResponse) => void;
};

function AuthPage({ mode, apiFetch, onAuthenticated }: AuthPageProps) {
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await apiFetch<AuthResponse>(
        isRegister ? "/api/auth/register" : "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify(
            isRegister ? { name, email, password } : { email, password }
          ),
        }
      );

      onAuthenticated(data);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Authentication failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-layout">
      <div className="auth-aside">
        <span className="eyebrow">WELCOME TO EVENTLY</span>
        <h1>
          Every great
          <br />
          moment begins
          <br />
          <span>with a ticket.</span>
        </h1>
        <p>
          Your place for discovering events and making memories. Sign in or
          create an account to get started.
        </p>
        <div className="auth-aside-mark"><Ticket size={66} /></div>
      </div>

      <div className="auth-card">
        <span className="eyebrow">
          {isRegister ? "JOIN THE COMMUNITY" : "WELCOME BACK"}
        </span>
        <h2>{isRegister ? "Create your account" : "Sign in to Evently"}</h2>
        <p className="auth-subtitle">
          {isRegister
            ? "A few details and you're ready to discover."
            : "Enter your details to access your bookings."}
        </p>

        {error && <div className="error-banner">{error}</div>}

        <form className="stacked-form" onSubmit={submit}>
          {isRegister && (
            <div className="form-field">
              <label htmlFor="auth-name">Name</label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your full name"
                required
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              minLength={isRegister ? 8 : undefined}
              required
            />
          </div>

          <button
            type="submit"
            className="button button-primary auth-submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to Evently?"}{" "}
          <Link to={isRegister ? "/login" : "/register"}>
            {isRegister ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </section>
  );
}

type MyBookingsProps = {
  apiFetch: ApiFetch;
  onNotice: (message: string) => void;
};

function MyBookingsPage({ apiFetch, onNotice }: MyBookingsProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await apiFetch<BookingResponse>("/api/bookings/my");
      const currentBookings = data.bookings ?? [];

      const bookingsWithEvents = await Promise.all(
        currentBookings.map(async (booking) => {
          try {
            const eventData = await apiFetch<EventResponse>(
              `/api/events/${booking.eventId}`
            );

            return { ...booking, event: eventData.event };
          } catch {
            return booking;
          }
        })
      );

      setBookings(bookingsWithEvents);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load your bookings."
      );
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function cancelBooking(bookingId: string) {
    setCancellingId(bookingId);

    try {
      const data = await apiFetch<BookingResponse>(
        `/api/bookings/${bookingId}`,
        { method: "DELETE" }
      );

      setBookings((current) =>
        current.map((booking) =>
          booking.id === bookingId
            ? { ...booking, status: "CANCELLED" }
            : booking
        )
      );

      onNotice(data.message || "Booking cancelled successfully.");
    } catch (cancelError) {
      onNotice(
        cancelError instanceof Error
          ? cancelError.message
          : "Unable to cancel booking."
      );
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR EVENT HISTORY</span>
          <h2>My bookings</h2>
          <p>Keep track of your reservations and manage your tickets.</p>
        </div>
        <Link to="/" className="button button-secondary">
          <Search size={16} />
          Discover events
        </Link>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="loading-state">
          <span className="spinner" />
          <p>Loading your bookings...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><Ticket size={26} /></span>
          <h3>No bookings yet</h3>
          <p>Your booked events will appear here.</p>
          <Link to="/" className="button button-primary">Explore events</Link>
        </div>
      ) : (
        <div className="bookings-list">
          {bookings.map((booking) => (
            <article className="booking-card" key={booking.id}>
              <div className="booking-card-icon"><Ticket size={25} /></div>

              <div className="booking-card-main">
                <div className="booking-title-row">
                  <h3>
                    {booking.event?.name || `Event ${booking.eventId}`}
                  </h3>
                  <span
                    className={`status-pill ${
                      booking.status === "CONFIRMED"
                        ? "status-confirmed"
                        : "status-cancelled"
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>

                <div className="booking-details">
                  <span><Ticket size={14} />{booking.tickets} tickets</span>
                  <span>
                    <CalendarDays size={14} />
                    Booked {formatDate(booking.bookedAt)}
                  </span>
                  {booking.event && (
                    <span><MapPin size={14} />{booking.event.venue}</span>
                  )}
                </div>

                <div className="booking-price">
                  Total:{" "}
                  <strong>
                    {money(booking.priceSnapshot * booking.tickets)}
                  </strong>
                </div>
              </div>

              {booking.status === "CONFIRMED" && (
                <button
                  type="button"
                  className="button button-danger-outline"
                  onClick={() => void cancelBooking(booking.id)}
                  disabled={cancellingId === booking.id}
                >
                  {cancellingId === booking.id
                    ? "Cancelling..."
                    : "Cancel booking"}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

type AdminPageProps = {
  events: EventItem[];
  apiFetch: ApiFetch;
  onEventsChanged: () => Promise<void>;
  onNotice: (message: string) => void;
};

type EventFormValues = {
  code: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  date: string;
  price: string;
  totalSeats: string;
};

const emptyEventForm: EventFormValues = {
  code: "",
  name: "",
  description: "",
  venue: "",
  category: "",
  date: "",
  price: "",
  totalSeats: "",
};

function AdminPage({
  events,
  apiFetch,
  onEventsChanged,
  onNotice,
}: AdminPageProps) {
  const [form, setForm] = useState<EventFormValues>(emptyEventForm);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [editingValues, setEditingValues] =
    useState<EventFormValues>(emptyEventForm);
  const [seatEventId, setSeatEventId] = useState<string | null>(null);
  const [seatNumbers, setSeatNumbers] = useState("");
  const [saving, setSaving] = useState(false);

  function updateForm(key: keyof EventFormValues, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateEditingForm(key: keyof EventFormValues, value: string) {
    setEditingValues((current) => ({ ...current, [key]: value }));
  }

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...form,
        date: new Date(form.date).toISOString(),
        price: Number(form.price),
        totalSeats: Number(form.totalSeats),
      };

      const data = await apiFetch<EventResponse>("/api/admin/events", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setForm(emptyEventForm);
      onNotice(data.message || "Event created successfully.");
      await onEventsChanged();
    } catch (createError) {
      onNotice(
        createError instanceof Error
          ? createError.message
          : "Unable to create event."
      );
    } finally {
      setSaving(false);
    }
  }

  function beginEdit(event: EventItem) {
    setEditingEvent(event);
    setEditingValues({
      code: event.code,
      name: event.name,
      description: event.description || "",
      venue: event.venue,
      category: event.category,
      date: new Date(event.date).toISOString().slice(0, 16),
      price: String(event.price),
      totalSeats: String(event.totalSeats),
    });
  }

  async function updateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEvent) return;

    setSaving(true);

    try {
      const payload = {
        code: editingValues.code,
        name: editingValues.name,
        description: editingValues.description,
        venue: editingValues.venue,
        category: editingValues.category,
        date: new Date(editingValues.date).toISOString(),
        price: Number(editingValues.price),
      };

      const data = await apiFetch<EventResponse>(
        `/api/admin/events/${editingEvent.id}`,
        {
          method: "PUT",
          body: JSON.stringify(payload),
        }
      );

      setEditingEvent(null);
      onNotice(data.message || "Event updated successfully.");
      await onEventsChanged();
    } catch (updateError) {
      onNotice(
        updateError instanceof Error
          ? updateError.message
          : "Unable to update event."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(eventId: string) {
    if (!window.confirm("Are you sure you want to delete this event?")) {
      return;
    }

    try {
      const data = await apiFetch<EventResponse>(
        `/api/admin/events/${eventId}`,
        { method: "DELETE" }
      );

      onNotice(data.message || "Event deleted successfully.");
      await onEventsChanged();
    } catch (deleteError) {
      onNotice(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete event."
      );
    }
  }

  async function addSeats(eventId: string) {
    const numbers = seatNumbers
      .split(/[,\s]+/)
      .map((number) => number.trim())
      .filter(Boolean);

    if (numbers.length === 0) {
      onNotice("Enter at least one seat number.");
      return;
    }

    try {
      const data = await apiFetch<EventResponse>(
        `/api/admin/events/${eventId}/seats`,
        {
          method: "POST",
          body: JSON.stringify({ seatNumbers: numbers }),
        }
      );

      setSeatEventId(null);
      setSeatNumbers("");
      onNotice(data.message || "Seats added successfully.");
      await onEventsChanged();
    } catch (seatError) {
      onNotice(
        seatError instanceof Error
          ? seatError.message
          : "Unable to add seats."
      );
    }
  }

  return (
    <section className="page-section admin-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">CONTROL CENTRE</span>
          <h2>Admin dashboard</h2>
          <p>
            Create and manage events, update details and manage seat capacity.
          </p>
        </div>
        <span className="admin-indicator">
          <ShieldCheck size={17} /> Administrator
        </span>
      </div>

      <div className="admin-stats">
        <div className="stat-card">
          <span className="stat-icon"><CalendarDays size={19} /></span>
          <span className="stat-label">Listed events</span>
          <strong>{events.length}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><Armchair size={19} /></span>
          <span className="stat-label">Total available seats</span>
          <strong>
            {events.reduce((total, event) => total + event.availableSeats, 0)}
          </strong>
        </div>
        <div className="stat-card">
          <span className="stat-icon"><Ticket size={19} /></span>
          <span className="stat-label">Total seat capacity</span>
          <strong>
            {events.reduce((total, event) => total + event.totalSeats, 0)}
          </strong>
        </div>
      </div>

      <div className="admin-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">NEW LISTING</span>
            <h3>Create an event</h3>
          </div>
          <span className="panel-heading-icon"><Plus size={21} /></span>
        </div>

        <form className="admin-form" onSubmit={createEvent}>
          <div className="form-field">
            <label htmlFor="event-code">Event code</label>
            <input
              id="event-code"
              value={form.code}
              onChange={(event) => updateForm("code", event.target.value)}
              placeholder="e.g. MUSIC001"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="event-name">Event name</label>
            <input
              id="event-name"
              value={form.name}
              onChange={(event) => updateForm("name", event.target.value)}
              placeholder="Event name"
              required
            />
          </div>

          <div className="form-field form-field-wide">
            <label htmlFor="event-description">Description</label>
            <textarea
              id="event-description"
              rows={3}
              value={form.description}
              onChange={(event) =>
                updateForm("description", event.target.value)
              }
              placeholder="Tell attendees about the event"
            />
          </div>

          <div className="form-field">
            <label htmlFor="event-venue">Venue</label>
            <input
              id="event-venue"
              value={form.venue}
              onChange={(event) => updateForm("venue", event.target.value)}
              placeholder="Venue"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="event-category">Category</label>
            <input
              id="event-category"
              value={form.category}
              onChange={(event) => updateForm("category", event.target.value)}
              placeholder="e.g. Music"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="event-date">Date and time</label>
            <input
              id="event-date"
              type="datetime-local"
              value={form.date}
              onChange={(event) => updateForm("date", event.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="event-price">Price</label>
            <input
              id="event-price"
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={(event) => updateForm("price", event.target.value)}
              placeholder="Ticket price in ₹"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="event-total-seats">Total seats</label>
            <input
              id="event-total-seats"
              type="number"
              min="1"
              step="1"
              value={form.totalSeats}
              onChange={(event) =>
                updateForm("totalSeats", event.target.value)
              }
              placeholder="Number of seats"
              required
            />
          </div>

          <div className="form-submit-row">
            <button
              type="submit"
              className="button button-primary"
              disabled={saving}
            >
              <Plus size={16} />
              {saving ? "Creating..." : "Create event"}
            </button>
          </div>
        </form>
      </div>

      <div className="admin-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">YOUR LISTINGS</span>
            <h3>Manage events</h3>
          </div>
          <span className="event-count">{events.length} events</span>
        </div>

        {events.length === 0 ? (
          <p className="muted-text">No events are currently listed.</p>
        ) : (
          <div className="admin-event-list">
            {events.map((event) => (
              <article className="admin-event-row" key={event.id}>
                <div className="admin-event-info">
                  <span className="category-pill">{event.category}</span>
                  <h4>{event.name}</h4>
                  <p>
                    {event.code} · {event.venue} · {formatDate(event.date)}
                  </p>
                  <span className="admin-seat-summary">
                    {event.availableSeats} available of {event.totalSeats} seats
                  </span>
                </div>

                <div className="admin-event-actions">
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={() => beginEdit(event)}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={() => {
                      setSeatEventId(
                        seatEventId === event.id ? null : event.id
                      );
                      setSeatNumbers("");
                    }}
                  >
                    <Plus size={14} /> Add seats
                  </button>
                  <button
                    type="button"
                    className="button button-danger-outline button-small"
                    onClick={() => void deleteEvent(event.id)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>

                {seatEventId === event.id && (
                  <div className="inline-admin-form">
                    <label htmlFor={`seat-numbers-${event.id}`}>
                      Seat numbers (comma or space separated)
                    </label>
                    <div className="inline-form-controls">
                      <input
                        id={`seat-numbers-${event.id}`}
                        value={seatNumbers}
                        onChange={(inputEvent) =>
                          setSeatNumbers(inputEvent.target.value)
                        }
                        placeholder="A1, A2, A3"
                      />
                      <button
                        type="button"
                        className="button button-primary button-small"
                        onClick={() => void addSeats(event.id)}
                      >
                        Save seats
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {editingEvent && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-event-title"
          >
            <div className="panel-heading">
              <div>
                <span className="eyebrow">EVENT DETAILS</span>
                <h3 id="edit-event-title">Edit event</h3>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Close edit event"
                onClick={() => setEditingEvent(null)}
              >
                <X size={19} />
              </button>
            </div>

            <form className="admin-form" onSubmit={updateEvent}>
              <div className="form-field">
                <label htmlFor="edit-event-code">Event code</label>
                <input
                  id="edit-event-code"
                  value={editingValues.code}
                  onChange={(event) =>
                    updateEditingForm("code", event.target.value)
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="edit-event-name">Event name</label>
                <input
                  id="edit-event-name"
                  value={editingValues.name}
                  onChange={(event) =>
                    updateEditingForm("name", event.target.value)
                  }
                  required
                />
              </div>

              <div className="form-field form-field-wide">
                <label htmlFor="edit-event-description">Description</label>
                <textarea
                  id="edit-event-description"
                  rows={3}
                  value={editingValues.description}
                  onChange={(event) =>
                    updateEditingForm("description", event.target.value)
                  }
                />
              </div>

              <div className="form-field">
                <label htmlFor="edit-event-venue">Venue</label>
                <input
                  id="edit-event-venue"
                  value={editingValues.venue}
                  onChange={(event) =>
                    updateEditingForm("venue", event.target.value)
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="edit-event-category">Category</label>
                <input
                  id="edit-event-category"
                  value={editingValues.category}
                  onChange={(event) =>
                    updateEditingForm("category", event.target.value)
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="edit-event-date">Date and time</label>
                <input
                  id="edit-event-date"
                  type="datetime-local"
                  value={editingValues.date}
                  onChange={(event) =>
                    updateEditingForm("date", event.target.value)
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="edit-event-price">Price</label>
                <input
                  id="edit-event-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingValues.price}
                  onChange={(event) =>
                    updateEditingForm("price", event.target.value)
                  }
                  required
                />
              </div>

              <div className="form-submit-row">
                <button
                  type="button"
                  className="button button-ghost"
                  onClick={() => setEditingEvent(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

export default App;
