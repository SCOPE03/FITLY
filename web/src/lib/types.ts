export type User = {
  id: string;
  email: string;
  name: string;
  created_at: string;
};

export type Profile = {
  user_id: string;
  preferred_styles: string[];
  favorite_colors: string[];
  avoided_colors: string[];
  preferred_fits: string[];
  preferred_occasions: string[];
  inspiration: string;
  city: string;
  updated_at: string;
};

export type AnalysisSource = "ai" | "local_cv" | "category_prior" | "manual";

export type ClothingItem = {
  id: string;
  user_id: string;
  name: string;
  category: string;
  color_name: string;
  color_hex: string;
  secondary_colors: string[];
  pattern: string;
  material: string;
  styles: string[];
  seasons: string[];
  warmth: number;
  formality: number;
  fit: string;
  notes: string;
  favorite: boolean;
  wear_count: number;
  last_worn_at: string | null;
  analysis_source: AnalysisSource;
  analysis_provider: string;
  ai_confidence: number | null;
  ai_meta: AiMeta;
  image_hash: string | null;
  has_image: boolean;
  created_at: string;
  updated_at: string;
};

export type AiMeta = {
  description?: string;
  matching_tips?: string;
  vision_name?: string;
  palette?: { hex: string; share: number }[];
};

export type ScorePart = {
  key: string;
  label: string;
  score: number;
  weight: number;
  explanation: string;
};

export type ScoreBreakdown = {
  total: number;
  parts: ScorePart[];
};

export type Outfit = {
  id: string;
  user_id: string;
  name: string;
  description: string;
  item_ids: string[];
  items: ClothingItem[];
  score: number;
  breakdown: ScoreBreakdown;
  explanation: string;
  style: string;
  occasion: string;
  season: string;
  weather: string;
  source: string;
  saved: boolean;
  created_at: string;
};

export type WeatherInfo = {
  location: string;
  latitude: number;
  longitude: number;
  temperature: number;
  feelsLike: number | null;
  precipitation: number;
  precipitationProbability: number;
  condition: string;
  code: number;
  isRain: boolean;
  season: string;
  daily?: { date: string; min: number; max: number; rainChance: number; condition: string }[];
  fetchedAt: string;
};

export type CommunityTargetType = "post" | "comment";

/** Public author label. It contains a shortened display name only — no id, email or family name. */
export type CommunityAuthor = {
  name: string;
  isMe: boolean;
};

export type CommunityPost = {
  id: string;
  caption: string;
  style: string;
  occasion: string;
  created_at: string;
  author: CommunityAuthor;
  items: ClothingItem[];
  like_count: number;
  liked: boolean;
  comment_count: number;
  mine: boolean;
};

export type CommunityComment = {
  id: string;
  post_id: string;
  body: string;
  created_at: string;
  author: CommunityAuthor;
  mine: boolean;
};

export type AiStatus = {
  provider: "gemini" | "none";
  configured: boolean;
  visionModel: string;
  chatModel: string;
  imageModel: string;
  emailConfigured: boolean;
  database: "sqlite-local";
  rustProcessor: boolean;
};
