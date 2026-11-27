export type Plan = {
  title: string;
  lines: string[];
  confirmLabel: string;
  destructive: boolean;
  run: () => Promise<void>;
};
