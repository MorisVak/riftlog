/**
 * @riftlog/core
 *
 * Shared domain model, schemas, and pure utilities used by all Riftlog apps.
 * No platform-specific code, no UI, no I/O.
 */

export const RIFTLOG_CORE_VERSION = '0.0.0';

export type {
  CardRef,
  DeckList,
  DeckImportSource,
  DeckSnapshot,
} from './types/deck';

export {
  parseDeckText,
  type DeckDiagnostic,
  type DeckDiagnosticCode,
  type ParsedDeck,
} from './decks/parseText';
export { formatDeckText } from './decks/formatText';
export {
  deckCardKey,
  diffDeckLists,
  type DeckCardChange,
  type DeckSectionDiff,
} from './decks/diff';
export { printingsKey, withPrintingsFrom } from './decks/printings';
export { isCardArray, isDeckList } from './decks/validate';
export {
  DeckCodeError,
  decodeDeckCode,
  deckCodeCanCarry,
  deckCodeSetId,
  encodeDeckCode,
  looksLikeDeckCode,
  type DecodedDeck,
  type DeckCodeCard,
} from './decks/deckCode';
export { deckCodeFromList, deckListFromCode, resortUnsorted } from './catalog/deckFromCode';
export {
  baseCardName,
  cleanCardText,
  normalizeCardName,
  splitCardName,
  unescapeHtml,
} from './catalog/names';
export { pickBasePrinting, type BasePrintingCandidate } from './catalog/basePrinting';
export {
  NO_LEGEND_ART,
  isStandardPrinting,
  legendArtOptions,
  legendArtPrinting,
  parseLegendArt,
  type LegendArt,
} from './catalog/legendArt';
export { SMALL_CARD_IMAGE_PX, cardImagePath, smallCardImagePath } from './catalog/imagePaths';
export {
  buildCatalogIndex,
  cardIssue,
  checkDeckList,
  fitsSection,
  matchCard,
  type CardIssue,
  type CardMatch,
  type Catalog,
  type CatalogBan,
  type CatalogCard,
  type CatalogIndex,
  type CatalogPrinting,
  type CatalogSet,
  type DeckCheck,
  type ListSection,
} from './catalog/match';
export {
  ENERGY_TOP,
  MAX_COPIES,
  MAX_SIDEBOARD,
  MAX_SIGNATURES,
  NO_CARD_FILTER,
  addCard,
  artByCard,
  artOptions,
  buildCandidates,
  groupBySet,
  mainRoom,
  signaturesFull,
  cardOf,
  domainsOf,
  championCandidates,
  changeRune,
  chooseChampion,
  chooseLegend,
  countsById,
  copiesById,
  deckBuildIssues,
  deckStats,
  dropOffLegend,
  fitsLegend,
  filterCards,
  canMoveTo,
  cardsIn,
  keepBench,
  moveCard,
  splitBench,
  refTo,
  removeCard,
  roomFor,
  runesLikePower,
  sameDeck,
  setCardArt,
  sortByCost,
  type ArtOption,
  type BuildSection,
  type MovePlace,
  type CardFilter,
  type CurveColumn,
  type DeckBuildIssue,
  type DeckStats,
  type SetGroup,
} from './catalog/build';
export { bannedCardNames, isBannedMatch, isDeckIllegal } from './catalog/legality';
export {
  NEEKO_LEGENDS,
  NEEKO_NAME_KEY,
  legendRuleIssue,
  playsNeeko,
  type LegendRuleIssue,
} from './decks/neeko';
export {
  PRINTING_CODE,
  collectorNumber,
  formatPrintingCode,
  parsePrintingCode,
  type PrintingCodeParts,
} from './catalog/printingCode';
export {
  DECK_TARGETS,
  emptyDeckList,
  sectionTotals,
  type DeckSection,
  type SectionTotals,
} from './decks/sections';
export {
  DOMAINS,
  deckDomains,
  domainFromRuneName,
  type Domain,
  type DomainCount,
} from './decks/domains';
export type {
  PlayerId,
  Player,
  Game,
  Match,
  PointEvent,
  ScoringAction,
  ScoringMode,
} from './types/match';
export { SCORING_MODES, parseScoringMode } from './types/match';
export {
  hasScoringActions,
  isPointEvent,
  netPoints,
  pointShare,
  scoreSeries,
  toPointEvents,
  type ScoreStep,
} from './matches/timeline';
export {
  PLAN_DOMAINS_MAX,
  PLAN_NAME_MAX,
  fitPlan,
  isEmptyPlan,
  planCards,
  planCount,
  planIssues,
  plansFor,
  shownPlans,
  splitPlan,
  stepPlan,
  swapOf,
  type PlanIssue,
  type PlanSide,
  type PlanSwap,
  type PlanTurn,
  type SideboardPlan,
} from './decks/sideboardPlan';
export { NOTE_MAX, normalizeNote } from './matches/notes';
export {
  EXTRA_TURNS,
  TIME_CALL_LEAD,
  timeCall,
  timeCallWinner,
  type TimeCall,
} from './matches/timeCall';
export {
  NO_RATING_ASKS,
  parseRatingAsks,
  RATING_MIN_MATCHES,
  ratingDue,
  type RatingAsks,
} from './matches/rating';
export {
  ROOM_CODE_LENGTH,
  cleanRoomCode,
  formatRoomCode,
  isRoomCode,
  roomCodeFromScan,
  roomLink,
} from './matches/room';
export type { Profile } from './types/profile';

export {
  HANDLE_PATTERN,
  HANDLE_MIN,
  HANDLE_MAX,
  HANDLE_RULE_TEXT,
  DISPLAY_NAME_MAX,
  isValidHandleFormat,
  slugifyHandle,
  handleVariants,
  handleSuggestionSource,
} from './handles';

// Generated Supabase schema types (pure types, no runtime/IO). Regenerate with
// `pnpm db:types`. See packages/core/src/db/database.types.ts.
export type { Database } from './db/database.types';
