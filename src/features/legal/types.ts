export type LegalSection = { id: string; title: string; paragraphs?: string[]; items?: string[] };

export type LegalDocument = {
  title: string;
  description: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};
