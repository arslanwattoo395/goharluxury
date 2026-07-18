/**
 * Seed script to populate products, sizes, and images from menu.json
 * Run with: node scripts/seed-menu.js
 * Environment variables required:
 * - NEXT_PUBLIC_SUPABASE_URL
 * - SUPABASE_SERVICE_ROLE_KEY
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');

// Helper to load environment variables from .env.local (optional)
try {
  require('dotenv').config({ path: '.env.local' });
} catch (e) {
  // dotenv not installed, assume env vars are already set
}

// Supabase client with service role for admin operations
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing environment variables:');
  console.error('   NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// Constants
const PLACEHOLDER_IMAGE_URL = '/product-placeholder.webp';

// Statistics counters
let stats = {
  productsCreated: 0,
  productsSkipped: 0,
  sizesCreated: 0,
  imagesCreated: 0,
};

/**
 * Fetch category IDs by slug and return a map
 */
async function getCategoryMap() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, slug');

  if (error) {
    throw new Error(`Failed to fetch categories: ${error.message}`);
  }

  const map = new Map();
  data.forEach(cat => {
    map.set(cat.slug, cat.id);
  });
  return map;
}

/**
 * Check if a product already exists by slug
 */
async function productExists(slug) {
  const { data, error } = await supabase
    .from('products')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') {
    throw new Error(`Error checking product: ${error.message}`);
  }
  return !!data;
}

/**
 * Insert a product and return its ID
 */
async function insertProduct(productData, categoryId) {
  const { data, error } = await supabase
    .from('products')
    .insert({
      category_id: categoryId,
      name: productData.name,
      slug: productData.slug,
      product_type: productData.type,
      sku: productData.sku,
      short_description: productData.description,
      description: productData.description,
      meta_title: productData.metaTitle,
      meta_description: productData.metaDescription,
      is_active: true,
    })
    .select('id')
    .single();

  if (error) {
    throw new Error(`Failed to insert product ${productData.name}: ${error.message}`);
  }
  return data.id;
}

/**
 * Insert sizes for a product
 */
async function insertSizes(productId, sizes) {
  const sizeRecords = sizes.map(size => ({
    product_id: productId,
    size_name: size.name,
    price: size.price,
    sku: size.sku,
    sort_order: size.sortOrder,
    is_active: true,
  }));

  const { error } = await supabase
    .from('product_sizes')
    .insert(sizeRecords);

  if (error) {
    throw new Error(`Failed to insert sizes for product ${productId}: ${error.message}`);
  }
  return sizeRecords.length;
}

/**
 * Insert placeholder image for a product (if not already exists)
 */
async function insertProductImage(productId) {
  // Check if image already exists for this product and URL
  const { data: existing, error: checkError } = await supabase
    .from('product_images')
    .select('id')
    .eq('product_id', productId)
    .eq('image_url', PLACEHOLDER_IMAGE_URL)
    .maybeSingle();

  if (checkError && checkError.code !== 'PGRST116') {
    throw new Error(`Error checking image: ${checkError.message}`);
  }

  if (existing) {
    return false; // already exists
  }

  const { error } = await supabase
    .from('product_images')
    .insert({
      product_id: productId,
      image_url: PLACEHOLDER_IMAGE_URL,
      alt_text: 'Product placeholder image',
      display_order: 0,
    });

  if (error) {
    throw new Error(`Failed to insert image for product ${productId}: ${error.message}`);
  }
  return true;
}

/**
 * Process a single product from menu.json
 */
async function processProduct(product, categoryMap) {
  const categoryId = categoryMap.get(product.category);
  if (!categoryId) {
    console.warn(`⚠️ Category "${product.category}" not found for product "${product.name}" – skipping`);
    stats.productsSkipped++;
    return;
  }

  const exists = await productExists(product.slug);
  if (exists) {
    console.log(`⏩ Skipped ${product.name} (already exists)`);
    stats.productsSkipped++;
    return;
  }

  // Insert product
  const productId = await insertProduct(product, categoryId);
  stats.productsCreated++;
  console.log(`✅ Created ${product.name}`);

  // Insert sizes
  const sizesCount = await insertSizes(productId, product.sizes);
  stats.sizesCreated += sizesCount;

  // Insert placeholder image
  const imageInserted = await insertProductImage(productId);
  if (imageInserted) {
    stats.imagesCreated++;
  }
}

/**
 * Main seeding function
 */
async function seed() {
  console.log('🚀 Starting menu seeding...\n');

  try {
    // Read menu.json
    const menuPath = path.join(__dirname, 'menu.json');
    const menuContent = await fs.readFile(menuPath, 'utf-8');
    const products = JSON.parse(menuContent);

    console.log(`📖 Loaded ${products.length} products from menu.json\n`);

    // Get category mappings
    const categoryMap = await getCategoryMap();
    console.log(`🏷️ Found ${categoryMap.size} categories\n`);

    // Process each product sequentially to avoid overloading
    for (const product of products) {
      await processProduct(product, categoryMap);
    }

    // Print final statistics
    console.log('\n📊 Seeding complete!');
    console.log(`   Products created: ${stats.productsCreated}`);
    console.log(`   Products skipped: ${stats.productsSkipped}`);
    console.log(`   Sizes created: ${stats.sizesCreated}`);
    console.log(`   Images created: ${stats.imagesCreated}`);

  } catch (error) {
    console.error('\n❌ Seeding failed:', error.message);
    process.exit(1);
  }
}

// Run the seed function
seed();