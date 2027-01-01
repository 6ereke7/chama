import { closeDatabaseConnection } from '../services/database.ts'
import { seedProducts as saveProducts, type ProductSeed } from '../services/productSeed.ts'

type SeedImage = {
  filename: string
  colour: string
}

type SeedProduct = {
  name: string
  slug: string
  shoe: string
  upper: string
  sole: string
  priceEtb: number
  images: [SeedImage, SeedImage]
}

const seedProducts: SeedProduct[] = [
  {
    name: 'Entoto',
    slug: 'entoto',
    shoe: 'low-top sneaker',
    upper: 'terracotta leather',
    sole: 'cream',
    priceEtb: 3_200,
    images: [
      { filename: 'seed-entoto-lowtop-terracotta.jpeg', colour: 'Terracotta' },
      { filename: 'seed-entoto-lowtop-darkbrown.jpeg', colour: 'Dark brown' },
    ],
  },
  {
    name: 'Bole',
    slug: 'bole',
    shoe: 'high-top sneaker',
    upper: 'cream canvas',
    sole: 'gum rubber',
    priceEtb: 3_500,
    images: [
      { filename: 'seed-bole-hightop-cream.jpeg', colour: 'Cream' },
      { filename: 'seed-bole-hightop-charcoal.jpeg', colour: 'Charcoal' },
    ],
  },
  {
    name: 'Simien',
    slug: 'simien',
    shoe: 'hiking boot',
    upper: 'dark brown leather',
    sole: 'black lug',
    priceEtb: 5_400,
    images: [
      { filename: 'seed-simien-hiking-darkbrown.jpeg', colour: 'Dark brown' },
      { filename: 'seed-simien-hiking-olive.jpeg', colour: 'Olive' },
    ],
  },
  {
    name: 'Langano',
    slug: 'langano',
    shoe: 'slip-on canvas shoe',
    upper: 'sand canvas',
    sole: 'white',
    priceEtb: 2_200,
    images: [
      { filename: 'seed-langano-slipon-white.jpeg', colour: 'Sand' },
      { filename: 'seed-langano-slipon-navy.jpeg', colour: 'Navy' },
    ],
  },
  {
    name: 'Sheger',
    slug: 'sheger',
    shoe: 'running shoe',
    upper: 'charcoal knit mesh',
    sole: 'white foam',
    priceEtb: 3_900,
    images: [
      { filename: 'seed-sheger-running-charcoal.jpeg', colour: 'Charcoal' },
      { filename: 'seed-sheger-running-terracotta.jpeg', colour: 'Terracotta' },
    ],
  },
  {
    name: 'Lalibela',
    slug: 'lalibela',
    shoe: 'Chelsea boot',
    upper: 'tan suede',
    sole: 'dark brown',
    priceEtb: 4_800,
    images: [
      { filename: 'seed-lalibela-chelseaboot-tan.jpeg', colour: 'Tan' },
      { filename: 'seed-lalibela-chelseaboot-black.jpeg', colour: 'Black' },
    ],
  },
  {
    name: 'Harar',
    slug: 'harar',
    shoe: 'loafer',
    upper: 'burgundy leather',
    sole: 'black',
    priceEtb: 4_100,
    images: [
      { filename: 'seed-harar-loaf-burgundy.jpeg', colour: 'Burgundy' },
      { filename: 'seed-harar-loaf-tan.jpeg', colour: 'Tan' },
    ],
  },
  {
    name: 'Hawassa',
    slug: 'hawassa',
    shoe: 'strap sandal',
    upper: 'brown leather',
    sole: 'tan cork',
    priceEtb: 1_900,
    images: [
      { filename: 'seed-hawassa-sandal-brown.jpeg', colour: 'Brown' },
      { filename: 'seed-hawassa-sandal-black.jpeg', colour: 'Black' },
    ],
  },
]

const sizes = Array.from({ length: 10 }, (_, index) => index + 36)
const initialStockPerSize = 2
const imageDirectory = new URL('../../uploads/products/', import.meta.url)

async function ensureSeedImagesExist() {
  const missing = seedProducts.flatMap((product) => product.images)
    .map((image) => image.filename)
  const available = await Promise.all(missing.map(async (filename) => ({
    filename,
    exists: await Bun.file(new URL(filename, imageDirectory)).exists(),
  })))
  const missingFiles = available.filter((file) => !file.exists).map((file) => file.filename)

  if (missingFiles.length > 0) {
    throw new Error(`Missing seed product image(s): ${missingFiles.join(', ')}`)
  }
}

async function seed() {
  await ensureSeedImagesExist()

  const products: ProductSeed[] = seedProducts.map((product) => ({
    name: product.name,
    slug: product.slug,
    description: `${capitalize(product.shoe)} with ${product.upper} upper and ${product.sole} sole.`,
    priceSantim: product.priceEtb * 100,
    category: categoryFor(product.shoe),
    images: product.images.map((image, position) => ({
      url: `/api/uploads/products/${image.filename}`,
      alt: `${product.name} ${product.shoe} in ${image.colour}`,
      colour: image.colour,
      position,
    })),
    variants: product.images.flatMap((image) => sizes.map((size) => ({
      size,
      colour: image.colour,
      stock: initialStockPerSize,
    }))),
  }))
  await saveProducts(products)

  const variantCount = products.reduce((count, product) => count + product.variants.length, 0)
  console.info(
    `Seeded ${seedProducts.length} products, ${seedProducts.length * 2} product images, and ${variantCount} size variants.`,
  )
}

function categoryFor(shoe: string) {
  if (shoe.includes('boot')) return 'boots'
  if (shoe.includes('sandal') || shoe.includes('loafer')) return 'sandals'
  return 'sneakers'
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

try {
  await seed()
} finally {
  await closeDatabaseConnection()
}
