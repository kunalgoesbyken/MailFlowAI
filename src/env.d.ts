declare namespace NodeJS {
  interface ProcessEnv {
    NEXT_PUBLIC_GMAIL_CLIENT_ID: string;
    GROQ_API_KEY: string;
    AI_DAILY_CREDITS?: string;
}

declare module '*.css' {
  const content: string;
  export default content;
}
}
