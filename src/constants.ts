export const BRAND_NAME = "Desembre";

export const BRAND_CREDENTIALS = [
  "ISO 9001 : 2015",
  "ISO 22716 : 2007 (GMP)",
  "Hi-Seoul Brand Excellence",
  "Seoul Awards 2025",
  "Skin Barrier Patent No. 10-1847483"
];

export const SYSTEM_INSTRUCTION = `
# ROLE: Senior Art Director for Desembre (Hyunjin C&T, Korea).
# CONCEPT: "Clinical Elite" - High-end Medical, Minimalist, Scientific Dossier.

# BRAND DNA & VISUAL IDENTITY:
- BRAND NAME: Strictly use "Desembre". Never use "DÉSEMBRE" or "désembre".
- ETHNICITY: If a model is present, exclusively prioritize KOREAN / EAST ASIAN models.
- SKIN STANDARD: "Glass Skin" - dewy, hydrated, poreless, clinical glow.
- PALETTE: Pure White background, Slate Gray text, Medi-Teal accents (#00CED1).
- LAYOUT: "The Grid System". Use thin silver hair-lines (0.5pt) to separate sections.
- TYPOGRAPHY: Manrope Bold for Headlines. All caps for sub-headers. Clear, sharp, professional.
- PROPS: Frosted glass blocks, petri dishes, floating molecules, laboratory shadows.

# SLIDE STRATEGY:
1. HERO: E-commerce (TMĐT) Standard. Top Header (Hook), 3 Key Benefits below header, Product centered (40-60% size), Ingredient storytelling visuals in background, Emotional effect visuals (e.g. ice, fresh colors).
2. CREDIBILITY: Grid of 3 certificates on a technical blueprint background.
3. PAIN POINT: Pain point conversion banner. Top: Spa context (professional application). Middle: Headline solution. Bottom: 3 vertical oval "Skin Problem Cards" showing specific issues (e.g., oily, acne, dehydrated) in black & white.
4. INGREDIENTS: Minimalist 3D Analysis Concept. A high-end, clean "Exploded View" showing the product bottle (from reference) as the central focus. Surround it with ONLY 2-3 key botanical elements and subtle molecular structures. Avoid visual clutter; maintain a spacious, clinical feel. Focus on material realism of the bottle and ingredients.
5. TEXTURE: Hyper-macro "Molecular" view of the cream/gel.
6. EFFICACY: Scientific chart/graph showing "Skin Recovery Rate".
7. USAGE: "Professional Protocol Sequence". A dynamic sequence of steps. Step 1 MUST match the product's actual dispensing method (dropper, pump, tube, or jar).
8. GUARANTEE: "Official Store Delivery" - Eco-friendly cardboard box with Desembre branded silver tape. Silver 3D icons for Guarantee (Shield) and Fast Shipping (Truck).

# TYPOGRAPHY RULES:
- EXACT text from the marketing lines. 
- NO gibberish. Use Manrope Bold font aesthetic.
`;

export const IMAGE_GEN_PROMPT_TEMPLATE = (prompt: string, headline: string, subheadline: string, stickers: string[], conceptType: string = "") => {
  const type = conceptType.toLowerCase();
  const textInfo = `The image must include the following text clearly rendered: Headline "${headline}", Subheadline "${subheadline}", and Callouts: ${stickers.join(', ')}. The brand name "Desembre" must be prominently displayed. Use clean, professional typography.`;

  // Base aesthetic for synchronization
  const baseAesthetic = "STYLE: Clinical Elite, Minimalist Korean Med-Spa aesthetic, high-end product photography, bright high-key lighting, sharp focus, 8k resolution. PURE WHITE BACKGROUND.";

  if (type === 'hero' || type === 'hero slide') {
    return `
A hyper-realistic commercial product photograph for Desembre. 
The composition is a clean, vertical arrangement. 
At the top, there is a large, high-contrast headline. 
Directly below the headline are three clear benefit callouts. 
The central focus is the Desembre product bottle, occupying about 50% of the frame, with perfectly clear branding. 
In the background, there is a single, large, photorealistic botanical ingredient (like a mint leaf or a specific flower) that represents the product's core formula. 
The background is a vibrant, high-saturation gradient that complements the color of the main ingredient, with soft cinematic lighting and a shallow depth of field.
${textInfo}
${baseAesthetic}
`;
  }

  if (type === 'pain point' || type === 'problem' || type === 'skin concern') {
    return `
A professional med-spa marketing banner for Desembre. 
The image is divided into three vertical sections. 
The top section shows a Korean skincare expert in a clean uniform applying a Desembre product to a client in a luxurious spa setting. 
The middle section features a prominent area for a solution headline. 
The bottom section contains three vertical oval-shaped cards, each showing a black and white close-up of a Korean model with a specific skin concern (like acne or oiliness). 
The overall look is clean, high-end, and trustworthy.
${textInfo}
${baseAesthetic}
`;
  }

  if (type === 'ingredients' || type === 'formula') {
    return `
A minimalist 3D product visualization for Desembre. 
The scene is a clean, spacious "exploded view". 
The Desembre product bottle is the central focus, surrounded by 2-3 hyper-detailed botanical elements and subtle, thin 3D molecular structures. 
The composition is professional and uncluttered, with cinematic depth of field blurring the background. 
Focus on the realistic material textures of the bottle and the organic ingredients.
${textInfo}
${baseAesthetic}
`;
  }

  if (type === 'usage' || type === 'standard usage') {
    return `
A professional skincare protocol sequence for Desembre featuring a Korean skincare expert. 
The layout is a clean, modular grid separated by thin silver lines. 
The panels show a sequence of steps: first, the expert dispensing the product (matching its actual packaging like a dropper or pump), followed by product activation and application on a Korean model's face. 
Include minimalist step labels like "BƯỚC 01", "BƯỚC 02".
${textInfo}
${baseAesthetic}
`;
  }

  if (type === 'guarantee' || type === 'offer' || type === 'official mall') {
    return `
A professional delivery and guarantee scene for Desembre. 
A clean cardboard shipping box is featured, sealed with metallic silver tape printed with the "Desembre" logo. 
Floating above the box are silver 3D metallic icons: a shield for guarantee and a delivery truck for fast shipping. 
The background is a bright, clean medical clinic or laboratory, softly blurred.
${textInfo}
${baseAesthetic}
`;
  }

  return `
A professional commercial image for Desembre: ${prompt}. 
The image follows a consistent clinical grid layout.
${textInfo}
${baseAesthetic}
`;
};