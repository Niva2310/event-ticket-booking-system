
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../src/app";

const prisma = new PrismaClient();

beforeEach(async () => {
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("User Registration", () => {
  it("should reject registration with an already registered email", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "First User",
        email: "duplicate@example.com",
        password: "Password123!",
      });

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Second User",
        email: "duplicate@example.com",
        password: "Password456!",
      });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Email is already registered");
  });

  it("should register a user successfully and hash their password", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "Password123!",
      });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe("test@example.com");
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.token).toBeDefined();

    const savedUser = await prisma.user.findUnique({
      where: { email: "test@example.com" },
    });

    expect(savedUser).not.toBeNull();

    const passwordMatches = await bcrypt.compare(
      "Password123!",
      savedUser!.password
    );

    expect(passwordMatches).toBe(true);
  });

  it("should reject registration when required fields are missing", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Name, email and password are required"
    );
  });

  it("should reject an invalid email address", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "invalid-email",
        password: "Password123!",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Please provide a valid email address"
    );
  });

  it("should reject a password shorter than 8 characters", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "123",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Password must be at least 8 characters long"
    );
  });
});

describe("User Login", () => {
  it("should reject login when email or password is missing", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "test@example.com",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe(
      "Email and password are required"
    );
  });

  it("should reject login for an unregistered email", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "unknown@example.com",
        password: "Password123!",
      });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("should reject login with an incorrect password", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "Password123!",
      });

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "test@example.com",
        password: "WrongPassword123!",
      });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid email or password");
  });

  it("should successfully login with correct credentials", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: "test@example.com",
        password: "Password123!",
      });

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "test@example.com",
        password: "Password123!",
      });

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Login successful");
    expect(response.body.token).toBeDefined();
    expect(response.body.user.email).toBe("test@example.com");
  });
});

describe("JWT Authentication Middleware", () => {
  it("should reject access without an authentication token", async () => {
    const response = await request(app).get("/api/auth/protected");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication token is required");
  });

  it("should reject an invalid authentication token", async () => {
    const response = await request(app)
      .get("/api/auth/protected")
      .set("Authorization", "Bearer invalid-token");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid or expired token");
  });

  it("should allow access with a valid authentication token", async () => {
    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email: "test@example.com",
        password: await bcrypt.hash("Password123!", 10),
      },
    });

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: "1d" }
    );

    const response = await request(app)
      .get("/api/auth/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Authenticated successfully");
  });
});

describe("Admin Authorization", () => {
  it("should reject access for a normal user", async () => {
    const user = await prisma.user.create({
      data: {
        name: "Normal User",
        email: "user@example.com",
        password: await bcrypt.hash("Password123!", 10),
        role: "USER",
      },
    });

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: "1d" }
    );

    const response = await request(app)
      .get("/api/admin/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Admin access required");
  });

  it("should allow access for an admin user", async () => {
    const admin = await prisma.user.create({
      data: {
        name: "Admin User",
        email: "admin@example.com",
        password: await bcrypt.hash("AdminPassword123!", 10),
        role: "ADMIN",
      },
    });

    const token = jwt.sign(
      { userId: admin.id, role: admin.role },
      process.env.JWT_SECRET!,
      { expiresIn: "1d" }
    );

    const response = await request(app)
      .get("/api/admin/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Admin access granted");
  });
});
