export const removeLocalStorageKeys = (matches: (key: string) => boolean): void => {
  for (const key of Object.keys(localStorage)) {
    if (matches(key)) localStorage.removeItem(key);
  }
};
