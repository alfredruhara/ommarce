import type { Language } from "./language-context";

export type MarketplaceCategory =
  "all" | "fashion" | "electronics" | "home" | "beauty" | "food";
export type MarketplaceSort = "featured" | "price-asc" | "price-desc";

export type MarketplaceProduct = {
  id: string;
  name: string;
  category: Exclude<MarketplaceCategory, "all">;
  price: number;
  originalPrice?: number;
  transparentImage?: boolean;
  image: string;
  imageAlt: string;
  images?: readonly { src: string; alt: string }[];
  publisherAvatar: string;
  publisherVerified?: boolean;
  store: string;
  standalone?: boolean;
  productCarousel?: string;
  productCollection?: string;
  description: string;
};

// Public sample listings are deliberately independent of protected workspace inventory.
export const marketplaceProducts: readonly MarketplaceProduct[] = [
  {
    id: "wireless-headphones",
    name: "Wireless headphones",
    category: "electronics",
    price: 45000,
    image: "/marketplace/headphones.jpg",
    imageAlt: "Black and silver over-ear headphones on a yellow background",
    publisherAvatar: "/characters/Dan.svg",
    publisherVerified: true,
    store: "Everyday Finds",
    description:
      "A little more music in your everyday. Over-ear headphones with soft ear cushions and a clean, timeless design.",
  },
  {
    id: "everyday-sneakers",
    name: "Everyday sneakers",
    category: "fashion",
    price: 38000,
    image: "/marketplace/sneakers.jpg",
    imageAlt: "Red athletic sneaker on a red background",
    publisherAvatar: "/characters/Dan.svg",
    publisherVerified: true,
    store: "Everyday Finds",
    description:
      "Bring a little colour to your daily rotation. Lightweight red sneakers with a comfortable sole for days on the move.",
  },
  {
    id: "smartphone",
    name: "Smartphone",
    category: "electronics",
    price: 180000,
    image: "/marketplace/discovery-phone.png",
    imageAlt: "Black smartphone on a neutral background",
    publisherAvatar: "/characters/Ma.svg",
    store: "Studio Objects",
    description: "A modern smartphone for everyday use.",
  },
  {
    id: "everyday-shoulder-bag",
    name: "Everyday shoulder bag",
    category: "fashion",
    price: 28000,
    image: "/marketplace/bag.jpg",
    imageAlt: "Structured shoulder bag with a gold chain strap",
    publisherAvatar: "/characters/Labella.svg",
    store: "The Edit",
    description:
      "Your essentials, beautifully carried. A structured shoulder bag with a chain strap that takes you from a casual morning to an evening out.",
  },
  {
    id: "minimal-watch",
    name: "Minimal watch",
    category: "electronics",
    price: 32000,
    image: "/marketplace/watch.jpg",
    imageAlt: "Minimal watch with a black dial and a light grey strap",
    publisherAvatar: "/characters/Dan.svg",
    publisherVerified: true,
    store: "Everyday Finds",
    description:
      "An everyday classic with a quiet personality. A simple dial and a soft strap make this watch an easy finishing touch.",
  },
  {
    id: "accent-chair",
    standalone: true,
    name: "Glass fragrance",
    category: "beauty",
    price: 42000,
    image: "/marketplace/perfume.jpg",
    imageAlt: "Glass perfume bottle",
    publisherAvatar: "/characters/Ommarce.svg",
    store: "Maison Living",
    description:
      "A fragrance in a glass bottle for a simple everyday ritual.",
  },
  {
    id: "accessories-set",
    standalone: true,
    name: "Everyday accessories set",
    category: "fashion",
    price: 46500,
    originalPrice: 50000,
    image: "/marketplace/bag.jpg",
    imageAlt: "Structured shoulder bag with a gold chain strap",
    images: [
      { src: "/marketplace/bag.jpg", alt: "Shoulder bag in the accessories set" },
      { src: "/marketplace/sunglasses.jpg", alt: "Sunglasses in the accessories set" },
    ],
    publisherAvatar: "/characters/Labella.svg",
    store: "",
    description: "A shoulder bag and sunglasses for everyday adventures, offered together as a set.",
  },
  {
    id: "independent-chair",
    standalone: true,
    productCarousel: "independent-finds",
    name: "The accent chair",
    category: "home",
    price: 85000,
    image: "/marketplace/chair.jpg",
    imageAlt: "Modern upholstered accent chair",
    publisherAvatar: "/characters/Ommarce.svg",
    store: "",
    description: "A comfortable accent chair for a reading corner or living space.",
  },
  {
    id: "independent-coffee",
    standalone: true,
    productCarousel: "independent-finds",
    name: "Roasted coffee",
    category: "food",
    price: 12000,
    image: "/marketplace/coffee.jpg",
    imageAlt: "A bag of roasted coffee",
    publisherAvatar: "/characters/Dan.svg",
    store: "",
    description: "Roasted coffee for a relaxed morning or afternoon break.",
  },
  {
    id: "collection-watch",
    standalone: true,
    productCollection: "everyday-essentials",
    name: "Minimal watch",
    category: "electronics",
    price: 32000,
    image: "/marketplace/watch.jpg",
    imageAlt: "Minimal watch with a light grey strap",
    publisherAvatar: "/characters/Ma.svg",
    store: "",
    description: "A simple watch for every day.",
  },
  {
    id: "collection-fragrance",
    standalone: true,
    productCollection: "everyday-essentials",
    name: "Signature fragrance",
    category: "beauty",
    price: 42000,
    image: "/marketplace/perfume.jpg",
    imageAlt: "Glass perfume bottle",
    publisherAvatar: "/characters/Ma.svg",
    store: "",
    description: "A fragrance for an everyday ritual.",
  },
  {
    id: "signature-fragrance",
    name: "Signature fragrance",
    category: "beauty",
    price: 42000,
    image: "/marketplace/perfume.jpg",
    imageAlt: "Glass perfume bottle in soft natural light",
    publisherAvatar: "/characters/Aja.svg",
    publisherVerified: true,
    store: "Scent Society",
    description:
      "A small ritual, just for you. Discover a signature fragrance in a glass bottle that looks as lovely as it feels to wear.",
  },
  {
    id: "daily-coffee",
    name: "Your daily coffee",
    category: "food",
    price: 12000,
    image: "/marketplace/coffee.jpg",
    imageAlt: "Freshly roasted coffee beans and a bag of coffee",
    publisherAvatar: "/characters/Dan.svg",
    store: "Bean & Bloom",
    description:
      "Good mornings start here. A bag of roasted coffee for your daily brew, an afternoon pause, or a thoughtful gift.",
  },
  {
    id: "ceramic-mug",
    standalone: true,
    transparentImage: true,
    name: "Ceramic coffee mug",
    category: "home",
    price: 9000,
    image: "/marketplace/discovery-mug.png",
    imageAlt: "Ivory ceramic coffee mug",
    publisherAvatar: "/characters/Ommarce.svg",
    store: "",
    description: "A simple ceramic mug for your everyday coffee or tea.",
  },
  {
    id: "classic-sunglasses",
    name: "Classic sunglasses",
    category: "fashion",
    price: 18000,
    image: "/marketplace/sunglasses.jpg",
    imageAlt: "Classic round sunglasses on a pale background",
    publisherAvatar: "/characters/Labella.svg",
    store: "The Edit",
    description:
      "A sunny-day essential with an easygoing shape. Classic frames to keep close for weekend plans and everyday adventures.",
  },
];

const english = {
  marketplace: "Marketplace",
  home: "Home",
  login: "Login",
  workspace: "My workspace",
  composerPlaceholder: "What are you looking for?",
  composerSend: "Send",
  categoriesLabel: "Browse categories",
  feedForYou: "For you",
  feedLocal: "Local",
  feedCategories: "Categories",
  localFinds: "Local finds",
  publishedBy: "Published by",
  discoverBusinesses: "Businesses to follow",
  follow: "Follow",
  following: "Following",
  categories: {
    all: "All finds",
    fashion: "Fashion",
    electronics: "Electronics",
    home: "Home & living",
    beauty: "Beauty",
    food: "Food & drinks",
  },
  collection: "Picked for you",
  results: "Your discoveries",
  foodProducts: "Food products",
  sample: "Sample collection",
  sampleNote:
    "Explore sample listings. Shopping and seller contact are coming soon.",
  sort: "Sort products",
  featured: "Featured",
  priceAsc: "Price: low to high",
  priceDesc: "Price: high to low",
  finds: "finds",
  find: "find",
  saved: "Saved",
  savedTitle: "Your saved finds",
  save: "Save",
  unsave: "Unsave",
  view: "View",
  emptyTitle: "No finds just yet",
  emptyDescription:
    "Try a different search or category. Your next favourite could be one click away.",
  emptySavedTitle: "Keep your favourites close",
  emptySavedDescription:
    "Tap the heart on a product to save it here while you browse.",
  reset: "Explore all finds",
  clearFilters: "Clear filters",
  sellerTitle: "Your business belongs here.",
  sellerDescription:
    "Bring your products to Ommarce. Set up your business and get ready to meet your next customer.",
  startSelling: "Start selling",
  seller: "Shop",
  location: "Location",
  category: "Category",
  sampleDetail:
    "Orders and seller contact aren't available yet.",
  browseMore: "Keep exploring",
  footer: "A little of everything. A world of possibility.",
};

type MarketplaceCopy = {
  [Key in keyof typeof english]: Key extends "categories"
    ? Record<MarketplaceCategory, string>
    : string;
};

const copy: Record<Language, MarketplaceCopy> = {
  en: english,
  fr: {
    marketplace: "Marketplace",
    home: "Accueil",
    login: "Connexion",
    workspace: "Mon espace",
    composerPlaceholder: "Que recherchez-vous ?",
    composerSend: "Envoyer",
    categoriesLabel: "Parcourir les catégories",
    feedForYou: "Pour vous",
    feedLocal: "À proximité",
    feedCategories: "Catégories",
    localFinds: "Près de chez vous",
    publishedBy: "Publié par",
    discoverBusinesses: "Boutiques à découvrir",
    follow: "Suivre",
    following: "Suivi",
    categories: {
      all: "Tout découvrir",
      fashion: "Mode",
      electronics: "Électronique",
      home: "Maison & déco",
      beauty: "Beauté",
      food: "Alimentation",
    },
    collection: "À découvrir",
    results: "Vos découvertes",
    foodProducts: "Produits alimentaires",
    sample: "Collection de démonstration",
    sampleNote:
      "Découvrez des exemples. Les achats et le contact vendeur arrivent bientôt.",
    sort: "Trier les produits",
    featured: "À découvrir",
    priceAsc: "Prix croissant",
    priceDesc: "Prix décroissant",
    finds: "trouvailles",
    find: "trouvaille",
    saved: "Favoris",
    savedTitle: "Vos favoris",
    save: "Enregistrer",
    unsave: "Retirer des favoris",
    view: "Voir",
    emptyTitle: "Aucun résultat pour le moment",
    emptyDescription:
      "Essayez une autre recherche ou catégorie pour trouver votre prochain coup de cœur.",
    emptySavedTitle: "Gardez vos coups de cœur",
    emptySavedDescription:
      "Appuyez sur le cœur d'un produit pour le retrouver pendant votre visite.",
    reset: "Tout découvrir",
    clearFilters: "Effacer les filtres",
    sellerTitle: "Votre commerce a sa place ici.",
    sellerDescription:
      "Présentez vos produits sur Ommarce. Créez votre espace et préparez-vous à rencontrer vos prochains clients.",
    startSelling: "Commencer à vendre",
    seller: "Boutique",
    location: "Lieu",
    category: "Catégorie",
    sampleDetail:
      "Les commandes et le contact vendeur ne sont pas encore disponibles.",
    browseMore: "Continuer à explorer",
    footer: "Un peu de tout. Un monde de possibilités.",
  },
  rw: {
    marketplace: "Isoko",
    home: "Ahabanza",
    login: "Injira",
    workspace: "Ahantu nkorera",
    composerPlaceholder: "Urimo gushaka iki?",
    composerSend: "Ohereza",
    categoriesLabel: "Reba ibyiciro",
    feedForYou: "Ibyo wakunda",
    feedLocal: "Hafi yawe",
    feedCategories: "Ibyiciro",
    localFinds: "Ibyo hafi yawe",
    publishedBy: "Byashyizweho na",
    discoverBusinesses: "Menya amaduka wakurikira",
    follow: "Kurikira",
    following: "Urakurikira",
    categories: {
      all: "Byose",
      fashion: "Imyambaro",
      electronics: "Ikoranabuhanga",
      home: "Ibyo mu rugo",
      beauty: "Ubwiza",
      food: "Ibiribwa n'ibinyobwa",
    },
    collection: "Ibyo wakunda",
    results: "Ibyo wabonye",
    foodProducts: "Ibiribwa n'ibinyobwa",
    sample: "Ibicuruzwa by'icyitegererezo",
    sampleNote:
      "Reba ingero z'ibicuruzwa. Kugura no kuvugana n'abacuruzi bizaza vuba.",
    sort: "Tondeka ibicuruzwa",
    featured: "Ibyatoranyijwe",
    priceAsc: "Igiciro: gito kugeza ku kinini",
    priceDesc: "Igiciro: kinini kugeza ku gito",
    finds: "bicuruzwa",
    find: "gicuruzwa",
    saved: "Ibyabitswe",
    savedTitle: "Ibicuruzwa wabitse",
    save: "Bika",
    unsave: "Kura mu byabitswe",
    view: "Reba",
    emptyTitle: "Nta bicuruzwa byabonetse",
    emptyDescription: "Gerageza gushakisha ibindi cyangwa uhindure icyiciro.",
    emptySavedTitle: "Bika ibyo ukunda",
    emptySavedDescription:
      "Kanda ku mutima uri ku gicuruzwa kugira ngo ukibike hano mu gihe uri kureba.",
    reset: "Reba ibicuruzwa byose",
    clearFilters: "Siba ibyatoranyijwe",
    sellerTitle: "Ubucuruzi bwawe bufite umwanya hano.",
    sellerDescription:
      "Zana ibicuruzwa byawe kuri Ommarce. Tangiza ubucuruzi bwawe kandi witegure guhura n'abaguzi.",
    startSelling: "Tangira gucuruza",
    seller: "Iduka",
    location: "Aho riherereye",
    category: "Icyiciro",
    sampleDetail:
      "Kugura no kuvugana n'umucuruzi ntibiraboneka.",
    browseMore: "Komeza kureba",
    footer: "Ibintu bitandukanye. Amahirwe menshi.",
  },
};

export function marketplaceCopy(language: Language) {
  return copy[language];
}

export function filterMarketplaceProducts({
  query,
  category,
  savedOnly,
  savedIds,
  sort,
}: {
  query: string;
  category: MarketplaceCategory;
  savedOnly: boolean;
  savedIds: ReadonlySet<string>;
  sort: MarketplaceSort;
}) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const products = marketplaceProducts.filter((product) => {
    const searchable =
      `${product.name} ${product.store} ${product.category} Kigali ${Object.values(
        copy,
      )
        .map((locale) => locale.categories[product.category])
        .join(" ")}`.toLocaleLowerCase();
    return (
      (category === "all" || product.category === category) &&
      (!savedOnly || savedIds.has(product.id)) &&
      terms.every((term) => searchable.includes(term))
    );
  });
  if (sort === "price-asc") products.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") products.sort((a, b) => b.price - a.price);
  return products;
}
