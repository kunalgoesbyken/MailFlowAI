type GoogleTokenResponse = {
  access_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
};

type GoogleTokenError = { type: string };

type GoogleTokenClientConfig = {
  client_id: string;
  scope: string;
  prompt?: string;
  login_hint?: string;
  callback: (response: GoogleTokenResponse) => void;
  error_callback: (error: GoogleTokenError) => void;
};

type GoogleTokenClient = { requestAccessToken: () => void };

type GoogleOAuth2 = {
  initTokenClient: (config: GoogleTokenClientConfig) => GoogleTokenClient;
  hasGrantedAllScopes: (response: GoogleTokenResponse, ...scopes: string[]) => boolean;
};

interface Window {
  google?: { accounts?: { oauth2?: GoogleOAuth2 } };
}
