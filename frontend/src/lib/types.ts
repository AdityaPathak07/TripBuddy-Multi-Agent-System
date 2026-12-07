export interface UserPublic {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserPublic;
}

export interface ItineraryItem {
  id: string;
  day_number: number;
  day_title: string;
  title: string;
  description: string;
  category: string;
  completed: boolean;
  order_index: number;
}

export interface AgentResultPayload {
  thread_id?: string;
  answer?: string;
  requires_approval?: boolean;
  approval_request?: string;
  flight_results?: string;
  hotel_results?: string;
  weather_results?: string;
  budget_results?: string;
  itinerary?: string;
  selected_agents?: string[];
  trip_constraints?: Record<string, unknown>;
  supervisor_reasoning?: string;
  guardrail_allowed?: boolean;
  guardrail_reason?: string;
  approved?: boolean;
  human_feedback?: string;
  llm_calls?: number;
}

export interface TripSummary {
  id: string;
  user_id: string;
  title: string;
  destination: string;
  origin: string;
  start_date: string;
  end_date: string;
  travelers: number;
  budget: string;
  status: string;
  requires_approval: boolean;
  item_count: number;
  completed_count: number;
  created_at: string;
  updated_at: string;
}

export interface TripDetail {
  id: string;
  user_id: string;
  title: string;
  destination: string;
  origin: string;
  start_date: string;
  end_date: string;
  travelers: number;
  budget: string;
  preferences: string;
  input_prompt: string;
  thread_id: string | null;
  status: string;
  requires_approval: boolean;
  result_json: AgentResultPayload;
  itinerary_items: ItineraryItem[];
  created_at: string;
  updated_at: string;
}

export interface TripCreatePayload {
  title?: string;
  destination: string;
  origin: string;
  start_date: string;
  end_date: string;
  travelers: number;
  budget: string;
  preferences: string;
}

export interface TripUpdatePayload {
  title?: string;
  destination?: string;
  origin?: string;
  start_date?: string;
  end_date?: string;
  travelers?: number;
  budget?: string;
  preferences?: string;
  itinerary_items?: ItineraryItem[];
}
