import type { SearchField } from './filters';

export type SearchCompilation<Query> = { query: Query; ignored: SearchField[] };
