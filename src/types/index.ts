
export type ShopeeImageType = 
  | "Hero" 
  | "Credibility" 
  | "PainPoint" 
  | "Ingredients" 
  | "Texture" 
  | "Efficacy" 
  | "Usage" 
  | "Guarantee";

export interface ImageConcept {
  type: ShopeeImageType;
  title: string;
  description: string;
  imagePrompt: string;
  marketingLines: string[];
  visualAdvice: string;
}

export interface MarketingResult {
  productName: string;
  concepts: ImageConcept[];
}

export enum BrandColors {
  LemonYellow = '#FFF700',
  PaleGreen = '#F0FFF4',
  White = '#FFFFFF',
  Beige = '#F5F5DC',
  DermaBlue = '#00CED1',
  LuxuryGold = '#D4AF37'
}
