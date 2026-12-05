// Build brief section 4. Keep this as the single source of truth for
// categories; CardRewardRate, Transaction.category and the which-card
// recommender all reference it.

export const CATEGORIES = [
  { id: "travel", label: "Travel" },
  { id: "dining", label: "Dining" },
  { id: "entertainment", label: "Entertainment" },
  { id: "online", label: "Online shopping" },
  { id: "offline", label: "Offline shopping" },
  { id: "upi", label: "UPI payments" },
  { id: "groceries", label: "Groceries" },
  { id: "fuel", label: "Petrol / fuel" },
  { id: "utilities", label: "Utility bills" },
  { id: "healthcare", label: "Healthcare" },
  { id: "insurance", label: "Insurance" },
  { id: "rent", label: "Rent and education" },
  { id: "gold", label: "Gold and jewellery" },
  { id: "intl", label: "International" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

// Keyword seed list for statement auto-categorization (Phase 2, step 1).
// Starting point only — expand as real statements surface more merchants.
export const CATEGORY_KEYWORDS: Record<CategoryId, RegExp> = {
  entertainment: /bookmyshow|district|pvr|inox|netflix|spotify|hotstar/i,
  dining: /swiggy|zomato|restaurant|cafe|dineout/i,
  groceries: /bigbasket|blinkit|zepto|dmart|grocer/i,
  fuel: /petrol|fuel|indian ?oil|hpcl|bpcl|shell/i,
  travel: /makemytrip|irctc|indigo|airline|uber|hotel|airport/i,
  healthcare: /pharm|apollo|hospital|clinic|1mg/i,
  utilities: /electric|bescom|broadband|airtel|jio|gas bill|water/i,
  insurance: /insurance|\blic\b/i,
  rent: /rent|school|tuition|college/i,
  upi: /upi/i,
  online: /amazon|flipkart|myntra|nykaa/i,
  gold: /gold|tanishq|jewel|malabar|kalyan|joyalukkas/i,
  offline: /.*/, // fallback category; keep last if iterating in order
  intl: /.*/, // usually inferred from currency/country field, not merchant text
};
