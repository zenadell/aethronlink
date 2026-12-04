export type SupportedAspectRatio =
  | "1:1"
  | "2:3"
  | "3:2"
  | "3:4"
  | "4:3"
  | "4:5"
  | "5:4"
  | "9:16"
  | "16:9";

export type SlotRole =
  | "brand_name"
  | "headline"
  | "subheadline"
  | "badge"
  | "offer_body"
  | "date_time"
  | "cta"
  | "contact_footer"
  | "custom";

export type TextCasing =
  | "UPPERCASE"
  | "Title Case"
  | "Sentence case"
  | "lowercase"
  | "preserve";

export interface TemplateTextSlot {
  slotId: string;
  role: SlotRole;
  label: string;
  originalText: string;
  positionZone: string;
  typographyStyle: string;
  casing: TextCasing;
  maxCharacters: number;
  required: boolean;
}

export interface TemplateBlueprint {
  category: string;
  originalTheme: string;
  aspectRatio: SupportedAspectRatio;
  width: number;
  height: number;
  dominantPalette: string[];
  visualStyleSummary: string;
  textSlots: TemplateTextSlot[];
  immutableElements: string[];
  graphicMotifNotes: string;
}

export interface PosterTemplate {
  id: string;
  title: string;
  designerCredit: string;
  sourcePlatform: "Canva" | "Pinterest" | "Behance" | "Custom Designer";
  imageUrl: string;
  mimeType: string;
  createdAt: string;
  blueprint: TemplateBlueprint;
  embedding?: number[];
}

export interface LearnedBrandProfile {
  websiteUrl: string;
  displayDomain: string;
  companyName: string;
  industry: string;
  tagline: string;
  summary: string;
  keyOfferings: string[];
  valueProposition: string;
  contactInfo: string;
  toneOfVoice: string;
  brandColors: string[];
  logoUrl?: string;
  learnedAt: string;
}

export type ImageExecutorModelId =
  | "gemini-3.1-flash-lite-image"
  | "gpt-image-2.6-sunburst"
  | "gpt-image-2.6-flare";

export type ImageModelSelection = ImageExecutorModelId | "auto-smart";

export interface TokenUsageBreakdown {
  textInputTokens: number;
  imageInputTokens: number;
  imageOutputTokens: number;
  totalTokens: number;
  estimated: boolean;
}

export interface CostBreakdown {
  imageModelCostUsd: number;
  orchestratorCostUsd: number;
  totalCostUsd: number;
  currency: "USD";
}

export interface ModelRunMetric {
  id: string;
  generationId: string;
  version: number;
  runType: "INITIAL_GENERATION" | "PIXEL_LOCKED_REVISION" | "GLOBAL_REVISION";
  imageModel: ImageExecutorModelId;
  templateTitle: string;
  instructionSummary: string;
  outputImageUrl: string;
  latencyMs: number;
  imageLatencyMs: number;
  attemptsUsed: number;
  firstTryPass: boolean;
  qaPassed: boolean;
  overallScore: number;
  textAccuracyScore: number;
  layoutPreservationScore: number;
  requestedChangeApplied?: boolean;
  zeroUnintendedDrift?: boolean;
  seamlessBlend?: boolean;
  lockedPixelsPercent?: number;
  humanWinner?: boolean;
  usage: TokenUsageBreakdown;
  cost: CostBreakdown;
  createdAt: string;
}

export interface ModelAggregateSummary {
  imageModel: ImageExecutorModelId;
  displayName: string;
  provider: "Google" | "OpenAI";
  totalRuns: number;
  initialRuns: number;
  revisionRuns: number;
  humanWins: number;
  totalCostUsd: number;
  totalImageOnlyCostUsd: number;
  avgCostPerRunUsd: number;
  avgImageOnlyCostUsd: number;
  projectedCostPer1000Usd: number;
  avgLatencyMs: number;
  avgImageLatencyMs: number;
  avgAttemptsUsed: number;
  firstTryPassRate: number;
  overallPassRate: number;
  avgOverallScore: number;
  avgTextAccuracyScore: number;
  avgLayoutPreservationScore: number;
  repeatedEditZeroDriftRate: number | null;
  repeatedEditAppliedRate: number | null;
}

export interface UserPosterRequest {
  websiteUrl?: string;
  brandProfile?: LearnedBrandProfile;
  prompt: string;
  imageModel?: ImageModelSelection;
  imageSize?: "1K" | "2K";
  enableVisualQA?: boolean;
  maxAutoRetries?: number;
  adaptCentralMotif?: boolean;
  /** Optional real product/screen reference image (base64 + mimeType) */
  referenceAssetBase64?: string;
  referenceAssetMimeType?: string;
  referenceAssetLabel?: string;
  /** Extra rule given word-for-word to the image model too (not only to the planner). */
  painterRule?: string;
  /** Optional real brand logo overlay (base64 + mimeType) */
  brandLogoBase64?: string;
  brandLogoMimeType?: string;
  /** Optional auto-generated scannable QR code badge linking to website */
  includeQrBadge?: boolean;
  /**
   * Knotfy: finishes each painted attempt with our own code before it is checked (puts kept elements
   * back from the original, draws the real page into screens). Not saved with the record.
   */
  finishImage?: (painted: Buffer) => Promise<Buffer>;
}

export interface PlannedSlotEdit {
  slotId: string;
  role: SlotRole;
  label: string;
  positionZone: string;
  originalText: string;
  newText: string;
  action: "REPLACE" | "KEEP" | "REMOVE";
  typographyStyle: string;
  charCount: number;
  maxCharacters: number;
  withinBudget: boolean;
  surgicalInstruction: string;
}

export interface AddedPosterElement {
  id: string;
  text: string;
  placementZone: string;
  styleInstruction: string;
}

export interface VisualOverrideRule {
  id: string;
  targetRegion: string;
  description: string;
}

export interface PixelLockTargetRegion {
  label: string;
  /** Normalized [ymin, xmin, ymax, xmax] coordinates on a 0..1000 scale */
  box_2d: [number, number, number, number];
  maskShape: "rounded_rect" | "ellipse";
  paddingPercent: number;
  editInstruction: string;
}

export interface ExcludeProtectionRegion {
  label: string;
  /** Normalized [ymin, xmin, ymax, xmax] coordinates on a 0..1000 scale to KEEP 100% LOCKED ON TOP */
  box_2d: [number, number, number, number];
  shape?: "rounded_rect" | "ellipse";
}

export interface ArenaCandidateResult {
  imageModel: ImageExecutorModelId;
  status: "completed" | "failed";
  error?: string;
  record?: PosterGenerationRecord;
  metric?: ModelRunMetric;
}

export interface CampaignPackAsset {
  formatKey: "feed_4_5" | "story_9_16" | "square_1_1" | "banner_16_9";
  label: string;
  aspectRatio: SupportedAspectRatio;
  imageUrl: string;
  costUsd: number;
  latencyMs: number;
  error?: string;
}

export interface PosterEditPlan {
  templateId: string;
  plannerModel: string;
  executorModel: ImageExecutorModelId;
  campaignSummary: string;
  slotEdits: PlannedSlotEdit[];
  addedElements?: AddedPosterElement[];
  visualOverrides?: VisualOverrideRule[];
  immutableLocks: string[];
  motifAdaptationDirective: string;
  compiledExecutorPrompt: string;
  createdAt: string;
}

export interface QASlotVerification {
  slotId: string;
  expectedText: string;
  observedText: string;
  accurate: boolean;
  issue?: string;
}

export interface QAVerificationReport {
  verifierModel: string;
  passed: boolean;
  overallScore: number;
  textAccuracyScore: number;
  layoutPreservationScore: number;
  requestedChangeApplied?: boolean;
  zeroUnintendedDrift?: boolean;
  seamlessBlend?: boolean;
  slotChecks: QASlotVerification[];
  detectedIssues: string[];
  correctionDirective: string;
}

export interface GenerationAttempt {
  attemptNumber: number;
  imageUrl: string;
  compiledPrompt: string;
  qaReport?: QAVerificationReport;
}

export interface RevisionLogEntry {
  version: number;
  imageModel?: ImageExecutorModelId;
  instruction: string;
  summaryOfDiff: string;
  editScope?: "PIXEL_LOCKED_LOCAL" | "GLOBAL";
  lockedPixelsPercent?: number;
  targetRegions?: PixelLockTargetRegion[];
  excludeRegions?: ExcludeProtectionRegion[];
  alignmentShiftPx?: { dx: number; dy: number };
  escalatedFromModel?: ImageExecutorModelId;
  changedSlotIds: string[];
  addedElementIds: string[];
  addedVisualOverrideIds: string[];
  imageUrl: string;
  planSnapshot: PosterEditPlan;
  qaReport?: QAVerificationReport;
  attemptsUsed: number;
  latencyMs?: number;
  usage?: TokenUsageBreakdown;
  cost?: CostBreakdown;
  createdAt: string;
}

export interface PosterGenerationRecord {
  id: string;
  templateId: string;
  templateTitle: string;
  masterTemplateUrl: string;
  outputImageUrl: string;
  imageModel?: ImageExecutorModelId;
  request: UserPosterRequest;
  brandProfile?: LearnedBrandProfile;
  plan: PosterEditPlan;
  qaReport?: QAVerificationReport;
  attemptsUsed: number;
  attemptHistory: GenerationAttempt[];
  latencyMs?: number;
  usage?: TokenUsageBreakdown;
  cost?: CostBreakdown;
  currentVersion?: number;
  revisions?: RevisionLogEntry[];
  createdAt: string;
}
