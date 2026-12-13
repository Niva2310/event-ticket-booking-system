
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

const mockFetch = vi.fn();

const event = {
  id: "event-1",
  code: "MUSIC001",
  name: "Summer Music Festival",
  description: "A live music festival",
  venue: "Pune Arena",
  category: "Music",
  date: "2027-06-15T18:00:00.000Z",
  price: 500,
  totalSeats: 100,
  availableSeats: 75,
};

const regularUser = {
  id: "user-1",
  name: "Test User",
  email: "user@example.com",
  role: "USER",
};

const adminUser = {
  id: "admin-1",
  name: "Admin User",
  email: "admin@example.com",
  role: "ADMIN",
};

function response(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

function renderApp() {
  return render(
    <MemoryRouter>
      <App />
    </MemoryRouter>
  );
}

async function loginAs(
  user: typeof regularUser | typeof adminUser = regularUser
) {
  const userEventInstance = userEvent.setup();

  await userEventInstance.click(
    screen.getByRole("link", { name: /login/i })
  );

  await userEventInstance.type(
    screen.getByLabelText(/email/i),
    user.email
  );

  await userEventInstance.type(
    screen.getByLabelText(/password/i),
    "Password123"
  );

  await userEventInstance.click(
    screen.getByRole("button", { name: /sign in/i })
  );

  await waitFor(() => {
    expect(
      screen.getByText(new RegExp(user.name, "i"))
    ).toBeInTheDocument();
  });

  return userEventInstance;
}

describe("Event Ticket Booking System - Frontend", () => {
  beforeEach(() => {
    mockFetch.mockReset();

    vi.stubGlobal("fetch", mockFetch);

    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });
  });

  it("should display upcoming events on the dashboard", async () => {
    renderApp();

    expect(
      await screen.findByText("Summer Music Festival")
    ).toBeInTheDocument();

    expect(screen.getByText("Pune Arena")).toBeInTheDocument();
    expect(screen.getByText(/75/)).toBeInTheDocument();
  });

  it("should search events by name", async () => {
    const user = userEvent.setup();

    renderApp();

    await screen.findByText("Summer Music Festival");

    await user.type(
      screen.getByLabelText(/search by name/i),
      "Jazz"
    );

    await user.click(
      screen.getByRole("button", { name: /search/i })
    );

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("name=Jazz"),
        expect.anything()
      );
    });
  });

  it("should allow a user to register", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/auth/register")) {
        return response(
          {
            message: "Registration successful",
            user: regularUser,
            token: "test-token",
          },
          201
        );
      }

      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });

    const user = userEvent.setup();

    renderApp();

    await user.click(
      screen.getByRole("link", { name: /register/i })
    );

    await user.type(screen.getByLabelText(/name/i), "Test User");

    await user.type(
      screen.getByLabelText(/email/i),
      "user@example.com"
    );

    await user.type(
      screen.getByLabelText(/password/i),
      "Password123"
    );

    await user.click(
      screen.getByRole("button", {
        name: /create account|register/i,
      })
    );

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/auth/register",
        expect.objectContaining({
          method: "POST",
        })
      );
    });

    expect(localStorage.getItem("token")).toBe("test-token");
  });

  it("should allow a registered user to log in", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/auth/login")) {
        return response({
          message: "Login successful",
          user: regularUser,
          token: "test-token",
        });
      }

      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });

    renderApp();

    await loginAs();

    expect(localStorage.getItem("token")).toBe("test-token");
    expect(localStorage.getItem("user")).toContain("user@example.com");
  });

  it("should allow an authenticated user to book tickets", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/auth/login")) {
        return response({
          user: regularUser,
          token: "test-token",
        });
      }

      if (String(url).includes("/api/events/event-1/bookings")) {
        return response(
          {
            message: "Booking successful",
            booking: {
              id: "booking-1",
              eventId: "event-1",
              tickets: 2,
              priceSnapshot: 500,
              status: "CONFIRMED",
            },
          },
          201
        );
      }

      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });

    renderApp();

    const user = await loginAs();

    const ticketInput = await screen.findByLabelText(
      /tickets for summer music festival/i
    );

    await user.clear(ticketInput);
    await user.type(ticketInput, "2");

    await user.click(
      screen.getByRole("button", { name: /book tickets/i })
    );

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/events/event-1/bookings",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ tickets: 2 }),
        })
      );
    });

    expect(
      await screen.findByText(/booking successful/i)
    ).toBeInTheDocument();
  });

  it("should display the user's bookings", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/auth/login")) {
        return response({
          user: regularUser,
          token: "test-token",
        });
      }

      if (String(url).includes("/api/bookings/my")) {
        return response({
          bookings: [
            {
              id: "booking-1",
              eventId: "event-1",
              tickets: 2,
              priceSnapshot: 500,
              status: "CONFIRMED",
              bookedAt: "2027-01-01T10:00:00.000Z",
            },
          ],
        });
      }

      if (String(url).includes("/api/events/event-1")) {
        return response({ event });
      }

      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });

    renderApp();

    await loginAs();

    await userEvent.setup().click(
      screen.getByRole("link", { name: /my bookings/i })
    );

    expect(
      await screen.findByText("Summer Music Festival")
    ).toBeInTheDocument();

    expect(screen.getByText(/confirmed/i)).toBeInTheDocument();
  });

  it("should allow a user to cancel their booking", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/auth/login")) {
        return response({
          user: regularUser,
          token: "test-token",
        });
      }

      if (String(url).includes("/api/bookings/my")) {
        return response({
          bookings: [
            {
              id: "booking-1",
              eventId: "event-1",
              tickets: 2,
              priceSnapshot: 500,
              status: "CONFIRMED",
              bookedAt: "2027-01-01T10:00:00.000Z",
            },
          ],
        });
      }

      if (String(url).includes("/api/events/event-1")) {
        return response({ event });
      }

      if (String(url).includes("/api/bookings/booking-1")) {
        return response({
          message: "Booking cancelled successfully",
          booking: {
            id: "booking-1",
            status: "CANCELLED",
          },
        });
      }

      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });

    renderApp();

    await loginAs();

    const user = userEvent.setup();

    await user.click(
      screen.getByRole("link", { name: /my bookings/i })
    );

    await screen.findByText("Summer Music Festival");

    await user.click(
      screen.getByRole("button", { name: /cancel booking/i })
    );

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/bookings/booking-1",
        expect.objectContaining({
          method: "DELETE",
        })
      );
    });
  });

  it("should show the admin dashboard only to an admin", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/auth/login")) {
        return response({
          user: adminUser,
          token: "admin-token",
        });
      }

      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });

    renderApp();

    await loginAs(adminUser);

    expect(
      await screen.findByRole("link", { name: /admin/i })
    ).toBeInTheDocument();
  });

  it("should allow an admin to create an event", async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (String(url).includes("/api/auth/login")) {
        return response({
          user: adminUser,
          token: "admin-token",
        });
      }

      if (String(url).includes("/api/admin/events")) {
        return response(
          {
            message: "Event created successfully",
            event: {
              ...event,
              id: "event-2",
              name: "New Tech Conference",
            },
          },
          201
        );
      }

      if (String(url).includes("/api/events")) {
        return response({ events: [event] });
      }

      return response({});
    });

    renderApp();

    await loginAs(adminUser);

    const user = userEvent.setup();

    await user.click(
      screen.getByRole("link", { name: /admin/i })
    );

    await user.type(
      screen.getByLabelText(/event code/i),
      "TECH001"
    );

    await user.type(
      screen.getByLabelText(/event name/i),
      "New Tech Conference"
    );

    await user.type(
      screen.getByLabelText(/description/i),
      "Technology conference"
    );

    await user.type(
      screen.getByLabelText(/venue/i),
      "Pune Hall"
    );

    await user.type(
      screen.getByLabelText(/category/i),
      "Technology"
    );

    await user.type(
      screen.getByLabelText(/date and time/i),
      "2027-08-20T10:00"
    );

    await user.type(
      screen.getByLabelText(/price/i),
      "750"
    );

    await user.type(
      screen.getByLabelText(/total seats/i),
      "100"
    );

    await user.click(
      screen.getByRole("button", { name: /create event/i })
    );

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/admin/events",
        expect.objectContaining({
          method: "POST",
        })
      );
    });
  });
});
