export interface TripFormInput {
  destination: string;
  start_date: string;
  end_date: string;
  travelers: number;
  budget: string;
}

export function validateTripForm(input: TripFormInput): string | null {
  if (!input.destination.trim()) {
    return "Destination is required.";
  }
  if (!Number.isFinite(input.travelers) || input.travelers < 1 || input.travelers > 50) {
    return "Travelers must be between 1 and 50.";
  }
  if (input.start_date && input.end_date && input.end_date < input.start_date) {
    return "End date cannot be earlier than start date.";
  }
  if (input.budget.trim() && !/[\d]/.test(input.budget)) {
    return "Budget should include a numeric amount (e.g. $2500 or 2 lakhs).";
  }
  return null;
}

export function validateRegisterForm(input: {
  name: string;
  email: string;
  password: string;
}): string | null {
  if (!input.name.trim()) {
    return "Name is required.";
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email.trim())) {
    return "Please enter a valid email address.";
  }
  if (input.password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  return null;
}
