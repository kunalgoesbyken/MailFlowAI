export const SALES_PHRASES_BY_LANGUAGE: Record<string, readonly string[]> = {
  en: [
    'quick question',
    'quick call',
    'quick chat',
    'just following up',
    'following up on my',
    'circling back',
    'touching base',
    'reaching out',
    'i came across',
    'i noticed your',
    'book a call',
    'schedule a call',
    'schedule a demo',
    'book a demo',
    'free trial',
    'free audit',
    'free consultation',
    '15 minutes',
    '15-minute',
    '10 minutes',
    'partnership opportunity',
    'collaboration opportunity',
    'increase your revenue',
    'grow your business',
    'boost your',
    'lead generation',
    'appointment setting',
    'qualified leads',
    'did you get my last',
    'are you the right person',
    'who handles',
    'limited time offer',
    'exclusive offer',
    'outsourcing',
    'guest post',
    'backlinks',
    'seo services',
  ],
  es: [
    'pregunta rápida',
    'llamada rápida',
    'agendar una llamada',
    'agendar una demo',
    'prueba gratuita',
    'consulta gratuita',
    'oportunidad de colaboración',
    'hacer crecer tu negocio',
    'generación de leads',
    'eres la persona adecuada',
  ],
  fr: [
    'petite question',
    'appel rapide',
    'réserver une démo',
    'essai gratuit',
    'audit gratuit',
    'opportunité de partenariat',
    'développer votre activité',
    'génération de leads',
    'êtes-vous la bonne personne',
  ],
  de: [
    'kurze frage',
    'kurzes gespräch',
    'demo vereinbaren',
    'kostenlose testversion',
    'kostenlose beratung',
    'umsatz steigern',
    'leadgenerierung',
    'sind sie die richtige person',
  ],
  pt: [
    'pergunta rápida',
    'agendar uma chamada',
    'agendar uma demonstração',
    'teste grátis',
    'consultoria gratuita',
    'oportunidade de parceria',
    'geração de leads',
    'você é a pessoa certa',
  ],
};

export const AUTOMATED_LOCAL_PARTS = [
  'noreply',
  'donotreply',
  'notifications',
  'notification',
  'mailerdaemon',
  'postmaster',
  'receipts',
  'billing',
  'alerts',
];

export const AUTOMATED_CATEGORY_LABELS = ['CATEGORY_UPDATES', 'CATEGORY_FORUMS', 'CATEGORY_SOCIAL'];

export type ColdSignalId =
  | 'firstTimeSender'
  | 'noUnsubscribeHeader'
  | 'salesPhrase'
  | 'fakeReply'
  | 'automatedSender'
  | 'automatedHeaders'
  | 'automatedCategory';

export const COLD_SIGNALS: Record<ColdSignalId, { weight: number; label: string }> = {
  firstTimeSender: { weight: 2, label: 'First time sender' },
  noUnsubscribeHeader: { weight: 1, label: 'No unsubscribe option' },
  salesPhrase: { weight: 1, label: 'Sales wording' },
  fakeReply: { weight: 2, label: 'Fake reply or forward' },
  automatedSender: { weight: -3, label: 'Automated sender address' },
  automatedHeaders: { weight: -3, label: 'Sent by a mailing system' },
  automatedCategory: { weight: -2, label: 'Gmail marks it as an update' },
};

export const MAX_SALES_PHRASE_HITS = 3;
export const COLD_THRESHOLD = 5;
export const BORDERLINE_THRESHOLD = 3;
