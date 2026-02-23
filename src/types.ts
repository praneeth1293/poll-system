export interface User {
  id: number;
  username: string;
  role: 'admin' | 'user';
}

export interface Poll {
  id: number;
  question: string;
  status: 'active' | 'inactive';
  options?: PollOption[];
}

export interface PollOption {
  id: number;
  poll_id: number;
  text: string;
  vote_count?: number;
}

export interface Vote {
  id: number;
  poll_id: number;
  option_id: number;
  ip_address: string;
  timestamp: string;
}

export interface VoteHistory {
  id: number;
  poll_id: number;
  option_id: number;
  option_text: string;
  ip_address: string;
  timestamp: string;
  released_at: string | null;
  type: 'original' | 'new';
}

export interface PollResults {
  pollId: number;
  results: { [optionId: number]: number };
}
