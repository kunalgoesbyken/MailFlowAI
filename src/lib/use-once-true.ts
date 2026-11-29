import { useState } from 'react';

export const useOnceTrue = (value: boolean): boolean => {
  const [seen, setSeen] = useState(value);
  if (value && !seen) setSeen(true);
  return seen || value;
};
