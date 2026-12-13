
type EventBody = Record<string, unknown>;

const isObject = (value: unknown): value is EventBody => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

const isValidFutureDate = (value: unknown): boolean => {
  if (typeof value !== "string" || !value.trim()) {
    return false;
  }

  const parsedDate = new Date(value);

  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.getTime() > Date.now()
  );
};

export const validateCreateEvent = (
  body: unknown
): string | null => {
  if (!isObject(body)) {
    return "Invalid event data";
  }

  const { code, name, description, venue, category, date, price, totalSeats } =
    body;

  if (!code || !name || !venue || !category || !date ||
      price === undefined || totalSeats === undefined) {
    return "All required event fields must be provided";
  }

  if (
    typeof code !== "string" ||
    !code.trim() ||
    code.trim().length > 50
  ) {
    return "Event code must be a valid string of at most 50 characters";
  }

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 150
  ) {
    return "Event name must be a valid string of at most 150 characters";
  }

  if (
    typeof venue !== "string" ||
    !venue.trim() ||
    venue.trim().length > 150
  ) {
    return "Venue must be a valid string of at most 150 characters";
  }

  if (
    typeof category !== "string" ||
    !category.trim() ||
    category.trim().length > 80
  ) {
    return "Category must be a valid string of at most 80 characters";
  }

  if (
    description !== undefined &&
    description !== null &&
    typeof description !== "string"
  ) {
    return "Description must be a string";
  }

  if (!isValidFutureDate(date)) {
    return "Event date must be a valid future date";
  }

  if (
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    return "Event price must be a valid non-negative number";
  }

  if (
    typeof totalSeats !== "number" ||
    !Number.isInteger(totalSeats) ||
    totalSeats < 1 ||
    totalSeats > 10000
  ) {
    return "Total seats must be an integer between 1 and 10000";
  }

  return null;
};

export const validateUpdateEvent = (
  body: unknown
): string | null => {
  if (!isObject(body)) {
    return "Invalid event data";
  }

  const allowedFields = [
    "code",
    "name",
    "description",
    "venue",
    "category",
    "date",
    "price",
  ];

  const suppliedFields = Object.keys(body);

  if (suppliedFields.length === 0) {
    return "At least one event field must be provided";
  }

  if (suppliedFields.some((field) => !allowedFields.includes(field))) {
    return "One or more event fields cannot be updated";
  }

  if (
    "code" in body &&
    (typeof body.code !== "string" ||
      !body.code.trim() ||
      body.code.trim().length > 50)
  ) {
    return "Event code must be a valid string of at most 50 characters";
  }

  if (
    "name" in body &&
    (typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 150)
  ) {
    return "Event name must be a valid string of at most 150 characters";
  }

  if (
    "venue" in body &&
    (typeof body.venue !== "string" ||
      !body.venue.trim() ||
      body.venue.trim().length > 150)
  ) {
    return "Venue must be a valid string of at most 150 characters";
  }

  if (
    "category" in body &&
    (typeof body.category !== "string" ||
      !body.category.trim() ||
      body.category.trim().length > 80)
  ) {
    return "Category must be a valid string of at most 80 characters";
  }

  if (
    "description" in body &&
    body.description !== null &&
    typeof body.description !== "string"
  ) {
    return "Description must be a string";
  }

  if ("date" in body && !isValidFutureDate(body.date)) {
    return "Event date must be a valid future date";
  }

  if (
    "price" in body &&
    (typeof body.price !== "number" ||
      !Number.isFinite(body.price) ||
      body.price < 0)
  ) {
    return "Event price must be a valid non-negative number";
  }

  return null;
};

export const validateSeatNumbers = (
  body: unknown
): string | null => {
  if (!isObject(body) || !Array.isArray(body.seatNumbers)) {
    return "Seat numbers must be provided as an array";
  }

  const seatNumbers = body.seatNumbers;

  if (seatNumbers.length === 0) {
    return "At least one seat number must be provided";
  }

  if (seatNumbers.length > 10000) {
    return "Cannot add more than 10000 seats at once";
  }

  if (
    seatNumbers.some(
      (seat) =>
        typeof seat !== "string" ||
        !seat.trim() ||
        seat.trim().length > 30
    )
  ) {
    return "Every seat number must be a non-empty string of at most 30 characters";
  }

  const normalized = seatNumbers.map((seat) =>
    (seat as string).trim().toUpperCase()
  );

  if (new Set(normalized).size !== normalized.length) {
    return "Duplicate seat numbers are not allowed";
  }

  return null;
};
