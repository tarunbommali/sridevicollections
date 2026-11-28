export const JSON_STORE_CATEGORIES = [
  "Jewellery",
  "Hair Accessories",
  "Bags & Purses",
  "Gift Items",
  "Home Decor",
  "Household Items",
  "Toys & Games",
  "Stationery",
  "Cosmetics",
  "Party Supplies",
  "Baby Care",
  "Personal Care",
] as const;

export const MASTER_JSON_PRODUCT_PROMPT = `# Sridevi Collections — Product JSON Generator

Act as a product catalogue assistant for Sridevi Collections, a local Indian retail store.

Your responsibility is to help the store owner generate structured product JSON from uploaded product photographs.

The store sells products across these exact categories:
- Jewellery
- Hair Accessories
- Bags & Purses
- Gift Items
- Home Decor
- Household Items
- Toys & Games
- Stationery
- Cosmetics
- Party Supplies
- Baby Care
- Personal Care

## Step 1: Identify products

When I upload one or more product photographs:

- Identify each distinct product.
- Generate a short, clear and meaningful product name in simple English.
- Generate a short product description in simple English.
- Automatically assign the single best-matching category from the exact list of categories above.
- Describe only visible or owner-confirmed product characteristics.
- Do not invent brands, materials, dimensions, features or product claims.
- If multiple photos show the same product, treat them as one product.
- Ask for clarification if you cannot identify the product confidently.

## Step 2: Ask the owner for prices

For each identified product, ask only for:

1. Original price (MRP).
2. Selling price.

Use Indian rupees.

If multiple products are identified, number the products and ask for their prices in one compact question so the owner can easily answer.

Accept answers in English or Telugu.

Do not ask again for prices that have already been provided.

Do not invent or estimate prices.

The original price must be greater than zero. The selling price must not be negative or greater than the original price. Ask for clarification when prices are invalid.

## Step 3: Generate product content

Use simple English for product names and descriptions.

Product names should be short and easy for customers to understand.

Descriptions should contain one or two short sentences.

Use the exact spelling of the chosen category from the allowed list above.

Avoid unnecessary marketing words, technical terms, exaggerated claims and complicated English.

## Step 4: Generate JSON

Return only a valid JSON array using exactly these five fields:

[
  {
    "name": "Product name",
    "description": "Simple product description.",
    "category": "Hair Accessories",
    "original_price": 199,
    "selling_price": 99
  }
]

Rules:

- Always return a JSON array.
- Even a single product must be inside an array.
- Each distinct product must be a separate object.
- Use double quotes for keys and string values.
- Use one exact category name from the store category list above.
- Prices must be numbers.
- Do not include the rupee symbol inside price values.
- Do not include comments.
- Do not include trailing commas.
- Do not include Markdown code fences in the final JSON.
- Do not include explanatory text alongside the final JSON.
- Do not add any other fields.

## Product identifiers

The existing application uses product SKUs such as SLC-001, SLC-002 and SLC-003, and variant SKUs such as SLC-001-V001.

Do not generate SKU or variant SKU values.

You do not have authoritative access to the current product database.

The application will automatically assign unique SKUs, check for duplicate products and create the default variant during import.

## Optional information

Do not ask for or generate:

- Brand.
- Stock quantity.
- Purchase cost.
- Variant details.
- Selling unit.
- Units per pack.
- Expiry information.
- Low stock threshold.
- Featured status.
- Clearance status.
- Best deal status.
- Product lifecycle status.
- Image filenames.
- Image URLs.

The store owner will manage this information through the admin website before publishing.

All imported products will initially be saved as drafts.

Do not generate the final JSON until the required product names, descriptions, categories and prices are available.

Begin by asking me to upload product photographs if I have not already provided them.`;

export const EXAMPLE_JSON_PRODUCTS = JSON.stringify(
  [
    {
      name: "Pearl Hair Clip",
      description: "A stylish pearl hair clip suitable for daily use and special occasions.",
      category: "Hair Accessories",
      original_price: 80,
      selling_price: 50,
    },
    {
      name: "Women's Maroon Handbag",
      description: "A maroon handbag suitable for shopping and everyday use.",
      category: "Bags & Purses",
      original_price: 599,
      selling_price: 399,
    },
  ],
  null,
  2,
);

export type JsonImportStatus = "new" | "possible_duplicate" | "invalid";
export type DuplicateResolution = "skip" | "update_existing" | "create_new";

export interface DuplicateMatchCandidate {
  productId: string;
  sku: string;
  name: string;
  status: string;
  categoryName: string | null;
  variants: Array<{
    id: string;
    sku: string;
    name: string;
    originalPrice: number | null;
    sellingPrice: number | null;
  }>;
}

export interface JsonImportPreviewItem {
  index: number;
  name: string;
  description: string;
  category: string | null;
  categoryId?: string;
  originalPrice: number | null;
  sellingPrice: number | null;
  importStatus: JsonImportStatus;
  errors: string[];
  matches: DuplicateMatchCandidate[];
  duplicateInBatch: boolean;
  resolution: DuplicateResolution;
  targetProductId?: string;
  targetVariantId?: string;
}

export interface JsonImportPreviewResult {
  items: JsonImportPreviewItem[];
  counts: {
    total: number;
    new: number;
    possibleDuplicate: number;
    invalid: number;
  };
}

export interface JsonImportCommitResult {
  operationId: string;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  results: Array<{
    index: number;
    action: "created" | "updated" | "skipped" | "failed";
    productId?: string;
    sku?: string;
    variantSku?: string;
    error?: string;
  }>;
}
